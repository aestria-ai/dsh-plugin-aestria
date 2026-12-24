import { DEFAULTS, INFO } from './model-info.js'
import { z } from 'zod'
import { estimateSessionSpend } from './spend.js'
import crypto from 'node:crypto'
import http from 'node:http'

export const name = 'aestria-settings'
export const inject = ['connection', 'settings', 'credentials', 'sessions']
export const Config = z.object({}).default({})

// Settings namespaces are Loader entry ids, not bundle patch ids. Depending on
// the enclosing include, the entry may be exposed with or without its prefix,
// and older DSH releases may shape descriptors differently. Never rely on one
// lookup: match by entry id, then by the credential env name.
const PROVIDER_IDS = new Set(['include:aestria-model-provider', 'aestria-model-provider'])
const CREDENTIAL_ENV = 'AESTRIA_API_KEY'
const CATALOG_URL = 'https://aestria.net/api/models'
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } })

// One tolerant window into ctx.settings: items are null when describe fails or
// is unavailable (older runtimes), entry is null when the provider row is
// missing from the active profile.
export function providerView(settings) {
  let items
  try { items = settings?.describe({ redactSecrets: true }) } catch { return { items: null, entry: null } }
  if (!Array.isArray(items)) return { items: null, entry: null }
  const entry = items.find(item => PROVIDER_IDS.has(item?.ns))
    ?? items.find(item => item?.value?.apiKeyEnv === CREDENTIAL_ENV)
    ?? null
  return { items, entry }
}

function modelStats(item){
  const active=item.channels.filter(c=>c?.status==='active')
  const observed=active.map(c=>c.health?.['24h']).filter(h=>h&&Number.isFinite(h.requestCount)&&h.requestCount>0&&Number.isFinite(h.successCount))
  const calls=observed.reduce((n,h)=>n+h.requestCount,0)
  const times=active.map(c=>c.ttftMs).filter(n=>Number.isFinite(n)&&n>0)
  return {...INFO.get(item.id.toLowerCase()),popularity:calls||null,
    ttftMs:times.length?Math.min(...times):null,
    successPct:calls?Math.round(1000*observed.reduce((n,h)=>n+h.successCount,0)/calls)/10:null}
}

// Picker list: chat models with an active channel only.
export function modelsFromCatalog(items) {
  return items.filter(item => item && item.kind === 'chat'
    && typeof item.id === 'string' && item.id.length > 0
    && !/embedding|rerank/i.test(item.id)
    && Array.isArray(item.channels) && item.channels.some(channel => channel?.status === 'active'))
    .map(item => ({ ...modelStats(item), id: item.id, label: typeof item.name === 'string' && item.name ? item.name : item.id, brand: typeof item.brand === 'string' ? item.brand : null,
      priceUnit: item.priceUnit === 'usd_per_1m' ? item.priceUnit : null,
      inputUsdPerM: Number.isFinite(item.inputPriceUsdPerM) && item.inputPriceUsdPerM >= 0 ? item.inputPriceUsdPerM : null,
      outputUsdPerM: Number.isFinite(item.outputPriceUsdPerM) && item.outputPriceUsdPerM >= 0 ? item.outputPriceUsdPerM : null,
      priceUsdPerCall: Number.isFinite(item.priceUsdPerCall) && item.priceUsdPerCall >= 0 ? item.priceUsdPerCall : null }))
    .sort((a, b) => a.id.localeCompare(b.id))
}

// Spend-rate catalog: chat AND image models with per-call, per-1M and cache
// rates, so image calls and cache reads are estimated instead of unpriced.
// Channel status is not required here: a session may contain calls to a model
// whose channel went inactive after the call.
export function spendRatesFromCatalog(items) {
  return items.filter(item => item && (item.kind === 'chat' || item.kind === 'image')
    && typeof item.id === 'string' && item.id.length > 0
    && !/embedding|rerank/i.test(item.id))
    .map(item => ({ id: item.id,
      priceUnit: item.priceUnit === 'usd_per_1m' ? item.priceUnit : null,
      inputUsdPerM: Number.isFinite(item.inputPriceUsdPerM) && item.inputPriceUsdPerM >= 0 ? item.inputPriceUsdPerM : null,
      outputUsdPerM: Number.isFinite(item.outputPriceUsdPerM) && item.outputPriceUsdPerM >= 0 ? item.outputPriceUsdPerM : null,
      cacheUsdPerM: Number.isFinite(item.cachePriceUsdPerM) && item.cachePriceUsdPerM >= 0 ? item.cachePriceUsdPerM : null,
      priceUsdPerCall: Number.isFinite(item.priceUsdPerCall) && item.priceUsdPerCall >= 0 ? item.priceUsdPerCall : null }))
    .sort((a, b) => a.id.localeCompare(b.id))
}

