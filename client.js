window.__ModuleLoader__.load({
  id: '@aestrianet/dsh-plugin-aestria',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const base = 'api/aestria/'
    const ru = typeof navigator !== 'undefined' && /^ru\b/i.test(navigator.language)
    const t = (english, russian) => ru ? russian : english
    const css = `.ae-section{display:flex;flex-direction:column;gap:20px;padding:24px 24px 36px;color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);max-width:820px}.ae-hero{display:flex;align-items:center;gap:14px}.ae-hero h2{margin:0;font:var(--dsw-font-l-20)}.ae-hero p{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-13)}.ae-badge{width:44px;height:44px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;flex:none;background:var(--dsw-alias-accent-bg);color:var(--dsw-alias-text-on-accent)}.ae-card{background:var(--dsw-alias-settings-card-fill);border:1px solid var(--dsw-alias-settings-card-stroke);border-radius:var(--dsw-radius-md);padding:16px;display:flex;flex-direction:column;gap:14px}.ae-row{display:flex;align-items:center;gap:10px}.ae-grow{flex:1;min-width:0}.ae-title{font:var(--dsw-font-s-strong-14)}.ae-muted{color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-13)}.ae-dim{color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xxs-12)}.ae-error{color:var(--dsw-alias-state-error-primary);font:var(--dsw-font-xs-13)}.ae-button,.ae-icon{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:var(--dsw-radius-sm);font:var(--dsw-font-xs-13)}.ae-button{min-height:36px;padding:7px 12px;border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}.ae-button:hover{background:var(--dsw-alias-interactive-bg-hover)}.ae-button.primary{background:var(--dsw-alias-accent-bg);border-color:transparent;color:var(--dsw-alias-text-on-accent)}.ae-button:disabled,.ae-icon:disabled{opacity:.4;cursor:default}.ae-input{width:100%;box-sizing:border-box;min-height:38px;padding:8px 12px;border-radius:var(--dsw-radius-sm);border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit}.ae-icon{width:32px;height:32px;color:var(--dsw-alias-label-secondary)}.ae-icon:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}.ae-list{border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);overflow:hidden}.ae-scroll{max-height:430px;overflow:auto}.ae-item{min-height:44px;display:flex;align-items:center;gap:10px;padding:8px 10px;border-top:1px solid var(--dsw-alias-border-l2);cursor:pointer}.ae-item:first-child{border-top:0}.ae-item:hover{background:var(--dsw-alias-interactive-bg-hover)}.ae-item input{width:20px;height:20px;accent-color:var(--dsw-alias-accent-bg);cursor:pointer}.ae-id{font:var(--dsw-font-xs-13);overflow-wrap:anywhere}.ae-group{padding:9px 10px;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--dsw-alias-border-l3);font:var(--dsw-font-xs-strong-13);color:var(--dsw-alias-label-secondary)}@media(max-width:640px){.ae-section{padding:18px 16px 30px}.ae-row{align-items:flex-start;flex-wrap:wrap}}`
      const extraCss = `.ae-section button:focus-visible,.ae-section a:focus-visible,.ae-section input:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}.ae-badge{background:#0d0f12;color:#f2f4f7}.ae-brand{width:28px;height:28px;flex:none;background-color:var(--dsw-alias-label-primary);-webkit-mask-image:var(--ae-brand-url);mask-image:var(--ae-brand-url);-webkit-mask-position:center;mask-position:center;-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}.ae-price{font:var(--dsw-font-xxs-12);color:var(--dsw-alias-label-secondary);white-space:nowrap}.ae-balance{font:var(--dsw-font-l-20);font-weight:650}.ae-account-actions{display:flex;gap:8px;flex-wrap:wrap}.ae-account-actions .ae-button{min-height:40px}.ae-item .ae-grow{min-width:0}.ae-account-head{display:flex;align-items:flex-start;gap:16px;min-width:0}.ae-account-identity{min-width:0;overflow:hidden}.ae-account-head .ae-account-actions{margin-left:auto;flex:none}.ae-account-key{min-width:0;flex-wrap:nowrap;margin-top:4px}.ae-account-key .ae-grow{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;overflow-wrap:normal}.ae-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.ae-metric{min-height:72px;padding:8px 12px;border:1px solid var(--dsw-alias-settings-card-stroke);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0}.ae-metric:first-child{background:var(--dsw-alias-settings-card-fill);border-color:var(--dsw-alias-label-tertiary)}.ae-metric-value{font:var(--dsw-font-l-20);font-weight:650;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap}.ae-metric-detail{margin-top:4px}.ae-meter{height:4px;background:var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);overflow:hidden}.ae-meter span{display:block;height:100%;background:var(--dsw-alias-label-primary)}@media(max-width:650px){.ae-metrics{grid-template-columns:1fr}.ae-metric{min-height:72px}.ae-account-head .ae-account-actions{margin-left:0}}`
     async function api(path, options) {
      const response = await fetch(new URL(base + path, document.baseURI), { ...options, headers: { 'content-type': 'application/json' } })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`)
      return body
    }
    // Transparent Aestria artwork bundled locally for the offline session meter.
    const glassMark = 'data:image/png;base64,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'
    function Mark({ size = 20 }) {
      return h('img', { src: glassMark, alt: '', width: size, height: size, 'aria-hidden': true,
        style: { display: 'block', flexShrink: 0, filter: 'drop-shadow(0 0 1px #0008)' } })
    }
     function Arrow({ direction }) { return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: direction === 'up' ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4' })) }
     // The label slot is single for all providers. Preserve other labels unchanged.
     // Aestria's patch declares `provider: aestria`; these asset filenames also
     // exist in Aestria's public/assets/brands catalog.
     // White Tencent HY mask embedded only in the extension.
     // Bundle Qwen artwork so the picker does not depend on a deployed /assets/brands path.
      const qwenMask = 'data:image/webp;base64,UklGRmAEAABXRUJQVlA4TFQEAAAvP8APEH+loG0byfxJ39PujsL8z7+CtA1YtD+jbduoaENuzwDWBH+B8odAEC5AJEFcwktVF9pApFhthUAIO7gwYp9EeJDx9EqfBw0D0YgL2Fa4CHOFQvxmAUHR2jZDkvTF/+dUj22b67Ftz3pse23btrdV8Ud8F1mZkdF5BRH9nwBkVuz92kcy/n1nHByarzjI6g+HqmucuCm9wcr6eRxF4xT36FkerXuqk4YpHqGx2vg8tGnyYRKNy4uuoq4bEMUuGlM97yOjDICTUb/EkBT50+M1jx3bOhKST3GWngP+7RJILnEz+0KsE33tNr8fIS6T4hUaB77NkyjyKFbT2MAYeqY7yeGk9XkzaHwRmqPAbhqbGfggtMqJiDgAipeib4iPx1GUiaBcoXg1WmNOVQgwdvKkSZMnAFLgEH1DjCugHYJFr//1f3d3998frIO6Yd/G0AjjGxAAEDf7H1avRQubaU2I5hdAOxRvsD+WtuN3Q7XAm/QNaPMKFKVraaz0fAYtLCTbfqD7+dc4kZLBX8RQFcN/U9wg7Pcc+L/WQFD6BAMTjfegggVPX758ZSAvXzo8BYLy32JMofFhqKCJgkrWNH4g6qTI3xpcXqD65xiTaNwJRX5BtVQdYUgL8eeR4rIJFp6+fefunVvH50IqWp9ES6LnGWguxS7P8p5N0DKsZo0Yemc6ySNupmfbd7b532SREsVrtCQaX4bmUbxCz3LPW9AyN7svxCQaV0FzKFbTWG3xAWgHFOfo63xaqKvntPgsje9WOBn9awhJNB6A1lMcpDHVuA3aAcUeWloIf44VqSMy7s8QkkL8Ybi4Dqh8REui52VoHcUVGtM9T6Aow2N1YvDznaYpFniLNWLonuakA4rnaEk0vo5ab9BY1/gCtETc1O4Qk2hcD01RbKCxvnE5tAMFTtLSQvyqS1yVk8Ffx5DlY5USp/IVQxKNR6FVBY7RmNO4G6WCVb+EmBbD3xOdlImb+HeIeeK7JSKT/mVgTc/r0DLFDRqzBn6tHYqb9KxtYQm0Q7E0GPNafB0AFMuCMQPfgpS9zWxc2yHuHeagcQsUUGyhMa/xdQig2EhjzhC/6XLOybDvYsgTrT3PKVDgRvRZGLkYoniWnunBQmkfL0LRcSffMgxyU7tDTIus/mK0upIdtCwh/jTMFbhPY3Lge6/88OOPP/7w5dXxcADgpPUZLYdxP1p4lMbkaP2zMKRTAIdSxeosxk9UVT6q43kBLZSqQ6XiZfp6ba5EF/bQmBzC72NEXCkSxc1ss+1r9vNFFDL61xDSjPtQIKNiew9rvz9eBuEcjcnGj1VdDgjmPHn16tVrlVevXdjegmJ2X4h1VkCRV5DRFThLz2Tji1DklqK2g+K5mBZDzwwn2bIWOMk04ykUaLJgeneICSH+OEJco6A4QZ9g3AFFs50M/yGECuN7TtF0xTa2Y0nwfAjNg+JFVl+AovnOdZ3/I5Ix/PQU1GUB'
      const tencentHyMask = 'data:image/webp;base64,UklGRq4CAABXRUJQVlA4TKICAAAvP8APEHVIcttIkKT5/6cJVE9FVkVi7pGbG50REgAALBvpgrNt27Zt27Zt++5t27Zt27ZtBA7cto2kuGeqGc+e+UO9ELBqusCpsYoqXHtmcpdZzrKugmZijuB+GyBWEDBtT9I7FMPdEDotCRZ7HDv+d1tM7UcAPHNO5OHXaq32Wn5dnlPIT3Qj3faymnERUE5f7EfYbr91E0n3XEXWJxy74pZ0VWB2sotL0Ls/nuZRfuEJP9G/reQ6iYSu9kJ2sqe5g+j+dtvJ7NFFp2iZb465Y5m3vQo3d08/tBF64LlAwm7iWdrdLvJ9kOzijfjr/wOF64GnWRTGnlA5jCOdJRRrT6VVwaPghaOdpytpK6PRRWDZ/3J64OmbJjj27OL2e8r0dJZnnOyy68301POYSvbyDIITdpsyPT2SFHlCZWv8NceSkm0DvXtpgAB22JuHPQ+f6aDti7ooZU18vPI8Hed5r3EkmDFhehOLVhgukHaILQc2H7G+xIrlJRYfMV+LGeMv84c/etXhp/BtHUn/dGAggseGMJAWeQiBL/TwX8/taIO1v3SyC/ApWv5EN17tHlRAbnQJDclv25heNODSMSC11a7swebwO4i24OwBKNj9mPSbRj5Jz7+YdDO9akMlKtz739ZMIPUOSA0TSNsHJP98kpDHMekn1exvLViMdky6Cqz0E3ED0vIJpKEBqTqdBMueAckrnyTieUz6RjGfZIZ2OLtY+aTkAWlR+skuYwNS2QTSgXDAmls+Scwr/ETdZ3L5JKuwyCHt7ARSxoA0dwJp8oBUOIF0ZEByyidJeBuTPpDOJ9niMenEBFLu4MSMCWQPQk56rHJyQP4vMLuT8hbxb99U22sS+RWbBx7L6QLT97QkSTx3LckcC6i/pgXHgjKiAA=='
     const modelBrandFamilies = [
       [/^claude-/i, 'anthropic'], [/^gemini-/i, 'google'],
       [/^deepseek-/i, 'deepseek'], [/^grok-/i, 'xai'],
        [/^glm-/i, 'zhipu'], [/^(qwen|qwq)/i, 'qwen'], [/^(hy[-_.\d]|hunyuan)/i, 'tencent-hy'],
       [/^kimi-/i, 'moonshot'], [/^gpt-/i, 'openai'],
       [/^minimax-/i, 'minimax'],
     ]
     function ModelPickerLabel({ provider, model }) {
       const id = String(model?.id || '')
       const label = String(model?.name || model?.label || id)
       if (provider?.id !== 'aestria') return h('span', null, label)
       const explicit = String(model?.brand || '').toLowerCase()
        const family = modelBrandFamilies.find(([pattern]) => pattern.test(id))?.[1]
        const brand = family === 'qwen' || family === 'tencent-hy' ? family : brandFiles[explicit] && brandFiles[explicit] !== 'all'
          ? brandFiles[explicit] : family
        const maskUrl = brand === 'tencent-hy' ? tencentHyMask : brand === 'qwen' ? qwenMask : `https://aestria.net/assets/brands/${brand}.webp`
        const icon = brand
          ? h('span', { 'aria-hidden': true, style: { display: 'inline-block', width: 18, height: 18,
            flex: 'none', backgroundColor: '#fff', maskImage: `url("${maskUrl}")`,
            WebkitMaskImage: `url("${maskUrl}")`, maskSize: 'contain',
            WebkitMaskSize: 'contain', maskPosition: 'center', WebkitMaskPosition: 'center',
            maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' } })
          : h('span', { 'aria-hidden': true, style: { display: 'inline-flex', alignItems: 'center',
            justifyContent: 'center', width: 18, height: 18, flex: 'none', color: '#fff' } }, h(Mark, { size: 13 }))
       return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 8,
         minWidth: 0, maxWidth: '100%', verticalAlign: 'middle' } }, icon,
         h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label))
     }
     function Close() { return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d: 'M4 4l8 8M12 4l-8 8' })) }
      const brandFiles = { openai:'openai', anthropic:'anthropic', google:'google', deepseek:'deepseek', xai:'xai', meta:'meta', qwen:'qwen', alibaba:'alibaba', '阿里巴巴':'alibaba', amazon:'amazon', minimax:'minimax', moonshot:'moonshot', zhipu:'zhipu', '智谱':'zhipu', '字节跳动':'doubao', '讯飞':'all', tencent:'tencent', xiaomi:'xiaomi', meituan:'meituan', stepfun:'stepfun' }
      const brandIcon = m => { const brand=String(m.brand||'').toLowerCase(); const id=String(m.id||'').toLowerCase(); const inferred=id.startsWith('claude-')?'anthropic':id.startsWith('gemini-')?'google':id.startsWith('deepseek-')?'deepseek':id.startsWith('grok-')?'xai':id.startsWith('glm-')?'zhipu':/^(qwen|qwq)/.test(id)?'qwen':/^(hy[-_.\d]|hunyuan)/.test(id)?'tencent-hy':id.startsWith('kimi-')?'moonshot':id.startsWith('gpt-')?'openai':id.startsWith('minimax-')?'minimax':null; const file=inferred==='qwen'||inferred==='tencent-hy'?inferred:brandFiles[brand] || inferred || 'all'; const url=file==='tencent-hy'?tencentHyMask:file==='qwen'?qwenMask:`https://aestria.net/assets/brands/${file==='all'?'all.svg':file+'.webp'}`; return h('span',{className:'ae-brand',style:{'--ae-brand-url':`url("${url}")`},role:'img','aria-label':m.brand||file}) }
      const displayPrice = value => value.toFixed(2)
      const priceLabel = m => m.priceUnit === 'usd_per_1m' && Number.isFinite(m.inputUsdPerM) && Number.isFinite(m.outputUsdPerM) ? (ru?`Вход $${displayPrice(m.inputUsdPerM)} · выход $${displayPrice(m.outputUsdPerM)} / 1 млн токенов`:`Input $${displayPrice(m.inputUsdPerM)} · output $${displayPrice(m.outputUsdPerM)} / 1M tokens`) : Number.isFinite(m.priceUsdPerCall) ? (ru?`$${displayPrice(m.priceUsdPerCall)} / вызов`:`$${displayPrice(m.priceUsdPerCall)} / call`) : ''
    function same(left, right) { return left.length === right.length && left.every((value,index)=>value===right[index]) }
    function Section() {
      const [catalog, setCatalog] = React.useState([])
      const [selected, setSelected] = React.useState([])
      const [original, setOriginal] = React.useState([])
      const [query, setQuery] = React.useState('')
      const [account, setAccount] = React.useState(null)
       const [accountLoading, setAccountLoading] = React.useState(false)
       const [accountError, setAccountError] = React.useState('')
      const [stateLoading, setStateLoading] = React.useState(true)
      const [catalogLoading, setCatalogLoading] = React.useState(true)
      const [stateError, setStateError] = React.useState('')
      const [catalogError, setCatalogError] = React.useState('')
       const [status, setStatus] = React.useState('')
       const [authStatus, setAuthStatus] = React.useState('')
      const [saving, setSaving] = React.useState(false)
      const [authUrl, setAuthUrl] = React.useState('')
      const [attempt, setAttempt] = React.useState(0)
      const [waiting, setWaiting] = React.useState(false)
      const [prepareFailed, setPrepareFailed] = React.useState(false)
      const [authBusy, setAuthBusy] = React.useState(false)
        React.useEffect(() => { let tag=document.querySelector('style[data-aestria-panel]'); if(!tag){tag=document.createElement('style');tag.dataset.aestriaPanel='';document.head.append(tag)} tag.textContent=css+extraCss; return ()=>tag.remove() },[])
      const loadState = () => {
        setStateLoading(true); setStateError('')
        return api('state').then(state => { setSelected(state.selected); setOriginal([...state.selected]); setStateError('') })
          .catch(error => setStateError(error.message))
          .finally(() => setStateLoading(false))
      }
       const loadAccount = () => { setAccountLoading(true); setAccountError(''); return api('account').then(setAccount).catch(()=>{setAccount(null);setAccountError(t('Could not load account. Try again.','Не удалось загрузить аккаунт. Повторите запрос.'))}).finally(()=>setAccountLoading(false)) }
      const loadCatalog = () => {
        setCatalogLoading(true); setCatalogError('')
        return api('catalog').then(list => { setCatalog(list.models); setCatalogError('') })
          .catch(error => setCatalogError(error.message))
          .finally(() => setCatalogLoading(false))
      }
      React.useEffect(() => { void loadState(); void loadAccount(); void loadCatalog() }, [])
      const catalogIds = new Set(catalog.map(x=>x.id))
      const byId = new Map(catalog.map(x=>[x.id,x]))
      const term=query.trim().toLowerCase()
      const chosen=selected.filter(id=>catalogIds.has(id)).map(id=>byId.get(id))
      const extras=selected.filter(id=>!catalogIds.has(id))
      const matches=(m)=>`${m.id} ${m.label}`.toLowerCase().includes(term)
      const unchosen=catalog.filter(m=>!selected.includes(m.id)&&matches(m))
      const move=(id,delta)=>setSelected(before=>{const at=before.indexOf(id),to=at+delta;if(at<0||to<0||to>=before.length)return before;const after=[...before];after.splice(to,0,after.splice(at,1)[0]);return after})
      const remove=id=>setSelected(before=>before.filter(x=>x!==id))
      const toggle=id=>setSelected(before=>before.includes(id)?before.filter(x=>x!==id):[...before,id])
      const dirty=!same(selected,original)
      const save=async()=>{if(!selected.length&&!window.confirm(t('Remove every Aestria model from the picker?','Убрать все модели Aestria из пикера?')))return;setSaving(true);setStatus(t('Saving…','Сохранение…'));try{const result=await api('models',{method:'POST',body:JSON.stringify({models:selected})});setSelected(result.selected);setOriginal([...result.selected]);setStatus(t('Saved. The normal model picker uses this selection.','Сохранено. Обычный пикер использует этот выбор.'));void loadAccount()}catch(error){setStatus(`${t('Could not save','Не удалось сохранить')}: ${error.message}`)}finally{setSaving(false)}}
      const cancel=()=>{setSelected([...original]);setStatus(t('Changes discarded.','Изменения отменены.'))}
      // Use a native external link so the desktop shell receives a direct user gesture.
      const needsLogin = Boolean(account && !account.configured)
      React.useEffect(() => {
        if (!needsLogin) { setAuthUrl(''); return }
        let disposed = false, timer
        const prepare = async () => {
          try {
            const result = await api('auth/start', {method:'POST'})
            if (disposed) return
            const link = new URL(result.url)
            if (link.origin !== 'https://aestria.net' || !['/dsh-authorize','/dsh-authorize.html'].includes(link.pathname)) throw new Error('Unexpected authorization URL')
            setPrepareFailed(false)
            setAuthUrl(link.href)
            timer = setTimeout(prepare, 30000)
          } catch {
            if (!disposed) { setAuthUrl(''); setPrepareFailed(true) }
          }
        }
        void prepare()
        return () => { disposed = true; clearTimeout(timer) }
      }, [needsLogin, attempt])
      const startAuth = () => {
        setAuthStatus(t('Choose a key on Aestria and click Connect.', 'На сайте Aestria выберите ключ и нажмите «Подключить».'))
        setWaiting(true)
        setAttempt(n => n + 1)
      }
      React.useEffect(() => {
        if (!waiting) return
        if (account?.configured) {
          setWaiting(false)
          setAuthStatus(t('Connected to Aestria.', 'Аккаунт Aestria подключён.'))
          return
        }
        const poll = setInterval(() => { void loadAccount() }, 2500)
        const expiry = setTimeout(() => {
          setWaiting(false)
          setAuthStatus(t('Sign-in timed out. Try again.', 'Время входа истекло. Попробуйте ещё раз.'))
        }, 120000)
        return () => { clearInterval(poll); clearTimeout(expiry) }
      }, [waiting, attempt, account?.configured])
      const signIn = authUrl
        ? h('a', {className:'ae-button primary', href:authUrl, target:'_blank', rel:'noopener noreferrer', onClick:startAuth}, t('Sign in via Aestria','Войти через Aestria'))
        : h('button', {className:'ae-button', type:'button', disabled:!prepareFailed, onClick:()=>{setPrepareFailed(false);setAttempt(n=>n+1)}}, prepareFailed?t('Retry sign-in preparation','Повторить подготовку входа'):t('Preparing sign-in…','Готовим вход…'))
       const signout=async()=>{if(!window.confirm(t('Sign out of Aestria in DSH? The API key stays active in your Aestria account; revoke it there if needed.','Выйти из Aestria в DSH? API-ключ останется активным в аккаунте Aestria; при необходимости отзовите его там.')))return;setAuthBusy(true);setAuthStatus('');try{await api('auth/signout',{method:'POST'});setAuthStatus(t('Signed out locally. The key was not revoked on Aestria.','Вы вышли локально. Ключ не отозван на Aestria.'));await loadAccount()}catch(error){setAuthStatus(error.message);await loadAccount()}finally{setAuthBusy(false)}}
       const hero=h('div',{className:'ae-hero'},h('span',{className:'ae-badge'},h(Mark,{size:25})),h('div',null,h('h2',null,'Aestria'),h('p',{className:'ae-muted'},t('Models in the DSH picker, with an honest account status.','Модели в пикере DSH и честный статус аккаунта.'))))
       const keyRow=h('div',{className:'ae-row ae-account-key'},h('span',{className:'ae-muted'},t('API key','API-ключ')),h('span',{className:'ae-grow ae-muted',title:account?.masked||undefined},account?.configured?(account.masked?account.masked.replace(/^(.{2,10}).*(.{4})$/,'$1••••$2'):t('Configured','Настроен')):accountError?t('Status unavailable','Статус недоступен'):accountLoading?t('Checking…','Проверка…'):t('Not configured','Не настроен')))
       const reasonText={ 'api-key-not-configured':t('Set AESTRIA_API_KEY in Models settings.','Укажите AESTRIA_API_KEY в настройках моделей.'), 'endpoint-not-deployed':t('Balance API is not deployed yet.','API баланса ещё не развёрнуто.'), 'missing-scope':t('This key needs account:read scope.','Ключу нужен доступ account:read.'), 'invalid-key':t('The configured key was rejected.','Настроенный ключ отклонён.'), 'network-error':t('Could not reach Aestria.','Не удалось связаться с Aestria.') }
       const balanceText=Number.isSafeInteger(account?.balance)?new Intl.NumberFormat(ru?'ru-RU':'en-US',{style:'currency',currency:account.currency||'USD'}).format(account.balance/100):'—'
        const money=cents=>Number.isSafeInteger(cents)?new Intl.NumberFormat(ru?'ru-RU':'en-US',{style:'currency',currency:account?.currency||'USD'}).format(cents/100):'—'
        const keyInfo=account?.key
        const hasLimit=Number.isSafeInteger(keyInfo?.limitCents)&&keyInfo.limitCents>0
        const remaining=hasLimit?Math.max(0,keyInfo.limitCents-keyInfo.spentCents):null
        const spent=Number.isSafeInteger(keyInfo?.spentCents)?keyInfo.spentCents:null
        const today=Number.isSafeInteger(keyInfo?.todayCents)?keyInfo.todayCents:null
        const metric=(label,value,detail,extra)=>h('div',{className:'ae-metric'},h('div',{className:'ae-muted'},label),h('div',{className:'ae-metric-value'},value),h('div',{className:'ae-muted ae-metric-detail'},detail),extra)
          const metrics=h('div',{className:'ae-metrics'},metric(t('Available','Доступно'),balanceText,Number.isSafeInteger(account?.balance)?t(`On account ${balanceText}`,`На счёте ${balanceText}`):accountError?h('span',{className:'ae-error',role:'alert'},accountError):account?.reason?(reasonText[account.reason]||account.reason):t('No balance data','Нет данных о балансе')),metric(t('Key limit remaining','Остаток лимита ключа'),hasLimit?money(remaining):keyInfo?.limitCents===0?'∞':'—',hasLimit?t(`${money(spent)} of ${money(keyInfo.limitCents)} spent`, `Израсходовано ${money(spent)} из ${money(keyInfo.limitCents)}`):keyInfo?.limitCents===0?t('No spending limit set','Лимит расходов не установлен'):t('No limit data','Нет данных о лимите'),hasLimit?h('div',{className:'ae-meter',role:'progressbar','aria-valuemin':0,'aria-valuemax':keyInfo.limitCents,'aria-valuenow':Math.min(spent,keyInfo.limitCents)},h('span',{style:{width:`${Math.min(100,100*spent/keyInfo.limitCents)}%`}})):null),metric(t('Key spending','Расход ключа'),money(spent),today===null?t('Today: —','Сегодня: —'):t(`Today ${money(today)}`,`Сегодня ${money(today)}`)))
           const accountCard=h('section',{className:'ae-card'},h('div',{className:'ae-account-head'},h('div',{className:'ae-grow ae-account-identity'},h('div',{className:'ae-title'},t('Aestria account','Аккаунт Aestria')),keyRow),h('div',{className:'ae-account-actions'},account?.topUpUrl?h('a',{className:'ae-button primary',href:account.topUpUrl,target:'_blank',rel:'noopener noreferrer'},t('Top up','Пополнить')):null,h('button',{className:'ae-button',type:'button',onClick:loadAccount,disabled:accountLoading},accountLoading?t('Checking…','Проверка…'):t('Refresh','Обновить')))),account&&!account.configured?h('div',{className:'ae-row ae-account-actions'},signIn):account?.configured?h('div',{className:'ae-row ae-account-actions'},h('button',{className:'ae-button',type:'button',onClick:signout,disabled:authBusy},t('Sign out','Выйти'))):null,authStatus?h('div',{className:'ae-muted',role:'status','aria-live':'polite'},authStatus):null,metrics,stateError?h('div',{className:'ae-error',role:'alert'},stateError):null)
       const nameBlock=(m)=>h('span',{className:'ae-grow'},h('div',{className:'ae-title'},m.label),m.label===m.id?null:h('div',{className:'ae-dim ae-id'},m.id),priceLabel(m)?h('div',{className:'ae-price'},priceLabel(m)):null)
      const list=h('div',{className:'ae-list ae-scroll'},chosen.length?h('div',{className:'ae-group'},t('In picker','В пикере')):null,chosen.map((m,i)=>h('div',{className:'ae-item',key:m.id},h('span',{className:'ae-dim'},i+1),brandIcon(m),nameBlock(m),h('button',{className:'ae-icon',type:'button',disabled:i===0,onClick:()=>move(m.id,-1),'aria-label':t(`Move ${m.label} up`,`Поднять ${m.label}`)},h(Arrow,{direction:'up'})),h('button',{className:'ae-icon',type:'button',disabled:i===chosen.length-1,onClick:()=>move(m.id,1),'aria-label':t(`Move ${m.label} down`,`Опустить ${m.label}`)},h(Arrow,{direction:'down'})),h('button',{className:'ae-icon',type:'button',onClick:()=>remove(m.id),'aria-label':t(`Remove ${m.label}`,`Убрать ${m.label}`)},h(Close)))),extras.length?h('div',{className:'ae-group'},t('Outside catalog','Вне каталога')):null,extras.map(id=>h('div',{className:'ae-item',key:id},h('span',{className:'ae-grow ae-id'},id),h('button',{className:'ae-icon',type:'button',onClick:()=>remove(id),'aria-label':t(`Remove ${id}`,`Убрать ${id}`)},h(Close)))),unchosen.length?h('div',{className:'ae-group'},term?t('Matching models','Подходящие модели'):t('Available models','Доступные модели')):null,unchosen.map(m=>h('label',{className:'ae-item',key:m.id},h('input',{type:'checkbox',checked:false,onChange:()=>toggle(m.id),'aria-label':t(`Add ${m.label}`,`Добавить ${m.label}`)}),brandIcon(m),nameBlock(m))))
      const modelsHeader=h('div',{className:'ae-row'},h('div',{className:'ae-grow'},h('div',{className:'ae-title'},t('Models in the picker','Модели в пикере')),h('div',{className:'ae-muted'},catalogLoading?t('Loading catalog…','Загрузка каталога…'):catalogError?h('span',{className:'ae-error'},catalogError):`${selected.length} / ${catalog.length} ${t('models selected','моделей выбрано')}`)),stateError?h('button',{className:'ae-button',type:'button',onClick:loadState},t('Retry selection','Повторить выбор')):null,catalogError?h('button',{className:'ae-button',type:'button',onClick:loadCatalog},t('Retry catalog','Повторить каталог')):null)
      const search=h('input',{className:'ae-input',type:'search',value:query,onChange:e=>setQuery(e.target.value),placeholder:t('Search model name or ID','Поиск названия или ID модели'),'aria-label':t('Search catalog','Поиск по каталогу')})
      const actions=h('div',{className:'ae-row'},h('span',{className:'ae-grow ae-dim',role:'status','aria-live':'polite'},status),dirty?h('button',{className:'ae-button',type:'button',disabled:saving,onClick:cancel},t('Cancel','Отмена')):null,h('button',{className:'ae-button primary',type:'button',disabled:!dirty||saving||stateLoading||!!stateError||catalogLoading||!!catalogError,onClick:save},saving?t('Saving…','Сохранение…'):t('Save selection','Сохранить выбор')))
      return h('section',{className:'ae-section'},hero,accountCard,h('section',{className:'ae-card'},modelsHeader,search,list,actions))
    }
     function ModelsCard(){return h('div',{className:'ae-card',style:{marginTop:12}},h('div',{className:'ae-row'},h('span',{className:'ae-badge',style:{width:32,height:32,borderRadius:8}},h(Mark,{size:19})),h('div',{className:'ae-grow'},h('div',{className:'ae-title'},'Aestria'),h('div',{className:'ae-muted'},t('Manage models and account in Settings → Aestria.','Управление моделями и аккаунтом: Настройки → Aestria.'))),h('a',{className:'ae-button',href:'#/settings/aestria',style:{textDecoration:'none'}},t('Open','Открыть'))))}
    // Compact dock chip: 12px detail type, one neutral ramp from theme tokens.
    const spendCss = `.ae-spend-anchor{position:relative;display:inline-flex;align-items:center;padding:4px 8px;border-radius:var(--dsw-radius-sm);font:var(--dsw-font-xxs-12);color:var(--dsw-alias-label-secondary);cursor:default;outline-offset:2px}.ae-spend-anchor:focus-visible{outline:2px solid var(--dsw-alias-label-primary)}.ae-spend-pill{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.ae-spend-amount{font:var(--dsw-font-xs-13);font-weight:600;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}.ae-spend-unpriced{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}.ae-spend-pop{display:none;position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);z-index:1000;width:340px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:12px;border-radius:var(--dsw-radius-md);border:1px solid var(--dsw-alias-settings-card-stroke);background:var(--dsw-alias-settings-card-fill);color:var(--dsw-alias-label-primary);box-shadow:0 6px 20px rgba(0,0,0,.16);font:var(--dsw-font-xxs-12);line-height:1.4}.ae-spend-anchor:hover .ae-spend-pop,.ae-spend-anchor:focus-within .ae-spend-pop{display:flex;flex-direction:column;gap:4px}.ae-spend-line{display:flex;justify-content:space-between;align-items:baseline;gap:12px;min-width:0}.ae-spend-line>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}.ae-spend-line strong{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}.ae-spend-head strong{font:var(--dsw-font-xs-13);font-weight:650}.ae-spend-models{border-top:1px solid var(--dsw-alias-settings-card-stroke);padding-top:8px;display:flex;flex-direction:column;gap:4px}.ae-spend-scroll{max-height:168px;overflow-y:auto}.ae-spend-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ae-spend-toggle{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:4px;align-self:flex-start;padding:4px 8px;border-radius:var(--dsw-radius-sm);font:var(--dsw-font-xxs-12);color:var(--dsw-alias-label-secondary)}.ae-spend-toggle:hover{color:var(--dsw-alias-label-primary)}.ae-spend-toggle:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:1px}.ae-spend-note{border-top:1px solid var(--dsw-alias-settings-card-stroke);padding-top:8px;color:var(--dsw-alias-label-secondary);line-height:1.45}`
    const money = n => typeof n === 'number' && Number.isFinite(n) ? `${n.toLocaleString(ru?'ru-RU':'en-US',{minimumFractionDigits:2,maximumFractionDigits:4})} $` : '—'
    const moneyShort = n => typeof n === 'number' && Number.isFinite(n) ? `${n.toLocaleString(ru?'ru-RU':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} $` : '—'
    const count = n => Number(n || 0).toLocaleString(ru?'ru-RU':'en-US')
    function SpendPill({sessionId}) {
      const [spend,setSpend] = React.useState(null)
      const [expanded,setExpanded] = React.useState(false)
      const [open,setOpen] = React.useState(false)
      const anchorRef = React.useRef(null)
      const popRef = React.useRef(null)
      const closeTimer = React.useRef(null)
      React.useEffect(() => {setSpend(null);setExpanded(false);setOpen(false)},[sessionId])
      React.useEffect(() => {
        if (!sessionId) {setSpend(null);return}
        let active = true, timer
        const poll = async () => {
          try {const response=await fetch(`${base}spend?session=${encodeURIComponent(sessionId)}`);if(response.ok){const data=await response.json();if(active)setSpend(data)}} catch {}
          if(active)timer=setTimeout(poll,document.hidden?15000:4000)
        }
        poll();return () => {active=false;clearTimeout(timer)}
      },[sessionId])
      const show = () => { clearTimeout(closeTimer.current); setOpen(true) }
      const hideSoon = () => { clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setOpen(false), 120) }
      // Centered above the pill like the reference; clamped inside the nearest
      // clipping column so an open side panel can never cut it off.
      React.useLayoutEffect(() => {
        if (!open || !anchorRef.current || !popRef.current) return
        const place = () => {
          const anchor = anchorRef.current
          const el = popRef.current
          el.style.marginLeft = '0px'
          el.style.bottom = ''
          el.style.top = ''
          let bounds = { left: 0, right: window.innerWidth, top: 0 }
          for (let p = anchor.parentElement; p; p = p.parentElement) {
            const ox = getComputedStyle(p).overflowX
            if (ox === 'hidden' || ox === 'clip' || ox === 'auto' || ox === 'scroll') {
              const r = p.getBoundingClientRect()
              bounds = { left: r.left, right: r.right, top: r.top }
              break
            }
          }
          const width = Math.max(220, Math.min(340, bounds.right - bounds.left - 16, window.innerWidth - 24))
          el.style.width = width + 'px'
          let rect = el.getBoundingClientRect()
          let shift = 0
          if (rect.right > bounds.right - 8) shift = bounds.right - 8 - rect.right
          if (rect.left + shift < bounds.left + 8) shift = bounds.left + 8 - rect.left
          el.style.marginLeft = shift + 'px'
          rect = el.getBoundingClientRect()
          if (rect.top < bounds.top + 8) { el.style.bottom = 'auto'; el.style.top = 'calc(100% + 8px)' }
        }
        place()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
      }, [open, spend, expanded])
      React.useEffect(() => () => clearTimeout(closeTimer.current), [])
      if (!spend || !(spend.pricedEvents+spend.unpricedEvents)) return null
      const rows = Object.entries(spend.models || {}).sort((a,b)=>b[1].estimatedUsd-a[1].estimatedUsd)
      const visible = expanded ? rows : rows.slice(0,4)
      const unpricedTitle = t(`${spend.unpricedEvents} calls without a price estimate`,`${spend.unpricedEvents} вызовов без оценки`)
      return h('span',{ref:anchorRef,className:'ae-spend-anchor',tabIndex:0,'aria-describedby':'ae-spend-pop',
        onMouseEnter:show,onMouseLeave:hideSoon,onFocus:show,onBlur:hideSoon,
        onKeyDown:event=>{if(event.key==='Escape')setOpen(false)}},
        h('span',{className:'ae-spend-pill'},h(Mark,{size:12}),
          h('span',{className:'ae-spend-amount'},'≈ ',moneyShort(spend.estimatedUsd)),
          spend.unpricedEvents?h('span',{className:'ae-spend-unpriced',title:unpricedTitle},`· ${count(spend.unpricedEvents)}*`):null),
        h('span',{ref:popRef,className:'ae-spend-pop',id:'ae-spend-pop',role:'group','aria-label':t('Session spend estimate','Оценка расходов сессии')},
          h('span',{className:'ae-spend-line ae-spend-head'},h('span',null,t('Session estimate','Оценка сессии')),h('strong',null,'≈ ',money(spend.estimatedUsd))),
          h('span',{className:'ae-spend-line'},h('span',null,t('Last call','Последний вызов')),h('strong',null,money(spend.lastUsd))),
          h('span',{className:'ae-spend-line'},h('span',null,t('Priced / unpriced calls','Вызовов с оценкой / без')),h('strong',null,`${count(spend.pricedEvents)} / ${count(spend.unpricedEvents)}`)),
          h('span',{className:'ae-spend-line'},h('span',null,t('Input / output tokens','Вход / выход, токенов')),h('strong',null,`${count(spend.inputTokens)} / ${count(spend.outputTokens)}`)),
          h('span',{className:'ae-spend-line'},h('span',null,t('Cache read / write tokens','Кэш: чтение / запись')),h('strong',null,`${count(spend.cacheReadTokens)} / ${count(spend.cacheWriteTokens)}`)),
          rows.length?h('span',{className:`ae-spend-models${expanded&&rows.length>4?' ae-spend-scroll':''}`},
            visible.map(([id,row])=>h('span',{className:'ae-spend-line',key:id},h('span',{className:'ae-spend-name',title:id},id),h('strong',null,`${count(row.calls)}× ≈ ${money(row.estimatedUsd)}${row.unpricedEvents?' *':''}`))),
            rows.length>4?h('button',{className:'ae-spend-toggle',type:'button','aria-expanded':expanded,onClick:()=>setExpanded(value=>!value)},expanded?t('Collapse models','Свернуть модели'):t(`All models (${rows.length})`,`Все модели (${rows.length})`),h(Arrow,{direction:expanded?'up':'down'})):null):null,
          h('span',{className:'ae-spend-note'},t('Catalog-price estimate, not actual billing. Cache writes use the input rate; * marks calls with unpriced parts. Exact amount in Aestria.','Оценка по ценам каталога, не фактическое списание. Запись кэша считается по цене входа; * — вызовы без оценки. Точная сумма — в Aestria.'))))
    }
    return { name: 'aestria-ui', inject: ['slots'], apply(ctx) {
      ctx.effect(() => { const tag = document.createElement('style'); tag.textContent = spendCss; document.head.appendChild(tag); return () => tag.remove() })
      const slots = ctx.slots
      slots.inject('settings.section', () => slots.register({ name: 'settings.section', id: 'aestria', order: 6, label: 'Aestria' }, Section))
      slots.inject('settings.section.icon', () => slots.register({ name: 'settings.section.icon', id: 'aestria' }, Mark))
       slots.inject('settings.models.footer', () => slots.register({ name: 'settings.models.footer', id: 'aestria-models', order: 12 }, ModelsCard))
       slots.inject('conversation.composer.dock', () => slots.register({ name: 'conversation.composer.dock', id: 'aestria-spend', order: 2 }, SpendPill))
       slots.inject('conversation.input.model.label', () => slots.register({ name: 'conversation.input.model.label', id: 'aestria-model-icons' }, ModelPickerLabel))
    } }
  }
})
