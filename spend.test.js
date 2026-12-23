import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateSessionSpend } from './spend.js'
import { modelsFromCatalog, spendRatesFromCatalog } from './index.js'

const event = (model, usage, provider = 'aestria') => ({
  type: 'assistant/message', data: { message: { source: { kind: 'model', provider, model } }, usage },
})
const prices = [{ id: 'a', priceUnit: 'usd_per_1m', inputUsdPerM: 2, outputUsdPerM: 8 }]

test('counts only Aestria model messages and estimates token prices', () => {
  const spend = estimateSessionSpend([
    event('a', { inputTokens: 1_000_000, outputTokens: 500_000 }),
    event('a', { inputTokens: 9, outputTokens: 9 }, 'other'),
  ], prices)
  assert.equal(spend.estimatedUsd, 6)
  assert.equal(spend.lastUsd, 6)
  assert.deepEqual(spend.models.a, { calls: 1, estimatedUsd: 6, unpricedEvents: 0 })
  assert.equal(spend.pricedEvents, 1)
  assert.equal(spend.cachePricing, 'none')
})

test('reports missing usage and missing rates as unpriced', () => {
  const spend = estimateSessionSpend([
    event('a', undefined),
    event('a', { inputTokens: 100, outputTokens: 20, cacheReadTokens: 10 }),
    event('unknown', { inputTokens: 2, outputTokens: 3 }),
  ], prices)
  assert.equal(spend.estimatedUsd, 0)
  assert.equal(spend.unpricedEvents, 3)
  assert.equal(spend.missingUsageEvents, 1)
  assert.equal(spend.cacheReadTokens, 10)
  assert.equal(spend.lastModel, 'unknown')
  assert.equal(spend.lastUsd, null)
})

test('allows catalog per-call prices only with recorded usage', () => {
  const spend = estimateSessionSpend([event('image', { inputTokens: 0, outputTokens: 0 })],
    [{ id: 'image', priceUsdPerCall: 0.03 }])
  assert.equal(spend.estimatedUsd, 0.03)
})

// Raw public-catalog shape (server/src/routes/models.js): kind, priceUnit,
// inputPriceUsdPerM, outputPriceUsdPerM, cachePriceUsdPerM, priceUsdPerCall.
const rawCatalog = [
  { id: 'qwen4-max', name: 'Qwen4 Max', kind: 'chat', brand: 'qwen', priceUnit: 'usd_per_1m', inputPriceUsdPerM: 2, outputPriceUsdPerM: 8, cachePriceUsdPerM: 0.5, priceUsdPerCall: null, channels: [{ status: 'active' }] },
  { id: 'gpt-image-1', name: 'GPT Image 1', kind: 'image', priceUnit: 'usd_per_call', inputPriceUsdPerM: null, outputPriceUsdPerM: null, cachePriceUsdPerM: null, priceUsdPerCall: 0.03, channels: [{ status: 'active' }] },
  { id: 'sora-video', kind: 'video', priceUnit: 'usd_per_call', priceUsdPerCall: 0.5, channels: [{ status: 'active' }] },
  { id: 'text-embedding-3', kind: 'chat', priceUnit: 'usd_per_1m', inputPriceUsdPerM: 0.1, outputPriceUsdPerM: 0, channels: [{ status: 'active' }] },
  { id: 'retired-chat', kind: 'chat', priceUnit: 'usd_per_1m', inputPriceUsdPerM: 1, outputPriceUsdPerM: 1, channels: [{ status: 'disabled' }] },
]

test('picker stays chat-only while spend rates include image models', () => {
  const picker = modelsFromCatalog(rawCatalog)
  assert.deepEqual(picker.map(m => m.id), ['qwen4-max'])
  assert.equal(picker[0].label, 'Qwen4 Max')
  assert.equal(picker[0].brand, 'qwen')
  const rates = spendRatesFromCatalog(rawCatalog)
  assert.deepEqual(rates.map(m => m.id), ['gpt-image-1', 'qwen4-max', 'retired-chat'])
  assert.equal(rates.find(m => m.id === 'gpt-image-1').priceUsdPerCall, 0.03)
  assert.equal(rates.find(m => m.id === 'qwen4-max').cacheUsdPerM, 0.5)
})

test('image per-call calls are priced through the spend-rate catalog', () => {
  const rates = spendRatesFromCatalog(rawCatalog)
  const spend = estimateSessionSpend([
    event('gpt-image-1', { inputTokens: 0, outputTokens: 0 }),
    event('gpt-image-1', { inputTokens: 12, outputTokens: 0, cacheReadTokens: 4 }),
  ], rates)
  assert.equal(spend.pricedEvents, 2)
  assert.equal(spend.unpricedEvents, 0)
  assert.ok(Math.abs(spend.estimatedUsd - 0.06) < 1e-9)
  assert.equal(spend.models['gpt-image-1'].calls, 2)
  assert.ok(Math.abs(spend.models['gpt-image-1'].estimatedUsd - 0.06) < 1e-9)
  // The chat-only picker projection would leave the same call unpriced.
  const pickerOnly = estimateSessionSpend([event('gpt-image-1', { inputTokens: 0, outputTokens: 0 })], modelsFromCatalog(rawCatalog))
  assert.equal(pickerOnly.unpricedEvents, 1)
  assert.equal(pickerOnly.estimatedUsd, 0)
})

test('cache reads use the catalog cache rate and writes approximate at input rate', () => {
  const rates = [{ id: 'a', priceUnit: 'usd_per_1m', inputUsdPerM: 2, outputUsdPerM: 8, cacheUsdPerM: 0.5 }]
  const spend = estimateSessionSpend([
    event('a', { inputTokens: 1_000_000, outputTokens: 500_000, cacheReadTokens: 2_000_000, cacheWriteTokens: 1_000_000 }),
  ], rates)
  // 2 input + 4 output + 1 cache read (2M * 0.5) + 2 cache write (1M * 2).
  assert.equal(spend.estimatedUsd, 9)
  assert.equal(spend.pricedEvents, 1)
  assert.equal(spend.unpricedEvents, 0)
  assert.equal(spend.cacheReadTokens, 2_000_000)
  assert.equal(spend.cacheWriteTokens, 1_000_000)
  assert.equal(spend.cachePricing, 'estimated')
  assert.equal(spend.lastUsd, 9)
})

test('cache writes alone are priced at the input rate without a cache rate', () => {
  const spend = estimateSessionSpend([event('a', { inputTokens: 0, outputTokens: 0, cacheWriteTokens: 1_000_000 })], prices)
  assert.equal(spend.estimatedUsd, 2)
  assert.equal(spend.pricedEvents, 1)
  assert.equal(spend.cachePricing, 'estimated')
})

test('cache reads stay unpriced when the cache rate is missing', () => {
  const spend = estimateSessionSpend([event('a', { inputTokens: 100, outputTokens: 20, cacheReadTokens: 10 })], prices)
  assert.equal(spend.estimatedUsd, 0)
  assert.equal(spend.unpricedEvents, 1)
  assert.equal(spend.cachePricing, 'unknown')
  assert.equal(spend.cacheReadTokens, 10)
})

test('per-call models still require recorded usage', () => {
  const spend = estimateSessionSpend([event('image', undefined)], [{ id: 'image', priceUsdPerCall: 0.03 }])
  assert.equal(spend.unpricedEvents, 1)
  assert.equal(spend.missingUsageEvents, 1)
})
