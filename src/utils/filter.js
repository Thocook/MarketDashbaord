export function filterPayloadBySponsored(payload, mode = 'all') {
  return filterPayload(payload, { sponsoredMode: mode })
}

export function filterPayload(payload, { sponsoredMode = 'all', searchIds = null, ranks = null } = {}) {
  if (!Array.isArray(payload)) return []
  const ids = normalizeSearchIds(searchIds)
  const wantSponsored = sponsoredMode === 'sponsored' ? true : sponsoredMode === 'organic' ? false : null
  const rankSet = ranks && typeof ranks.size === 'number' && ranks.size > 0 ? new Set([...ranks]) : null
  const out = []
  for (const item of payload) {
    const ranks = Array.isArray(item?.ranks) ? item.ranks : (item?.ranks ? [item.ranks] : [])
    const filteredRanks = ranks.filter(r => {
      if (!r || typeof r !== 'object') return false
      if (wantSponsored !== null && r.sponsored !== wantSponsored) return false
      if (ids && ids.size > 0) {
        const sid = r.search_id != null ? String(r.search_id) : ''
        if (!ids.has(sid)) return false
      }
      if (rankSet) {
        const pos = typeof r.position === 'number' ? r.position : (typeof r.rank === 'number' ? r.rank : null)
        if (pos == null || !rankSet.has(pos)) return false
      }
      return true
    })
    if (filteredRanks.length === 0) continue
    out.push({ ...item, ranks: filteredRanks })
  }
  return out
}

// Keep only items/ranks that are pinned: all ranks for pinned brands, and/or
// ranks whose asin is explicitly pinned. Returns a new payload array.
export function filterPayloadByPinned(payload, pinnedBrands, pinnedAsins) {
  if (!Array.isArray(payload)) return []
  const bset = pinnedBrands && typeof pinnedBrands.size === 'number' ? pinnedBrands : new Set()
  const aset = pinnedAsins && typeof pinnedAsins.size === 'number' ? pinnedAsins : new Set()
  if (bset.size === 0 && aset.size === 0) return []
  const out = []
  for (const item of payload) {
    const brand = item?.brand || item?.brand_name
    const ranks = Array.isArray(item?.ranks) ? item.ranks : (item?.ranks ? [item.ranks] : [])
    if (bset.has(brand)) {
      if (ranks.length) out.push({ ...item, ranks })
      continue
    }
    const filteredRanks = ranks.filter(r => r && typeof r === 'object' && aset.has(r.asin))
    if (filteredRanks.length) out.push({ ...item, ranks: filteredRanks })
  }
  return out
}

function normalizeSearchIds(input) {
  if (input == null || input === '') return null
  if (Array.isArray(input)) {
    const set = new Set()
    for (const v of input) if (v != null && v !== '') set.add(String(v).trim())
    return set
  }
  const parts = String(input).split(/[ ,]+/).map(s => s.trim()).filter(Boolean)
  return new Set(parts)
}
