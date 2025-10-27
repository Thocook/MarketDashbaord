// Compute brand-level extras from item-level fields in the filtered payload
// Returns map: { [brand]: { avgRating, avgReviews, orgPositionAvg, orgShareOfShelf, shareOfShelf } }
export function computeBrandExtras(payload) {
  const acc = new Map()
  if (!Array.isArray(payload)) return {}
  for (const item of payload) {
    const brand = item?.brand || item?.brand_name
    if (!brand) continue
    const rating = num(item?.rating_avg)
    const reviews = num(item?.ratings_total_avg)
    const orgPos = num(item?.org_position_avg)
    const orgShare = num(item?.org_share_of_shelf)
    const share = num(item?.share_of_shelf)
    // Only keep item if it still has ranks after filtering
    const ranks = Array.isArray(item?.ranks) ? item.ranks : (item?.ranks ? [item.ranks] : [])
    if (ranks.length === 0) continue

    let e = acc.get(brand)
    if (!e) { e = { rSum:0, rCnt:0, revSum:0, revCnt:0, oPosSum:0, oPosCnt:0, oShareSum:0, oShareCnt:0, shareSum:0, shareCnt:0 }; acc.set(brand, e) }
    if (rating != null) { e.rSum += rating; e.rCnt++ }
    if (reviews != null) { e.revSum += reviews; e.revCnt++ }
    if (orgPos != null) { e.oPosSum += orgPos; e.oPosCnt++ }
    if (orgShare != null) { e.oShareSum += orgShare; e.oShareCnt++ }
    if (share != null) { e.shareSum += share; e.shareCnt++ }
  }
  const out = {}
  for (const [brand, e] of acc.entries()) {
    out[brand] = {
      avgRating: avg(e.rSum, e.rCnt),
      avgReviews: avg(e.revSum, e.revCnt),
      orgPositionAvg: avg(e.oPosSum, e.oPosCnt),
      orgShareOfShelf: avg(e.oShareSum, e.oShareCnt),
      shareOfShelf: avg(e.shareSum, e.shareCnt),
    }
  }
  return out
}

function avg(sum, cnt) { return cnt ? sum / cnt : undefined }
function num(v) { return (typeof v === 'number' && isFinite(v)) ? v : null }

