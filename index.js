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

// Picker list: chat models with an active channel only.
export function modelsFromCatalog(items) {
  return items.filter(item => item && item.kind === 'chat'
    && typeof item.id === 'string' && item.id.length > 0
    && !/embedding|rerank/i.test(item.id)
    && Array.isArray(item.channels) && item.channels.some(channel => channel?.status === 'active'))
    .map(item => ({ id: item.id, label: typeof item.name === 'string' && item.name ? item.name : item.id, brand: typeof item.brand === 'string' ? item.brand : null,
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
    const page = (title, text) => new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Aestria</title><body style="margin:0;min-height:100svh;display:grid;place-items:center;background:#000;color:#fff;font:16px/1.5 Inter,-apple-system,system-ui,sans-serif;padding:24px;box-sizing:border-box"><main style="width:min(420px,100%);display:grid;gap:20px;justify-items:center;text-align:center"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><defs><linearGradient id="aeGlassA" x1="0" y1="0" x2=".32" y2="1"><stop stop-color="#fff" stop-opacity=".66"/><stop offset=".46" stop-color="#fff" stop-opacity=".32"/><stop offset=".77" stop-color="#fff" stop-opacity=".52"/><stop offset="1" stop-color="#fff" stop-opacity=".36"/></linearGradient></defs><g fill="url(#aeGlassA)" stroke="white" stroke-linejoin="round" stroke-width=".8"><path d="M18 2.5 33.7 33.4H25.8L18 17.2 10.2 33.4H2.3Z"/><rect x="15.55" y="18.5" width="4.9" height="11.6" rx="2.45"/></g></svg><div><h1 style="margin:0;font-size:24px;letter-spacing:-.03em">Aestria</h1><p style="margin:4px 0 0;font-size:14px;color:#a8a8a8">рынок ИИ-моделей</p></div><section style="width:100%;box-sizing:border-box;padding:clamp(16px,4vw,32px);display:grid;gap:16px;background:linear-gradient(180deg,rgba(22,30,43,.8),rgba(13,18,27,.85));border:1px solid rgba(255,255,255,.18);border-radius:24px;box-shadow:0 12px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.08)"><h2 style="margin:0;font-size:20px;letter-spacing:-.02em">${title}</h2><p style="margin:0;font-size:14px;color:#a8a8a8">${text}</p></section></main>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    if (!pending || pending.expires < Date.now() || !/^[A-Za-z0-9_-]{43}$/.test(code)) return page('Ссылка устарела', 'Начните подключение заново на странице Aestria.')
    const result = await exchangeAndStore(code, pending.verifier, true)
    if (result.error) return page('Не удалось подключить', `${authErrorText[result.kind] || 'Ошибка подключения к Aestria.'} (код ${result.status})`)
    return result.providerAbsent
      ? page('Готово!', 'Ключ сохранён в DeepSeek Harness. Модели Aestria появятся после обновления DSH до версии 0.2.3 или новее — в текущей сборке провайдер не активируется.')
      : page('Готово!', 'Ключ подключён. Вернитесь в DeepSeek Harness — аккаунт уже активен.')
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
      await ctx.credentials.unset(ref)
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
    const topUpUrl = 'https://aestria.net/home'
    let ownedSiteSignIn = false
    try {
      const description = await ctx.credentials.describe(ref)
      if (!description.configured) return json({ configured: false, ownedSiteSignIn: false, masked: null, balance: null, currency: null, reason: 'api-key-not-configured', topUpUrl })
      const mask = description.masked || null
      const credential = await ctx.credentials.resolve(ref)
      if (!credential?.value) return json({ configured: false, ownedSiteSignIn: false, masked: null, balance: null, currency: null, reason: 'api-key-not-configured', topUpUrl })
      const key = credential.value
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
          return json({ configured: true, ownedSiteSignIn, masked: mask, balance: data.balanceCents, currency: typeof data.currency === 'string' ? data.currency : 'USD', key, reason: null, topUpUrl })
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
