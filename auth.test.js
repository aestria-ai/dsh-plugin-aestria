import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from './index.js'

process.env.AESTRIA_PAIR_DISABLE = '1'

function setup(shared = { value: null, records: {} }, credentialOverrides = {}) {
  const routes = new Map()
  const ctx = {
    effect: fn => fn(),
    connection: { fetch: { register: ({ path, fetch }) => { routes.set(path, fetch); return () => routes.delete(path) } } },
    settings: { describe: () => [{ ns: 'aestria-model-provider', value: { apiKeyEnv: 'AESTRIA_API_KEY' } }] },
    credentials: {
      resolve: async () => shared.value ? { value: shared.value, source: 'store' } : undefined,
      describe: async () => ({ configured: !!shared.value, masked: shared.value ? 'sk-••••' : null }),
      set: async (_, value) => { shared.value = value },
      unset: async () => { shared.value = null },
      readRecord: async key => shared.records[key],
      modifyRecord: async (key, mutate) => { shared.records[key] = await mutate(shared.records[key]) },
      deleteRecord: async key => { delete shared.records[key] },
      ...credentialOverrides,
    },
  }
  apply(ctx)
  const call = async (path, body) => {
    const response = await routes.get(`/api/aestria/auth/${path}`)(new Request('http://localhost/', { method: 'POST', body: JSON.stringify(body || {}) }))
    return { status: response.status, body: await response.json() }
  }
  const account = async () => {
    const response = await routes.get('/api/aestria/account')()
    return { status: response.status, body: await response.json() }
  }
  const get = async (path, query = '') => {
    const response = await routes.get(`/api/aestria/${path}`)(new Request(`http://localhost/${query}`))
    return { status: response.status, text: await response.text() }
  }
  return { call, account, get, shared }
}

test('plugin exchanges only matching state and signout is local-only', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    if (url.endsWith('/balance')) return Response.json({ balanceCents: 100, currency: 'USD' })
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: null, records: {} }
    const { call, account } = setup(shared)
    assert.equal((await account()).body.ownedSiteSignIn, false)
    const started = await call('start')
    assert.equal(started.status, 200)
    const wrong = await call('finish', { state: 'x'.repeat(43), code: 'z'.repeat(43) })
    assert.equal(wrong.status, 400)
    const connected = await call('finish', { state: started.body.state, code: 'z'.repeat(43) })
    assert.equal(connected.status, 200)
    assert.equal(shared.records['aestria-dsh-site-signin'].kind, 'grant')
    assert.equal((await account()).body.ownedSiteSignIn, true)
    const restarted = setup(shared)
    shared.value = 'sk-aestria-' + 'b'.repeat(43)
    assert.equal((await restarted.account()).body.ownedSiteSignIn, false)
    // Local logout also works for a manual key; mismatched ownership is kept.
    assert.equal((await restarted.call('signout')).status, 200)
    assert.equal(shared.value, null)
    assert.equal(shared.records['aestria-dsh-site-signin'].kind, 'grant')
    shared.value = 'sk-aestria-' + 'a'.repeat(43)
    assert.equal((await restarted.call('signout')).status, 200)
    assert.equal(shared.value, null)
    assert.equal(shared.records['aestria-dsh-site-signin'], undefined)
    assert.equal(revocations, 0)
    assert.equal((await account()).body.ownedSiteSignIn, false)
  } finally { globalThis.fetch = originalFetch }
})

test('parallel finish is serialized; site consent replaces the local key without revoking', async () => {
  const originalFetch = globalThis.fetch
  let exchanges = 0
  let revocations = 0
  let release
  const held = new Promise(resolve => { release = resolve })
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) { exchanges++; await held; return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) }) }
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: 'sk-manual-' + 'c'.repeat(40), records: {} }
    const { call } = setup(shared)
    const first = await call('start')
    const second = await call('start')
    const a = call('finish', { state: first.body.state, code: 'z'.repeat(43) })
    const b = call('finish', { state: second.body.state, code: 'y'.repeat(43) })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(exchanges, 1)
    release()
    assert.equal((await a).status, 200)
    assert.equal((await b).status, 200)
    assert.equal(exchanges, 2)
    assert.ok(shared.value)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('site-owned signout is local-only and clears matching ownership', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const { call, shared } = setup()
    const start = await call('start')
    assert.equal((await call('finish', { state: start.body.state, code: 'z'.repeat(43) })).status, 200)
    const result = await call('signout')
    assert.equal(result.status, 200)
    assert.equal(result.body.revoked, false)
    assert.equal(shared.value, null)
    assert.equal(shared.records['aestria-dsh-site-signin'], undefined)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('credential set failure returns 503 without revoking the issued key', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: null, records: {} }
    let failSet = true
    const { call } = setup(shared, { set: async (_, value) => { if (failSet) throw Error('storage failed'); shared.value = value } })
    const start = await call('start')
    const failed = await call('finish', { state: start.body.state, code: 'z'.repeat(43) })
    assert.equal(failed.status, 503)
    assert.equal(shared.value, null)
    assert.equal(shared.records['aestria-dsh-revoke-pending'], undefined)
    assert.equal(revocations, 0)
    failSet = false
    const retry = await call('start')
    assert.equal((await call('finish', { state: retry.body.state, code: 'z'.repeat(43) })).status, 200)
    assert.ok(shared.value)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('ownership write failure rolls back only the stored credential, no revoke', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: null, records: {} }
    const { call } = setup(shared, { modifyRecord: async (key, mutate) => {
      if (key === 'aestria-dsh-site-signin') throw Error('ownership storage failed')
      shared.records[key] = await mutate(shared.records[key])
    } })
    const start = await call('start')
    const failed = await call('finish', { state: start.body.state, code: 'z'.repeat(43) })
    assert.equal(failed.status, 503)
    assert.equal(shared.value, null)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('ownership failure never removes a replacement credential', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: null, records: {} }
    const replacement = 'sk-aestria-' + 'b'.repeat(43)
    const { call } = setup(shared, { modifyRecord: async key => {
      if (key === 'aestria-dsh-site-signin') { shared.value = replacement; throw Error('ownership storage failed') }
      throw Error('Unexpected record')
    } })
    const start = await call('start')
    assert.equal((await call('finish', { state: start.body.state, code: 'z'.repeat(43) })).status, 503)
    assert.equal(shared.value, replacement)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('stale recovery record neither blocks sign-in nor revokes any key', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: null, records: { 'aestria-dsh-revoke-pending': { kind: 'grant', payload: { key: 'sk-aestria-' + 'p'.repeat(43) } } } }
    const { call } = setup(shared)
    const start = await call('start')
    assert.equal((await call('finish', { state: start.body.state, code: 'z'.repeat(43) })).status, 200)
    assert.equal(revocations, 0)
    assert.equal(shared.records['aestria-dsh-revoke-pending'], undefined)
    assert.equal(shared.value, 'sk-aestria-' + 'a'.repeat(43))
  } finally { globalThis.fetch = originalFetch }
})

