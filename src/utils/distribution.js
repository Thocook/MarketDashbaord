// Build a price density from an array of numeric prices
// Returns [{ x: price, y: density }]
export function buildDensity(prices, opts = {}) {
  const clean = prices.filter((v) => typeof v === 'number' && isFinite(v))
  if (clean.length === 0) return []

  // Optional outlier trimming to reduce long-tail compression
  const pLow = opts.trimLow ?? 0.01 // 1st percentile
  const pHigh = opts.trimHigh ?? 0.99 // 99th percentile
  const sorted = [...clean].sort((a, b) => a - b)
  const q = (p) => {
    const idx = (sorted.length - 1) * p
    const i0 = Math.floor(idx)
    const i1 = Math.min(sorted.length - 1, i0 + 1)
    const t = idx - i0
    return sorted[i0] * (1 - t) + sorted[i1] * t
  }

  let min = opts.min ?? (pLow > 0 && pLow < 0.5 ? q(pLow) : sorted[0])
  let max = opts.max ?? (pHigh < 1 && pHigh > 0.5 ? q(pHigh) : sorted[sorted.length - 1])
  if (min === max) return [{ x: min, y: 1 }]

  // Bin count using Sturges' rule for stability
  const bins = Math.min(80, Math.max(20, Math.ceil(Math.log2(clean.length) + 1)))
  const width = (max - min) / bins
  const counts = new Array(bins).fill(0)
  for (const p of clean) {
    if (p < min || p > max) continue // trim outliers
    let idx = Math.floor((p - min) * (1 / width))
    if (idx < 0) idx = 0
    if (idx >= bins) idx = bins - 1
    counts[idx]++
  }
  const n = counts.reduce((a, c) => a + c, 0) || 1
  let data = counts.map((c, i) => {
    const x = min + (i + 0.5) * width
    const density = c / (n * width) // normalized histogram density
    return { x: Number(x.toFixed(2)), y: density, c }
  })

  // Simple smoothing: centered moving average window
  const smooth = Math.max(1, Math.floor(opts.smooth ?? 5))
  if (smooth > 1) {
    const half = Math.floor(smooth / 2)
    const smoothed = data.map((d, i) => {
      let sum = 0
      let sumC = 0
      let cnt = 0
      for (let j = i - half; j <= i + half; j++) {
        if (j >= 0 && j < data.length) {
          sum += data[j].y
          sumC += data[j].c
          cnt++
        }
      }
      return { x: d.x, y: sum / (cnt || 1), c: Math.round(sumC / (cnt || 1)) }
    })
    data = smoothed
  }

  // Round y lightly for nicer ticks
  data = data.map(d => ({ x: d.x, y: Number(d.y.toFixed(6)), c: d.c }))
  return data
}

export function flattenPricesFromShelfStats(payload) {
  // payload is expected to be an array of day objects with `prices` arrays
  if (!Array.isArray(payload)) return []
  const out = []
  for (const day of payload) {
    if (Array.isArray(day?.prices)) {
      for (const v of day.prices) out.push(v)
    }
  }
  return out
}

// Build weighted price observations from ranks with top10 emphasis
export function weightedPriceObservationsFromRanks(payload) {
  if (!Array.isArray(payload)) return []
  const obs = []
  for (const day of payload) {
    const ranks = Array.isArray(day?.ranks) ? day.ranks : (day?.ranks ? [day.ranks] : [])
    for (const r of ranks) {
      const price = pickNumber(r?.price, r?.prices, r?.price_avg, day?.price_avg)
      const pos = r?.position ?? r?.rank
      if (typeof price === 'number' && isFinite(price) && price > 0) {
        obs.push({ price, pos: typeof pos === 'number' ? pos : Infinity })
      }
    }
  }
  if (obs.length === 0) return []
  const top = obs.filter(o => o.pos <= 10)
  const rest = obs.filter(o => o.pos > 10)
  const wTop = top.length ? 0.8 / top.length : 0
  const wRest = rest.length ? 0.2 / rest.length : 0
  return obs.map(o => ({ value: o.price, weight: o.pos <= 10 ? wTop : wRest, pos: o.pos }))
}

