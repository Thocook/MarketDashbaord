export function avgPriceByRank(payload, maxRank = 5) {
  const max = Math.max(1, Math.min(10, Number(maxRank) || 5))
  const sums = Array.from({ length: max }, () => ({ sum: 0, cnt: 0 }))
  if (!Array.isArray(payload)) return buildOutput(sums)
  for (const day of payload) {
    const ranks = Array.isArray(day?.ranks) ? day.ranks : (day?.ranks ? [day.ranks] : [])
    for (const r of ranks) {
      let pos = r?.position
      if (!(typeof pos === 'number' && isFinite(pos))) pos = r?.rank
      pos = Number(pos)
      if (!pos || pos < 1 || pos > max) continue
      const price = pickNumber(r?.price, r?.prices, r?.price_avg, day?.price_avg)
      if (typeof price === 'number' && isFinite(price) && price > 0) {
        const i = Math.min(max - 1, Math.max(0, Math.floor(pos - 1)))
        if (!sums[i]) sums[i] = { sum: 0, cnt: 0 }
        sums[i].sum += price
        sums[i].cnt += 1
      }
    }
  }
  return buildOutput(sums)
}

function buildOutput(sums) {
  return sums.map((e, i) => {
    const entry = e && typeof e === 'object' ? e : { sum: 0, cnt: 0 }
    const cnt = Number(entry.cnt) || 0
    const sum = Number(entry.sum) || 0
    return {
      rank: i + 1,
      avg: cnt ? sum / cnt : null,
      count: cnt,
    }
  })
}

function pickNumber(...vals) {
  for (const v of vals) if (typeof v === 'number' && isFinite(v)) return v
  return undefined
}