test('local signout removes a manual key without server revocation', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    if (url.endsWith('/balance')) return Response.json({ balanceCents: 100, currency: 'USD' })
    throw Error('Unexpected URL')
  }
  try {
    const shared = { value: 'sk-manual-' + 'c'.repeat(40), records: {} }
    const { call, account } = setup(shared)
    assert.equal((await account()).body.configured, true)
    const result = await call('signout')
    assert.equal(result.status, 200)
    assert.equal(result.body.connected, false)
    assert.equal(result.body.revoked, false)
    assert.equal(shared.value, null)
    assert.equal(revocations, 0)
    assert.equal((await account()).body.configured, false)
  } finally { globalThis.fetch = originalFetch }
})

test('local signout refuses when no credential is configured', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => { throw Error('Unexpected URL') }
  try {
    const { call } = setup()
    assert.equal((await call('signout')).status, 409)
  } finally { globalThis.fetch = originalFetch }
})

test('signout refuses to unset a credential replaced between checks', async () => {
  const routes = new Map()
  let resolves = 0
  const ctx = {
    effect: fn => fn(),
    connection: { fetch: { register: ({ path, fetch }) => { routes.set(path, fetch); return () => {} } } },
    settings: { describe: () => [{ ns: 'aestria-model-provider', value: { apiKeyEnv: 'AESTRIA_API_KEY' } }] },
    credentials: {
      resolve: async () => { resolves++; return { value: resolves === 1 ? 'sk-aestria-' + 'a'.repeat(43) : 'sk-aestria-' + 'b'.repeat(43) } },
      readRecord: async () => undefined,
      unset: async () => { throw Error('must not unset a replacement') },
    },
  }
  apply(ctx)
  const response = await routes.get('/api/aestria/auth/signout')(new Request('http://localhost/', { method: 'POST' }))
  assert.equal(response.status, 409)
  assert.equal(resolves, 2)
})

test('page-initiated bundle connects without a pending start and stores no ownership', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const { call, account, shared } = setup()
    assert.equal((await call('finish', { code: 'z'.repeat(43), verifier: 'short' })).status, 400)
    assert.equal((await call('finish', { code: 'z'.repeat(43), verifier: 'v'.repeat(43) })).status, 200)
    assert.equal(shared.value, 'sk-aestria-' + 'a'.repeat(43))
    assert.equal(shared.records['aestria-dsh-site-signin'], undefined)
    assert.equal((await account()).body.ownedSiteSignIn, false)
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})

test('loopback pair start and callback connect without any copied code', async () => {
  const originalFetch = globalThis.fetch
  let revocations = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/exchange')) return Response.json({ key: 'sk-aestria-' + 'a'.repeat(43) })
    if (url.endsWith('/revoke')) { revocations++; return new Response(null, { status: 204 }) }
    throw Error('Unexpected URL')
  }
  try {
    const { get, shared } = setup()
    const start = await get('pair/start')
    assert.equal(start.status, 200)
    const pair = JSON.parse(start.text)
    assert.match(pair.state, /^[A-Za-z0-9_-]{43}$/)
    assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/)
    assert.match(pair.redirect_uri, /^http:\/\/127\.0\.0\.1:\d+\/aestria-pair\/callback$/)
    const done = await get('pair/callback', `?state=${pair.state}&code=${'z'.repeat(43)}`)
    assert.equal(done.status, 200)
    assert.ok(done.text.includes('Готово'))
    assert.equal(shared.value, 'sk-aestria-' + 'a'.repeat(43))
    assert.equal(shared.records['aestria-dsh-site-signin'].kind, 'grant')
    const replay = await get('pair/callback', `?state=${pair.state}&code=${'z'.repeat(43)}`)
    assert.ok(replay.text.includes('устарела'))
    assert.equal(revocations, 0)
  } finally { globalThis.fetch = originalFetch }
})
