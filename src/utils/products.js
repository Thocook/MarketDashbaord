// Parse products from the shelf_stats payload
// Returns an array of { asin, brand, latestPrice, avgPrice, avgRank, latestRating, latestReviews, lastDate }
export function parseProductsFromShelfStats(payload) {
  const map = new Map()
  if (!Array.isArray(payload)) return []

  for (const item of payload) {
    const itemDate = item?.date || ''
    const ranks = Array.isArray(item?.ranks) ? item.ranks : (item?.ranks ? [item.ranks] : [])
    for (const r of ranks) {
      const asin = r?.asin || r?.ASIN || r?.asin_id
      if (!asin) continue

      const brand = r?.brand || item?.brand || item?.brand_name
      const price = pickNumber(r?.price, r?.prices, r?.price_avg, item?.price_avg)
      const rank = pickNumber(r?.position, r?.rank, r?.rank_avg)
      const rating = pickNumber(r?.rating_avg, r?.rating, r?.stars)
      const reviews = pickNumber(r?.ratings_total, r?.ratings_total_avg, r?.review_cnt, r?.reviews, r?.reviews_total)
      const date = r?.date || itemDate
      const searchId = r?.search_id

      let s = map.get(asin)
      if (!s) {
        s = {
          asin,
          brand: brand || undefined,
          latestPrice: undefined,
          latestRating: undefined,
          latestReviews: undefined,
          avgPrice: undefined,
          avgRank: undefined,
          latestRank: undefined,
          searchId: undefined,
          _sumPrice: 0,
          _cntPrice: 0,
          _sumRank: 0,
          _cntRank: 0,
          lastDate: '',
          _obs: [],
        }
        map.set(asin, s)
      }

      if (isFiniteNumber(price)) {
        s._sumPrice += price
        s._cntPrice += 1
        // update latest price by date
        if (!s.lastDate || String(date) > s.lastDate) {
          s.latestPrice = price
        }
      }
      if (isFiniteNumber(rank)) {
        s._sumRank += rank
        s._cntRank += 1
        // Track latest rank separately
        if (!s.lastDate || String(date) > s.lastDate) {
          s.latestRank = rank
        }
        // Save observation for scoring
        s._obs.push({ date: String(date), rank })
      }
      if (!s.lastDate || String(date) > s.lastDate) {
        s.lastDate = String(date)
        if (isFiniteNumber(rating)) s.latestRating = rating
        if (isFiniteNumber(reviews)) s.latestReviews = Math.round(reviews)
        if (brand) s.brand = brand
        if (searchId) s.searchId = searchId
      }
    }
  }

  const out = []
  for (const s of map.values()) {
    s.avgPrice = s._cntPrice ? s._sumPrice / s._cntPrice : undefined
    s.avgRank = s._cntRank ? s._sumRank / s._cntRank : undefined
    s.rankObs = s._cntRank || 0
    // Count unique days present for consistency
    const dset = new Set((s._obs || []).map(o => o.date))
    s.obsDays = dset.size
    delete s._sumPrice
    delete s._cntPrice
    delete s._sumRank
    delete s._cntRank
    out.push(s)
  }
  // Sort by avgRank ascending, then brand
  out.sort((a, b) => (a.avgRank ?? 1e9) - (b.avgRank ?? 1e9) || String(a.brand||'').localeCompare(String(b.brand||'')))
  return out
}

