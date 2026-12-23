// Estimates only: catalog list prices are not a billing ledger. Cache reads
// use the catalog cache rate when present; cache writes approximate at the
// input rate. A call stays unpriced when a required rate is missing.
const validCount = value => Number.isSafeInteger(value) && value >= 0
const validRate = value => Number.isFinite(value) && value >= 0

export function estimateSessionSpend(events, models) {
  const rates = new Map(models.map(model => [model.id, model]))
  const result = {
    estimatedUsd: 0, currency: 'USD', inputTokens: 0, outputTokens: 0,
    cacheReadTokens: 0, cacheWriteTokens: 0, pricedEvents: 0,
    unpricedEvents: 0, missingUsageEvents: 0, cachePricing: 'none',
    approximate: true, lastUsd: null, lastModel: null, models: {},
  }
  let cacheSeen = false
  let cacheUnpriced = false
  for (const event of events) {
    if (event?.type !== 'assistant/message') continue
    const { message, usage } = event.data || {}
    if (message?.source?.kind !== 'model' || message.source.provider !== 'aestria') continue
    const id = message.source.model
    if (typeof id !== 'string' || !id) continue
    const model = rates.get(id)
    result.lastModel = id
    if (!Object.hasOwn(result.models, id)) result.models[id] = { calls: 0, estimatedUsd: 0, unpricedEvents: 0 }
    const bucket = result.models[id]
    bucket.calls++
    result.lastUsd = null
    if (!usage || !validCount(usage.inputTokens) || !validCount(usage.outputTokens)) {
      result.missingUsageEvents++
      result.unpricedEvents++
      bucket.unpricedEvents++
      continue
    }
    const cacheRead = usage.cacheReadTokens ?? 0
    const cacheWrite = usage.cacheWriteTokens ?? 0
    if (!validCount(cacheRead) || !validCount(cacheWrite)) {
      result.unpricedEvents++
      bucket.unpricedEvents++
      continue
    }
    result.inputTokens += usage.inputTokens
    result.outputTokens += usage.outputTokens
    result.cacheReadTokens += cacheRead
    result.cacheWriteTokens += cacheWrite
    if (cacheRead || cacheWrite) cacheSeen = true
    let usd = null
    if (model?.priceUnit === 'usd_per_1m'
      && validRate(model.inputUsdPerM) && validRate(model.outputUsdPerM)) {
      // Usage records report cache tokens separately from inputTokens. Reads
      // need the catalog cache rate; writes approximate at the input rate.
      if (!cacheRead || validRate(model.cacheUsdPerM)) {
        usd = (usage.inputTokens * model.inputUsdPerM + usage.outputTokens * model.outputUsdPerM
          + cacheRead * (model.cacheUsdPerM ?? 0) + cacheWrite * model.inputUsdPerM) / 1_000_000
      }
    } else if (validRate(model?.priceUsdPerCall)) {
      // A flat per-call price covers the whole call, including image output.
      usd = model.priceUsdPerCall
    }
    if (usd === null || !Number.isFinite(usd)) {
      result.unpricedEvents++
      bucket.unpricedEvents++
      if (cacheRead || cacheWrite) cacheUnpriced = true
      continue
    }
    result.estimatedUsd += usd
    result.pricedEvents++
    bucket.estimatedUsd += usd
    result.lastUsd = usd
  }
  result.cachePricing = cacheSeen ? (cacheUnpriced ? 'unknown' : 'estimated') : 'none'
  return result
}