async function fetchCatalogItems() {
  const items = []
  for (let page = 1; page <= 30; page++) {
    const response = await globalThis.fetch(`${CATALOG_URL}?page=${page}&limit=100`, { signal: AbortSignal.timeout(12000) })
    if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`)
    const data = await response.json()
    if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0) throw new Error('Invalid Aestria catalog')
    items.push(...data.items)
    if (items.length >= data.total) return items
    if (!data.items.length) throw new Error('Incomplete Aestria catalog')
  }
  throw new Error('Catalog exceeded pagination limit')
}

function configuredModels(settings) {
  const { entry } = providerView(settings)
  if (!entry) throw new Error('Aestria provider is not active in this DSH build. Update DeepSeek Harness to 0.2.3 or newer and restart; reinstalling the plugin does not help.')
  const selected = entry.value?.models
  return { selected: Array.isArray(selected) ? selected.map(model => model?.id).filter(id => typeof id === 'string') : [], revision: entry.revision, ns: entry.ns }
}

export function apply(ctx) {
  const register = (path, methods, fetch) => ctx.connection.fetch.register({ path: `/api/aestria/${path}`, methods, requestBody: 'buffered', fetch })
  const pendingAuth = new Map()
  const ownershipRecord = 'aestria-dsh-site-signin'
  const recoveryRecord = 'aestria-dsh-revoke-pending'
  let authTail = Promise.resolve()
  const serialAuth = task => {
    const result = authTail.then(task)
    authTail = result.catch(() => {})
    return result
  }
  const hash = value => crypto.createHash('sha256').update(value).digest('hex')
  // Only keys explicitly saved from the account panel are kept for quick switching.
  const slotName='aestria-saved-keys-v1'
  const historyName='aestria-spending-v1'
  const keyList=record=>record?.kind==='grant'&&Array.isArray(record.payload?.entries)?record.payload.entries:[]
  const reference=()=>providerView(ctx.settings).entry?.value?.apiKeyEnv||CREDENTIAL_ENV
  const expose=entries=>entries.map(({id,name,masked})=>({id,name,masked}))
  const accountFor=async value=>{
    const response=await globalThis.fetch('https://aestria.net/v1/account/balance',{
      headers:{authorization:`Bearer ${value}`},signal:AbortSignal.timeout(12000),redirect:'error'
    })
    if(!response.ok)throw Error('Key unavailable')
    const data=await response.json()
    if(!Number.isSafeInteger(data.balanceCents))throw Error('Invalid balance')
    return data
  }
  ctx.effect(()=>register('keys',['GET'],async()=>{
    const entries=keyList(await ctx.credentials.readRecord(slotName))
    const active=await ctx.credentials.resolve(reference())
    return json({entries:expose(entries),active:entries.find(e=>e.value===active?.value)?.id||null})
  }))
  ctx.effect(()=>register('keys/update',['POST'],request=>serialAuth(async()=>{
    try{
      if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415)
      const {action,id}=await request.json()
      const ref=reference(),active=await ctx.credentials.resolve(ref)
      const entries=keyList(await ctx.credentials.readRecord(slotName))
      if(action==='remember'){
        if(!active?.value||ref!==CREDENTIAL_ENV)return json({error:'Use the Aestria provider key'},409)
        const info=await accountFor(active.value)
        const name=String(info.key?.name||'Aestria').slice(0,80)
        const item={id:crypto.randomUUID(),name,masked:'••••'+active.value.slice(-4),value:active.value}
        await ctx.credentials.modifyRecord(slotName,async old=>{
          const list=keyList(old).filter(e=>e.value!==active.value)
          if(list.length>=12)throw new Error('Full')
          return {kind:'grant',payload:{entries:[...list,item]}}
        })
      }else if(action==='forget'){
        await ctx.credentials.modifyRecord(slotName,async old=>({kind:'grant',payload:{entries:keyList(old).filter(e=>e.id!==id)}}))
      }else if(action==='switch'){
        const item=entries.find(e=>e.id===id)
        if(!item||ref!==CREDENTIAL_ENV)return json({error:'Key not found'},404)
        await accountFor(item.value)
        if((await ctx.credentials.resolve(ref))?.value!==active?.value)return json({error:'Key changed. Refresh and retry.'},409)
        await ctx.credentials.set(ref,item.value)
        pendingAuth.clear()
      }else return json({error:'Unknown key action'},400)
      return json({ok:true})
    }catch(error){return json({error:error?.message==='Full'?'Remove a saved key before adding another.':'Could not update keys. Check access and try again.'},409)}
  })))
  ctx.effect(()=>register('defaults',['GET'],async()=>json({selected:DEFAULTS})))
  ctx.effect(()=>register('version',['GET'],async()=>{
    try{
      const response=await fetch('https://aestria.net/dl/aestria-version.json',{signal:AbortSignal.timeout(4500)})
      const data=await response.json()
      return json({version:/^\d+\.\d+\.\d+$/.test(data.version)?data.version:null})
    }catch{return json({version:null})}
  }))
  async function snapshot(value,today){
    if(!Number.isSafeInteger(today)||today<0)return []
    const id=hash(value),day=new Date().toISOString().slice(0,10)
    let samples=[]
    await ctx.credentials.modifyRecord(historyName,async old=>{
      const map=old?.payload?.days||{}
      const cut=new Date(Date.now()-29*86400000).toISOString().slice(0,10)
      const days={}
      for(const [key,series] of Object.entries(map)){
        const keep=series.filter(e=>e.day>=cut)
        if(keep.length)days[key]=keep
      }
      const prior=days[id]||[]
      if(prior.at(-1)?.day===day&&prior.at(-1).cents===today){samples=prior;return undefined}
      samples=[...prior.filter(e=>e.day!==day),{day,cents:today}]
      days[id]=samples
      return {kind:'grant',payload:{days}}
    })
    return samples
  }
  // Human-readable reason for the pair callback page, next to the status code.
  const authErrorText = {
    network: 'DeepSeek Harness не смог соединиться с aestria.net: проверьте интернет или прокси и попробуйте ещё раз.',
    expired: 'Код отклонён сайтом: начните подключение заново в DeepSeek Harness.',
    'bad-response': 'Сайт вернул неожиданный ответ: попробуйте ещё раз.',
    storage: 'Не удалось сохранить ключ в хранилище DSH: попробуйте ещё раз.',
  }
  const newPair = () => {
    const verifier = crypto.randomBytes(32).toString('base64url')
    const state = crypto.randomBytes(32).toString('base64url')
    pendingAuth.set(state, { verifier, expires: Date.now() + 120000 })
    for (const [id, value] of pendingAuth) if (value.expires < Date.now()) pendingAuth.delete(id)
    return { verifier, state, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') }
  }
  // Shared completion path for the paste flow and the loopback auto-connect.
  // Never revokes anything on the server; a failed local store leaves the key
  // active in the Aestria account.
  const exchangeAndStore = async (code, verifier, siteOwned) => {
    const { entry } = providerView(ctx.settings)
    // Older DSH builds may never activate the provider row (their
    // @deepseek-ai/dsh-llm-pi-ai lacks the ./provider export). The key is
    // still stored under the default env ref, so the provider picks it up
    // after a DSH update; login must not be blocked by that.
    const providerAbsent = !entry
    const ref = entry?.value?.apiKeyEnv || CREDENTIAL_ENV
    await ctx.credentials.deleteRecord(recoveryRecord).catch(() => {})
    // Site consent explicitly approves connecting the chosen key, so it may
    // replace a locally stored one; the replaced key stays active in the
    // account and nothing is revoked on the server.
    let response
    try {
      response = await globalThis.fetch('https://aestria.net/api/auth/dsh/exchange', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, verifier }), signal: AbortSignal.timeout(12000) })
    } catch { return { kind: 'network', error: 'Authorization unavailable', status: 503 } }
    if (!response.ok) return { kind: 'expired', error: 'Authorization rejected', status: 401 }
    const { key } = await response.json()
    if (typeof key !== 'string' || !/^sk-aestria-[A-Za-z0-9_-]+$/.test(key)) return { kind: 'bad-response', error: 'Invalid authorization response', status: 502 }
    try { await ctx.credentials.set(ref, key) } catch { return { kind: 'storage', error: 'Key storage failed; try again', status: 503 } }
    if (siteOwned) {
      try { await ctx.credentials.modifyRecord(ownershipRecord, async () => ({ kind: 'grant', payload: { keyHash: hash(key) } })) }
      catch {
        const latest = await ctx.credentials.resolve(ref)
        if (latest?.value === key) await ctx.credentials.unset(ref).catch(() => {})
        return { kind: 'storage', error: 'Ownership storage failed; try again', status: 503 }
      }
    }
    return { connected: true, kind: 'ok', providerAbsent }
  }
  // Loopback pairing server: the consent page fetches /start (CORS-locked to
  // the Aestria origin) and then redirects the browser to /callback with the
  // one-time code, so the user never copies anything. State is generated here,
  // which blocks login-CSRF from other origins.
  let pairPort = 0
  const pairStart = async () => {
    const pair = newPair()
    return json({ state: pair.state, challenge: pair.challenge, redirect_uri: `http://127.0.0.1:${pairPort}/aestria-pair/callback` })
  }
  const pairCallback = async request => serialAuth(async () => {
    const url = new URL(request.url)
    const state = url.searchParams.get('state') || ''
    const code = url.searchParams.get('code') || ''
    const pending = pendingAuth.get(state)
    pendingAuth.delete(state)
    const page = (title, text) => {
      const success = title === 'Готово!'
      return new Response(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${title} · Aestria</title><style>*{box-sizing:border-box}body{margin:0;background:#050607;color:#f5f7fa;font:16px/1.5 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color-scheme:dark}main.pair{display:grid;place-items:center;min-height:100svh;padding:32px 16px;background:radial-gradient(ellipse 560px 400px at 50% 35%,#121c29,transparent)}.pair article{width:min(448px,100%);min-width:0;background:#101216;border:1px solid #30353d;border-radius:24px;box-shadow:0 24px 88px #0006,inset 0 1px #ffffff0c;padding:32px;text-align:center}.pair h1,.pair p{margin:0}.pair h1{font:600 28px/1.18 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:-.04em;text-wrap:balance}.pair p{color:#adb6c3;font-size:14px;line-height:1.55;text-wrap:pretty}.pair h1+p{margin-top:12px}.pair .logos{display:flex;align-items:center;justify-content:center;gap:12px;margin:0 auto 24px}.logos img{display:block;width:56px;height:56px;padding:8px;border-radius:16px;background:#191d23;border:1px solid #343942}.logos svg{width:56px;height:24px;color:#a8d9ff}.pair .account{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 0;border-top:1px solid #2b2f36;margin-top:24px}.account strong{font-weight:500;color:#f5f7fa;overflow-wrap:anywhere;text-align:right}.pair .key{text-align:left}.pair label{display:block;font-size:14px;margin-bottom:8px}.pair select,.pair button,.pair a.action{border:1px solid #393e47;border-radius:12px;background:#191c22;color:#f5f7fa;min-height:48px;width:100%;padding:12px 16px}.pair select{appearance:auto;font:inherit;text-overflow:ellipsis}.pair button,.pair a.action{cursor:pointer;display:flex;justify-content:center;align-items:center;margin-top:16px;text-decoration:none;font:600 14px/1.4 Inter,system-ui,sans-serif}.pair .primary,.pair a.action{background:#f4f7fa;color:#0a0c10;border:0}.pair :is(button,a.action):hover{filter:brightness(.9)}.pair button:disabled{opacity:.5;cursor:wait}.pair .note{margin:16px 0 8px}.pair .help{margin:16px 0 0}.pair a{color:#a8d9ff;display:inline-flex;align-items:center;min-height:40px;text-decoration:none}.pair a:hover{text-decoration:underline}.pair :focus-visible{outline:2px solid #a8d9ff;outline-offset:4px}.pair #status:not(:empty){margin-top:16px}.pair #status.err{color:#ffb3b3}.pair code{display:block;overflow-wrap:anywhere;padding:12px;border-radius:12px;background:#06080b;margin-top:16px;font-size:14px;user-select:all}.pair [hidden]{display:none!important}.pair .next{margin-top:24px;border-top:1px solid #2b2f36;padding-top:20px}.pair .next strong{display:block;margin-bottom:8px;font-size:14px;color:#a8d9ff;font-weight:600}.pair .next p{color:#e0e5ed}.pair .success{color:#a8d9ff}.pair .closeNote{margin:20px 0 0}.pair .logos img:last-child{object-fit:contain}.pair:has(article) article{max-width:calc(100vw - 32px)}@media(max-width:480px){.pair article{padding:24px 20px}.pair h1{font-size:24px}.pair .account{flex-wrap:wrap;gap:4px}.pair .account strong{text-align:left}main.pair{padding:16px}}
</style></head>
<body><main class="pair"><article><div class="logos" aria-hidden="true"><img src="data:image/png;base64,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" alt=""><svg viewBox="0 0 56 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M0 12H16M40 12H56" stroke-dasharray="3 3"/><circle cx="28" cy="12" r="10"/><path d="${success?'M23 12l3 3 7-7':'M28 6v7m0 3v2'}"/></svg><img src="data:image/png;base64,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" alt=""></div>
<h1>${success?'Aestria подключена':title}</h1><p>${text}</p>
<div class="next"><strong>${success?'Следующий шаг':'Как повторить'}</strong><p>${success?'Вернитесь в DeepSeek Harness и откройте «Настройки → Aestria», чтобы выбрать модели.':'В DeepSeek Harness откройте «Настройки → Aestria» и нажмите «Войти через Aestria».'}</p></div>
<p class="closeNote">Эту вкладку можно закрыть.</p></article></main></body></html>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    }
    if (!pending || pending.expires < Date.now() || !/^[A-Za-z0-9_-]{43}$/.test(code)) return page('Ссылка устарела', 'Начните подключение заново на странице Aestria.')
    const result = await exchangeAndStore(code, pending.verifier, true)
    if (result.error) return page('Не удалось подключить', `${authErrorText[result.kind] || 'Ошибка подключения к Aestria.'} (код ${result.status})`)
    return result.providerAbsent
      ? page('Готово!', 'Ключ сохранён в DeepSeek Harness. Модели Aestria появятся после обновления DSH до версии 0.2.3 или новее — в текущей сборке провайдер не активируется.')
      : page('Готово!', 'Ключ сохранён в DeepSeek Harness. Аккаунт готов к работе.')
  })
  ctx.effect(() => register('pair/start', ['GET'], () => pairStart()))
  ctx.effect(() => register('pair/callback', ['GET'], request => pairCallback(request)))
  ctx.effect(() => {
    if (process.env.AESTRIA_PAIR_DISABLE === '1') return () => {}
    const server = http.createServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      const origin = req.headers.origin
      // Private Network Access: browsers preflight public→loopback requests and
      // require this header, otherwise the consent page cannot reach the plugin.
      const cors = origin === 'https://aestria.net' ? { 'access-control-allow-origin': 'https://aestria.net', 'access-control-allow-private-network': 'true' } : {}
      const send = response => {
        res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...cors })
        response.body ? response.text().then(body => res.end(body)) : res.end()
      }
      if (req.method === 'OPTIONS') { res.writeHead(204, { ...cors, 'access-control-allow-methods': 'GET', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' }); return res.end() }
      if (req.method !== 'GET') { res.writeHead(405); return res.end() }
      const request = new Request(`http://127.0.0.1:${pairPort}${req.url}`, { method: 'GET' })
      if (url.pathname === '/aestria-pair/start') return void pairStart().then(send)
      if (url.pathname === '/aestria-pair/callback') return void pairCallback(request).then(send)
      res.writeHead(404); res.end()
    })
    const base = Number(process.env.AESTRIA_PAIR_PORT) || 47823
    const tryListen = port => {
      server.once('error', () => { if (port < base + 4) tryListen(port + 1) })
      server.listen(port, '127.0.0.1', () => { pairPort = port })
    }
    tryListen(base)
    return () => server.close()
  })
  ctx.effect(() => register('auth/start', ['POST'], async () => {
    const pair = newPair()
    const redirect = pairPort ? `&redirect_uri=${encodeURIComponent(`http://127.0.0.1:${pairPort}/aestria-pair/callback`)}` : ''
    return json({ state: pair.state, url: `https://aestria.net/dsh-authorize.html?state=${pair.state}&challenge=${pair.challenge}${redirect}` })
  }))
  // This plugin never revokes keys on the server: a locally removed key stays
  // active in the Aestria account, and revoking a stored key could destroy the
  // user's only copy of a personal key.
  ctx.effect(() => register('auth/finish', ['POST'], request => serialAuth(async () => {
    let body
    try { body = await request.json() } catch { return json({ error: 'Invalid request' }, 400) }
    const pending = pendingAuth.get(body?.state)
    pendingAuth.delete(body?.state)
    const codeOk = /^[A-Za-z0-9_-]{43}$/.test(body?.code || '')
    const pendingValid = !!pending && pending.expires >= Date.now()
    // Page-initiated sign-in: the consent page opened directly generates its
    // own PKCE pair and gives the user a one-time "code.verifier" bundle.
    const direct = !pendingValid && codeOk && /^[A-Za-z0-9_-]{43,128}$/.test(body?.verifier || '')
    if (!codeOk || (!pendingValid && !direct)) return json({ error: 'Expired authorization' }, 400)
    const verifier = pendingValid ? pending.verifier : body.verifier
    const result = await exchangeAndStore(body.code, verifier, pendingValid)
    return json(result, result.status || 200)
  })))
  // Local logout for any configured key (site-owned or manual): removes the
  // credential from DSH only. The key stays active in the Aestria account and
  // can be revoked there. This endpoint never calls the server revoke route.
  ctx.effect(() => register('auth/signout', ['POST'], () => serialAuth(async () => {
    const { entry } = providerView(ctx.settings)
    const ref = entry?.value?.apiKeyEnv || CREDENTIAL_ENV
    const current = await ctx.credentials.resolve(ref)
    if (!current?.value) return json({ error: 'No credential configured' }, 409)
    try {
      const latest = await ctx.credentials.resolve(ref)
      if (!latest?.value || latest.value !== current.value) return json({ error: 'Credential changed; refusing to remove replacement' }, 409)
      await ctx.credentials.deleteRecord(slotName)
      await ctx.credentials.deleteRecord(historyName)
      await ctx.credentials.unset(ref)
      pendingAuth.clear()
      const ownership = await ctx.credentials.readRecord(ownershipRecord)
      if (ownership?.kind === 'grant' && hash(current.value) === ownership.payload?.keyHash) await ctx.credentials.deleteRecord(ownershipRecord)
      return json({ connected: false, revoked: false })
    } catch { return json({ error: 'Could not remove credential' }, 503) }
  })))
  let cached = null
  let cachedUntil = 0
  let pendingCatalog = null
  const cachedCatalog = async () => {
    if (cached && Date.now() < cachedUntil) return cached
    if (!pendingCatalog) pendingCatalog = fetchCatalogItems().then(items => {
      cached = { picker: modelsFromCatalog(items), rates: spendRatesFromCatalog(items) }
      cachedUntil = Date.now() + 5 * 60_000
      return cached
    }).finally(() => { pendingCatalog = null })
    try { return await pendingCatalog } catch (error) {
      if (cached) return cached // stale prices are preferable to made-up rates
      throw error
    }
  }
  ctx.effect(() => register('state', ['GET'], async () => {
    try { const { selected, revision } = configuredModels(ctx.settings); return json({ selected, revision }) }
    catch (error) { return json({ error: String(error) }, 503) }
  }))
  ctx.effect(() => register('catalog', ['GET'], async () => {
    try {
      return json({ models: (await cachedCatalog()).picker })
    } catch (error) { return json({ error: String(error) }, 502) }
  }))
  ctx.effect(() => register('spend', ['GET'], async request => {
    const raw = new URL(request.url).searchParams.get('session')
    if (!raw || raw.length > 200 || !/^[A-Za-z0-9_-]+$/.test(raw)) return json({ error: 'Invalid session' }, 400)
    const session = ctx.sessions.get(raw)
    if (!session) return json({ error: 'Session not live' }, 404)
    try {
      const [events, catalog] = await Promise.all([session.readEvents(), cachedCatalog()])
      return json(estimateSessionSpend(events, catalog.rates))
    } catch { return json({ error: 'Session spend unavailable' }, 503) }
  }))
  ctx.effect(() => register('account', ['GET'], async () => {
    const { entry } = providerView(ctx.settings)
    const ref = typeof entry?.value?.apiKeyEnv === 'string' ? entry.value.apiKeyEnv : CREDENTIAL_ENV
    const topUpUrl = 'https://aestria.net/wallet#topup-h'
    let ownedSiteSignIn = false
    try {
      const description = await ctx.credentials.describe(ref)
      if (!description.configured) return json({ configured: false, ownedSiteSignIn: false, masked: null, balance: null, currency: null, reason: 'api-key-not-configured', topUpUrl })
      const mask = description.masked || null
      const credential = await ctx.credentials.resolve(ref)
      if (!credential?.value) return json({ configured: false, ownedSiteSignIn: false, masked: null, balance: null, currency: null, reason: 'api-key-not-configured', topUpUrl })
      const key = credential.value,activeValue=key
      const ownership = await ctx.credentials.readRecord(ownershipRecord)
      ownedSiteSignIn = ownership?.kind === 'grant' && ownership.payload?.keyHash === hash(key)
      const response = await globalThis.fetch('https://aestria.net/v1/account/balance', {
        headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(12000),
      })
      if (response.ok) {
        const data = await response.json()
        if (Number.isSafeInteger(data.balanceCents) && data.balanceCents >= 0) {
          const info = data.key
          const key = info && typeof info.name === 'string' && Number.isSafeInteger(info.limitCents) && info.limitCents >= 0
            && Number.isSafeInteger(info.spentCents) && info.spentCents >= 0 && Number.isSafeInteger(info.todayCents) && info.todayCents >= 0
            ? { name: info.name.slice(0, 120), limitCents: info.limitCents, spentCents: info.spentCents, todayCents: info.todayCents } : null
          const daily=await serialAuth(async()=>{
            if((await ctx.credentials.resolve(ref))?.value!==activeValue)return []
            return snapshot(activeValue,key?.todayCents)
          }).catch(()=>[])
          return json({ configured: true, daily, ownedSiteSignIn, masked: mask, balance: data.balanceCents, currency: typeof data.currency === 'string' ? data.currency : 'USD', key, reason: null, topUpUrl })
        }
        return json({ configured: true, ownedSiteSignIn, masked: mask, balance: null, currency: null, reason: 'unexpected-response', topUpUrl })
      }
      const code = response.status === 403 ? 'missing-scope'
        : response.status === 404 ? 'endpoint-not-deployed'
        : response.status === 401 ? 'invalid-key' : `http-${response.status}`
      return json({ configured: true, ownedSiteSignIn, masked: mask, balance: null, currency: null, reason: code, topUpUrl })
    } catch {
      return json({ configured: true, ownedSiteSignIn, masked: null, balance: null, currency: null, reason: 'network-error', topUpUrl })
    }
  }))
  ctx.effect(() => register('models', ['POST'], async request => {
    try {
      const text = await request.text()
      if (text.length > 50000) return json({ error: 'Request too large' }, 413)
      const body = JSON.parse(text)
      if (!Array.isArray(body.models) || body.models.length > 500 || body.models.some(id => typeof id !== 'string' || !id || id.length > 256) || new Set(body.models).size !== body.models.length) return json({ error: 'Invalid model selection' }, 400)
      const known = new Set(modelsFromCatalog(await fetchCatalogItems()).map(model => model.id))
      const current = configuredModels(ctx.settings)
      const previouslySelected = new Set(current.selected)
      if (body.models.some(id => !known.has(id) && !previouslySelected.has(id))) return json({ error: 'Selection contains unavailable models; refresh catalog' }, 400)
      await ctx.settings.update(current.ns, { models: body.models.map(id => ({ id, input: ['text', 'image'], compat: { supportsStore: false, supportsDeveloperRole: false } })) }, current.revision)
      const { selected, revision } = configuredModels(ctx.settings)
      return json({ selected, revision })
    } catch (error) { return json({ error: String(error) }, 409) }
  }))
}
