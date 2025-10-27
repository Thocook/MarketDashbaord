// Aggregate SQPR rows by asin + search_query across dates
export function aggregateSqpr(rows) {
  if (!Array.isArray(rows)) return []
  const map = new Map()
  for (const r of rows) {
    const asins = expandAsins(r)
    const queries = expandQueries(r)
    const asinsUse = asins.length ? asins : ['â€”']
    for (const asin of asinsUse) {
      for (const q of queries) upsert(map, asin, q, r)
    }
  }
  const out = []
  for (const e of map.values()) {
    const purchase_share = avg(e.purchases_share_vals)
    const market_median = median(e.price_median_vals)
    const brand_median = median(e.brand_price_median_vals)
    const query_volume = avg(e.query_volume_vals)
    const price_multiple = (isNum(brand_median) && isNum(market_median) && market_median !== 0) ? (brand_median / market_median) : null
    out.push({
      asin: e.asin,
      search_query: e.search_query,
      query_volume,
      purchases_total: e.purchases_total,
      brand_purchases_total: e.brand_purchases_total,
      weeks: e.reporting_dates ? e.reporting_dates.size : e.rows || null,
      avg_share: purchase_share,
      avg_volume: query_volume,
      avg_brand_median: brand_median,
      avg_market_median: market_median,
      purchase_share,
      brand_price_median: brand_median,
      market_price_median: market_median,
      price_multiple,
    })
  }
  return out
}

function expandAsins(r){
  if (Array.isArray(r?.asins)) return r.asins.filter(Boolean)
  if (typeof r?.asins === 'string') {
    try {
      const parsed = JSON.parse(r.asins)
      if (Array.isArray(parsed)) return parsed.filter(Boolean)
    } catch {}
  }
  if (r?.asin) return [r.asin]
  return []
}

function upsert(map, asin, q, r){
  const key = `${asin}__${q}`
  let e = map.get(key)
  if (!e) {
    e = { asin, search_query: q, purchases_total: 0, brand_purchases_total: 0, purchases_share_vals: [], price_median_vals: [], brand_price_median_vals: [], query_volume_vals: [], reporting_dates: new Set(), rows: 0 }
    map.set(key, e)
  }
  e.rows += 1
  const pt = num(r?.purchases_total)
  if (pt != null) e.purchases_total += pt
  const bp = num(r?.purchases_brand_or_asin)
  if (bp != null) e.brand_purchases_total += bp
  pushIf(e.purchases_share_vals, num(r?.purchases_brand_or_asin_share))
  pushIf(e.price_median_vals, num(r?.purchases_price_median))
  pushIf(e.brand_price_median_vals, num(r?.purchases_brand_or_asin_price_median))
  pushIf(e.query_volume_vals, num(r?.search_query_volume))
  if (r?.reporting_date) { try { e.reporting_dates.add(String(r.reporting_date)) } catch {} }
}

function expandQueries(r){
  // Try multiple likely fields and array forms
  const single = r?.search_query || r?.query || r?.search_term || r?.keyword || r?.term
  const arr = Array.isArray(r?.search_queries) ? r.search_queries
            : Array.isArray(r?.queries) ? r.queries
            : null
  if (arr && arr.length) return arr.filter(Boolean).map(String)
  if (single) return [String(single)]
  return ['â€”']
}

function num(v){ return (typeof v==='number' && isFinite(v)) ? v : null }
function pushIf(arr, v){ if (v!=null) arr.push(v) }
function isNum(v){ return typeof v==='number' && isFinite(v) }
function avg(arr){ if (!arr.length) return null; return arr.reduce((a,b)=>a+b,0)/arr.length }
function median(arr){ if (!arr.length) return null; const s=[...arr].sort((a,b)=>a-b); const m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2 }

export function fmtPercent(v){ if(!isNum(v)) return 'â€”'; const val = v>1.5?v:v*100; return `${Math.max(0,Math.min(100,val)).toFixed(1)}%` }
export function fmtMoney(v){ return isNum(v) ? `$${v.toFixed(2)}` : 'â€”' }

