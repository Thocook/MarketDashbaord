export function groupProductsByParent(rows) {
  const map = new Map()
  if (!Array.isArray(rows)) return []
  for (const r of rows) {
    const asin = r?.asin
    const parent = r?.parent_asin || '—'
    if (!asin) continue
    let g = map.get(parent)
    if (!g) { g = { parent_asin: parent, items: [] }; map.set(parent, g) }
    g.items.push({
      asin,
      title: r?.product_title || '',
      stock_status: r?.stock_status || r?.inventory_state || '',
      tags: r?.tags || '',
      sales: num(r?.total_sales) ?? num(r?.ad_sales) ?? 0,
      units: num(r?.total_units) ?? 0,
    })
  }
  // de-duplicate ASINs in each group
  const out = []
  for (const g of map.values()) {
    const seen = new Set()
    const items = []
    for (const it of g.items) { if (!seen.has(it.asin)) { seen.add(it.asin); items.push(it) } }
    out.push({ parent_asin: g.parent_asin, items })
  }
  return out
}

function num(v){ return (typeof v==='number' && isFinite(v)) ? v : null }