// Group products by brand and compute aggregate brand metrics
export function groupProductsByBrand(products, brandRatings, brandExtras) {
  const map = new Map()
  // Find global latest date and unique date set for consistency thresholds
  let latest = ''
  const allDates = new Set()
  for (const p of products || []) {
    const key = p.brand || 'Unknown'
    let g = map.get(key)
    if (!g) {
      g = { brand: key, items: [], asinCount: 0, totalReviews: 0, avgPrice: undefined, avgRank: undefined, avgRating: undefined, avgReviews: undefined, orgPositionAvg: undefined, orgShareOfShelf: undefined, shareOfShelf: undefined, lastDate: '', totalRankObs: 0, score: 0, consistentAsins: 0 }
      map.set(key, g)
    }
    g.items.push(p)
    g.asinCount++
    if (typeof p.latestReviews === 'number') g.totalReviews += p.latestReviews
    if (typeof p.rankObs === 'number') g.totalRankObs += p.rankObs
    if (!g.lastDate || String(p.lastDate||'') > g.lastDate) g.lastDate = p.lastDate || g.lastDate
    if (!latest || String(p.lastDate||'') > latest) latest = String(p.lastDate||'')
    for (const o of p._obs || []) allDates.add(o.date)
  }
  const windowDays = allDates.size || 1
  const consistentThreshold = Math.max(3, Math.round(windowDays * 0.4))
  const lambda = Math.log(2) / 5 // 5-day half-life for recency
  const alpha = 0.3 // rank decay strength; higher favors top ranks more

  const groups = []
  for (const g of map.values()) {
    const prices = g.items.map(i => i.avgPrice).filter(isFiniteNumber)
    const ranks = g.items.map(i => i.avgRank).filter(isFiniteNumber)
    // Prefer brand-level rating_avg supplied from payload when available
    let ratings = []
    if (brandRatings && typeof brandRatings === 'object') {
      const br = brandRatings[g.brand]
      if (typeof br === 'number' && isFinite(br)) ratings = [br]
    }
    if (ratings.length === 0) ratings = g.items.map(i => i.latestRating).filter(isFiniteNumber)
    g.avgPrice = prices.length ? prices.reduce((a,b)=>a+b,0)/prices.length : undefined
    g.avgRank = ranks.length ? ranks.reduce((a,b)=>a+b,0)/ranks.length : undefined
    g.avgRating = ratings.length ? ratings.reduce((a,b)=>a+b,0)/ratings.length : undefined
    // Avg reviews from per-ASIN latestReviews if no brandExtras override
    const reviews = g.items.map(i => i.latestReviews).filter(isFiniteNumber)
    g.avgReviews = reviews.length ? reviews.reduce((a,b)=>a+b,0)/reviews.length : undefined
    if (brandExtras && brandExtras[g.brand]) {
      const bx = brandExtras[g.brand]
      if (isFiniteNumber(bx.avgReviews)) g.avgReviews = bx.avgReviews
      if (isFiniteNumber(bx.avgRating)) g.avgRating = bx.avgRating
      if (isFiniteNumber(bx.orgPositionAvg)) g.orgPositionAvg = bx.orgPositionAvg
      if (isFiniteNumber(bx.orgShareOfShelf)) g.orgShareOfShelf = bx.orgShareOfShelf
      if (isFiniteNumber(bx.shareOfShelf)) g.shareOfShelf = bx.shareOfShelf
    }
    // Compute per-ASIN scores with strong recency and top-rank emphasis
    let brandScore = 0
    let consistentCount = 0
    for (const p of g.items) {
      let s = 0
      for (const o of p._obs || []) {
        const daysAgo = daysBetween(o.date, latest)
        const timeW = Math.exp(-lambda * Math.max(0, daysAgo))
        const rankW = Math.exp(-alpha * (Math.max(1, o.rank) - 1))
        s += timeW * rankW
      }
      p._score = s
      brandScore += s
      if ((p.obsDays || 0) >= consistentThreshold) consistentCount++
    }
    g.consistentAsins = consistentCount
    // Boost for consistency but keep base score dominant
    g.score = brandScore * (1 + 0.2 * consistentCount)
    // Sort items by avgRank then latestRank then asin
    g.items.sort((a,b)=> (a.avgRank??1e9)-(b.avgRank??1e9) || (a.latestRank??1e9)-(b.latestRank??1e9) || String(a.asin).localeCompare(String(b.asin)))
    groups.push(g)
  }
  // Sort brands by Share of Shelf (desc), then Org Share of Shelf (desc), then Avg Rank (asc), then ASIN count (desc)
  const shp = (v) => (typeof v === 'number' && isFinite(v)) ? v : -1
  groups.sort((a,b)=> (shp(b.shareOfShelf) - shp(a.shareOfShelf)) || (shp(b.orgShareOfShelf) - shp(a.orgShareOfShelf)) || (a.avgRank??1e9)-(b.avgRank??1e9) || (b.asinCount - a.asinCount))
  return groups
}

function daysBetween(a, b) {
  // a, b: 'YYYY-MM-DD'
  const pa = Date.parse(a + 'T00:00:00Z')
  const pb = Date.parse(b + 'T00:00:00Z')
  if (!isFinite(pa) || !isFinite(pb)) return 0
  const ms = Math.abs(pb - pa)
  return Math.round(ms / 86400000)
}

function pickNumber(...candidates) {
  for (const c of candidates) {
    if (typeof c === 'number' && isFinite(c)) return c
  }
  return undefined
}

function isFiniteNumber(v) {
  return typeof v === 'number' && isFinite(v)
}
