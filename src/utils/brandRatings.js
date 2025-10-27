// Compute brand-level rating_avg from the raw payload
// Uses item-level `rating_avg` per brand across the time window.
export function computeBrandRatings(payload) {
  const acc = new Map()
  if (!Array.isArray(payload)) return {}
  for (const item of payload) {
    const brand = item?.brand || item?.brand_name
    const rating = item?.rating_avg
    if (!brand) continue
    // Only include if the filtered payload still has ranks for this item
    const ranks = Array.isArray(item?.ranks) ? item.ranks : (item?.ranks ? [item.ranks] : [])
    if (ranks.length === 0) continue
    if (typeof rating === 'number' && isFinite(rating)) {
      let e = acc.get(brand)
      if (!e) { e = { sum: 0, cnt: 0 }; acc.set(brand, e) }
      e.sum += rating
      e.cnt += 1
    }
  }
  const out = {}
  for (const [brand, {sum, cnt}] of acc.entries()) {
    out[brand] = cnt ? sum / cnt : undefined
  }
  return out
}
