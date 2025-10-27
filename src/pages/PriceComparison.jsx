import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchSQPRQuery, fetchProductQuery } from '../api/growthVectors.js'
import { aggregateSqpr, fmtMoney, fmtPercent } from '../utils/sqpr.js'
import { groupProductsByParent } from '../utils/productAgg.js'

export default function PriceComparison() {
  const [orgId, setOrgId] = useState('')
  const marketplace = 'USA'
  const [start, setStart] = useState('2025-08-10T04:12:34.231Z')
  const [end, setEnd] = useState('2025-10-26T04:12:34.231Z')
  const [startPrev, setStartPrev] = useState('')
  const [endPrev, setEndPrev] = useState('')
  const [limit, setLimit] = useState('')
  const [cursor, setCursor] = useState('')
  const [ordering, setOrdering] = useState('')
  const [rows, setRows] = useState([])
  const [prodRows, setProdRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  // no grouping UI; server returns query at top-level when grouping omitted
  const [lastUrl, setLastUrl] = useState('')
  const abortRef = useRef()

  const refetch = async () => {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true); setError(null)
    try {
      const grouping = undefined
      // Build URL preview (no grouping)
      const qs = new URLSearchParams({ table: 'sqpr', marketplace, start_date: start, end_date: end })
      if (startPrev) qs.set('start_date_previous', startPrev)
      if (endPrev) qs.set('end_date_previous', endPrev)
      if (limit) qs.set('limit', String(limit))
      if (cursor) qs.set('cursor', String(cursor))
      if (ordering) qs.set('ordering', String(ordering))
      const base = 'https://api.growthvectors.io'
      setLastUrl(`${base}/api/v4/query/?${qs.toString()}`)
      const json = await fetchSQPRQuery({ marketplace, startDate: start, endDate: end, startDatePrevious: startPrev||undefined, endDatePrevious: endPrev||undefined, limit: limit||undefined, cursor: cursor||undefined, ordering: ordering||undefined, signal: ac.signal, grouping })
      const data = Array.isArray(json?.data) ? json.data : []
      setRows(data)
      // Also fetch product table for product-level metrics
      const pj = await fetchProductQuery({ marketplace, startDate: start, endDate: end, startDatePrevious: startPrev||undefined, endDatePrevious: endPrev||undefined, limit: limit||50, ordering: '-sales', signal: ac.signal })
      setProdRows(Array.isArray(pj?.data) ? pj.data : [])
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError(e)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { refetch() }, [])

  const table = useMemo(() => aggregateSqpr(rows), [rows])
  const parentGroups = useMemo(() => groupProductsByParent(prodRows), [prodRows])

  // Collapse state for parents and per-product query tables
  const [parentOpen, setParentOpen] = useState(new Set())
  const toggleParent = (id) => setParentOpen(prev => { const n = new Set(prev); n.has(id)? n.delete(id): n.add(id); return n })
  const [productOpen, setProductOpen] = useState(new Set())
  const toggleProduct = (asin) => setProductOpen(prev => { const n = new Set(prev); n.has(asin)? n.delete(asin): n.add(asin); return n })

  return (
    <div className="rounded-md border bg-white p-4 text-sm text-slate-700">
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium">Start</label>
          <input value={start} onChange={(e)=>setStart(e.target.value)} className="mt-1 w-72 rounded border px-2 py-1" />
        </div>
        <div>
          <label className="block text-xs font-medium">End</label>
          <input value={end} onChange={(e)=>setEnd(e.target.value)} className="mt-1 w-72 rounded border px-2 py-1" />
        </div>
        <div>
          <label className="block text-xs font-medium">Limit</label>
          <input value={limit} onChange={(e)=>setLimit(e.target.value)} placeholder="e.g. 10" className="mt-1 w-24 rounded border px-2 py-1" />
        </div>
        <div>
          <button onClick={refetch} className="rounded bg-blue-600 px-3 py-2 text-white">Fetch</button>
        </div>
      </div>

      {loading && <div>Loading…</div>}
      {error && <div className="text-red-600">{String(error.message||error)}</div>}
      {lastUrl && <div className="mb-2 text-[11px] text-slate-500">URL: {lastUrl}</div>}

      {/* Query table removed; shown under each product */}

      {/* Parent groups with products and top queries per product */}
      <div className="mt-6 rounded border">
        <div className="border-b bg-slate-50 p-2 text-sm font-medium text-slate-700">Products by Parent ASIN</div>
        <div className="p-2">
          {parentGroups
            .map(g => ({
              ...g,
              asinCount: g.items.length,
              salesTotal: g.items.reduce((a,b)=>a+(b.sales||0),0),
              unitsTotal: g.items.reduce((a,b)=>a+(b.units||0),0),
            }))
            .sort((a,b)=> (b.unitsTotal - a.unitsTotal))
            .map((g, gi) => (
            <div key={g.parent_asin||gi} className="mb-4 rounded border">
              <div className="flex items-center justify-between bg-slate-50 px-3 py-2 text-xs">
                <button onClick={()=>toggleParent(g.parent_asin)} className="mr-2 rounded border px-1 text-[11px]">{parentOpen.has(g.parent_asin)?'–':'+'}</button>
                <div className="font-semibold">Parent: {g.parent_asin}</div>
                <div className="text-slate-600">ASINs: {g.asinCount} • Sales: {fmtMoney(g.salesTotal)} • Units: {g.unitsTotal!=null? Math.round(g.unitsTotal).toLocaleString() : '—'}</div>
              </div>
              {parentOpen.has(g.parent_asin) && (
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2">ASIN</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Stock</th>
                    <th className="px-3 py-2">Tags</th>
                    <th className="px-3 py-2">Sales</th>
                    <th className="px-3 py-2">Units</th>
                    <th className="px-3 py-2">Avg x (brand-weighted)</th>
                    <th className="px-3 py-2">Top Queries (5)</th>
                  </tr>
                </thead>
                <tbody>
                  {g.items.map((p, i) => {
                    const topQ = table
                      .filter(r => r.asin === p.asin && (r.purchases_total||0) > 0 && (r.purchase_share==null || r.purchase_share < 0.75))
                      .sort((a,b)=> (b.brand_purchases_total||0) - (a.brand_purchases_total||0))
                      .slice(0,5)
                    const w = topQ.reduce((a,b)=> a + (b.brand_purchases_total||0), 0)
                    const wx = topQ.reduce((a,b)=> a + ((b.price_multiple||0) * (b.brand_purchases_total||0)), 0)
                    const weightedMultiple = w > 0 ? (wx / w) : null
                    return (
                      <>
                        <tr key={p.asin||i} className={i%2?'bg-white':'bg-slate-50/50'}>
                          <td className="px-3 py-2 font-mono">{p.asin}</td>
                          <td className="px-3 py-2">{p.title || '—'}</td>
                          <td className="px-3 py-2">{p.stock_status || '—'}</td>
                          <td className="px-3 py-2">{p.tags || '—'}</td>
                          <td className="px-3 py-2">{fmtMoney(p.sales)}</td>
                          <td className="px-3 py-2">{p.units!=null ? Math.round(p.units).toLocaleString() : '—'}</td>
                          <td className="px-3 py-2">{weightedMultiple!=null ? weightedMultiple.toFixed(2) : '—'}</td>
                          <td className="px-3 py-2"><button onClick={()=>toggleProduct(p.asin)} className="rounded border px-2 py-0.5 text-[11px]">{productOpen.has(p.asin)?'Hide':'Show'} Top Queries</button></td>
                        </tr>
                        {productOpen.has(p.asin) && (
                          <tr>
                            <td colSpan={8} className="px-3 py-2">
                              <table className="min-w-full text-[11px]">
                                <thead>
                                  <tr className="text-slate-500">
                                    <th className="pr-2">Query</th>
                                    <th className="pr-2">Brand Purch</th>
                                    <th className="pr-2">Total Purch</th>
                                    <th className="pr-2">Avg Share</th>
                                    <th className="pr-2">Avg Vol</th>
                                    <th className="pr-2">Avg Brand Med</th>
                                    <th className="pr-2">Avg Mkt Med</th>
                                    <th className="pr-2">Weeks</th>
                                    <th className="pr-2">x</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {topQ.map((q, qi) => (
                                    <tr key={qi}>
                                      <td className="pr-2">{q.search_query || '—'}</td>
                                      <td className="pr-2">{q.brand_purchases_total!=null ? Math.round(q.brand_purchases_total).toLocaleString() : '—'}</td>
                                      <td className="pr-2">{q.purchases_total!=null ? Math.round(q.purchases_total).toLocaleString() : '—'}</td>
                                      <td className="pr-2">{fmtPercent(q.avg_share ?? q.purchase_share)}</td>
                                      <td className="pr-2">{q.avg_volume!=null ? Math.round(q.avg_volume).toLocaleString() : (q.query_volume!=null ? Math.round(q.query_volume).toLocaleString() : '—')}</td>
                                      <td className="pr-2">{fmtMoney(q.avg_brand_median ?? q.brand_price_median)}</td>
                                      <td className="pr-2">{fmtMoney(q.avg_market_median ?? q.market_price_median)}</td>
                                      <td className="pr-2">{q.weeks!=null ? q.weeks : '—'}</td>
                                      <td className="pr-2">{q.price_multiple!=null ? q.price_multiple.toFixed(2) : '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </>
                    )
                  })}
                </tbody>
              </table>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Th({ children, onClick, active, dir }){
  return (
    <th className={`px-3 py-2 cursor-pointer select-none ${active?'text-slate-900':'text-slate-600'}`} onClick={onClick}>
      {children} {active ? (dir==='asc'?'▲':'▼') : ''}
    </th>
  )
}

function ParentHeader({ g }){
  return (
    <div className="flex items-center justify-between bg-slate-50 px-3 py-2 text-xs">
      <div className="font-semibold">Parent: {g.parent_asin}</div>
      <div className="text-slate-600">ASINs: {g.asinCount} • Sales: {fmtMoney(g.salesTotal)} • Units: {g.unitsTotal!=null? Math.round(g.unitsTotal).toLocaleString() : '—'}</div>
    </div>
  )
}

function ProductQueries({ asin, rows }){
  const [open, setOpen] = useState(false)
  if (!rows || rows.length === 0) return <button onClick={()=>setOpen(false)} className="text-xs text-slate-500">—</button>
  return (
    <div>
      <button onClick={()=>setOpen(o=>!o)} className="mb-1 rounded border px-2 py-0.5 text-[11px]">{open?'Hide':'Show'} Top Queries</button>
      {open && (
        <table className="min-w-full text-[11px]">
          <thead>
            <tr className="text-slate-500">
              <th className="pr-2">Query</th>
              <th className="pr-2">Brand Purch</th>
              <th className="pr-2">Total Purch</th>
              <th className="pr-2">Share</th>
              <th className="pr-2">Vol</th>
              <th className="pr-2">Brand Med</th>
              <th className="pr-2">Mkt Med</th>
              <th className="pr-2">x</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((q, qi) => (
              <tr key={qi}>
                <td className="pr-2">{q.search_query || '—'}</td>
                <td className="pr-2">{q.brand_purchases_total!=null ? Math.round(q.brand_purchases_total).toLocaleString() : '—'}</td>
                <td className="pr-2">{q.purchases_total!=null ? Math.round(q.purchases_total).toLocaleString() : '—'}</td>
                <td className="pr-2">{fmtPercent(q.purchase_share)}</td>
                <td className="pr-2">{q.query_volume!=null ? Math.round(q.query_volume).toLocaleString() : '—'}</td>
                <td className="pr-2">{fmtMoney(q.brand_price_median)}</td>
                <td className="pr-2">{fmtMoney(q.market_price_median)}</td>
                <td className="pr-2">{q.price_multiple!=null ? q.price_multiple.toFixed(2) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