export function buildWeightedDensity(observations, opts = {}) {
  const clean = observations.filter(o => typeof o?.value === 'number' && isFinite(o.value) && typeof o?.weight === 'number' && isFinite(o.weight))
  if (clean.length === 0) return []

  const values = clean.map(o => o.value)
  const pHigh = opts.trimHigh ?? 0.99
  // keep low tail visible (no low trim)
  const sorted = [...values].sort((a,b)=>a-b)
  const q = (p) => {
    const idx = (sorted.length - 1) * p
    const i0 = Math.floor(idx)
    const i1 = Math.min(sorted.length - 1, i0 + 1)
    const t = idx - i0
    return sorted[i0] * (1 - t) + sorted[i1] * t
  }
  const min = opts.min ?? sorted[0]
  const max = opts.max ?? (pHigh < 1 ? q(pHigh) : sorted[sorted.length - 1])
  if (min === max) return [{ x: min, y: 1, c: 1 }]

  // Fixed number of bars for readability
  const bins = 15
  const width = (max - min) / bins
  const counts = new Array(bins).fill(0)
  const countsRaw = new Array(bins).fill(0)
  const sumPosW = new Array(bins).fill(0)
  for (const { value, weight, pos } of clean) {
    if (value < min || value > max) continue
    let idx = Math.floor((value - min) * (1 / width))
    if (idx < 0) idx = 0
    if (idx >= bins) idx = bins - 1
    counts[idx] += weight
    countsRaw[idx] += 1
    if (typeof pos === 'number' && isFinite(pos)) sumPosW[idx] += weight * pos
  }
  const n = counts.reduce((a,c)=>a+c, 0) || 1
  let data = counts.map((c, i) => {
    const x = min + (i + 0.5) * width
    const density = c / (n * width)
    const avgRank = c > 0 ? (sumPosW[i] / c) : null
    return { x: Number(x.toFixed(2)), y: density, c: c, cRaw: countsRaw[i], r: avgRank }
  })

  // fixed light smoothing for aesthetics
  const smooth = 5
  const half = Math.floor(smooth/2)
  const smoothed = data.map((d,i)=>{
    let sum=0, cnt=0, sumC=0, sumCR=0, sumR=0, cntR=0
    for (let j=i-half;j<=i+half;j++){
      if (j>=0 && j<data.length){
        sum+=data[j].y; sumC+=data[j].c; sumCR+=data[j].cRaw; cnt++
        if (typeof data[j].r === 'number' && isFinite(data[j].r)) { sumR += data[j].r; cntR++ }
      }
    }
    const r = cntR ? (sumR / cntR) : null
    return { x: d.x, y: sum/(cnt||1), c: Math.round(sumC/(cnt||1)), cRaw: Math.round(sumCR/(cnt||1)), r }
  })
  return smoothed.map(d=>({ x: d.x, y: Number(d.y.toFixed(6)), c: d.c, cRaw: d.cRaw, r: d.r }))
}

function pickNumber(...vals){
  for(const v of vals){ if(typeof v==='number' && isFinite(v)) return v }
  return undefined
}

export function flattenPriceRows(payload) {
  // Returns rows suitable for a table: { date, price, asin?, keyword? }
  const rows = []
  if (!Array.isArray(payload)) return rows
  for (const day of payload) {
    const date = day?.date || ''
    if (Array.isArray(day?.prices)) {
      for (const price of day.prices) {
        if (typeof price === 'number' && isFinite(price)) {
          rows.push({ date, price })
        }
      }
    }
    // Best-effort: if a single `ranks` object exists with asin/keyword, attach one row
    const ranks = day?.ranks
    if (ranks && typeof ranks === 'object') {
      const asin = ranks.asin
      const keyword = ranks.keyword || ranks.search_term || ranks.term || undefined
      if (typeof ranks.price === 'number') {
        rows.push({ date, price: ranks.price, asin, keyword })
      }
    }
  }
  return rows
}
