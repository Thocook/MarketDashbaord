import { useEffect, useMemo, useRef, useState } from 'react'
import PriceDensityChart from './components/PriceDensityChart.jsx'
import { buildDensity, flattenPricesFromShelfStats, flattenPriceRows, weightedPriceObservationsFromRanks, buildWeightedDensity } from './utils/distribution.js'
import { fetchShelfStats } from './api/growthVectors.js'
import PriceTable from './components/PriceTable.jsx'
import BrandTable from './components/BrandTable.jsx'
import { parseProductsFromShelfStats, groupProductsByBrand } from './utils/products.js'
import { computeBrandRatings } from './utils/brandRatings.js'
import { computeBrandExtras } from './utils/brandExtras.js'
import { filterPayload } from './utils/filter.js'
import RankSummary from './components/RankSummary.jsx'
import { avgPriceByRank } from './utils/stats.js'
import PriceComparison from './pages/PriceComparison.jsx'

function useShelfStats(params) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef()

  async function runFetch() {
    if (!params?.shelfId || !params?.start || !params?.end) return
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true)
    setError(null)
    try {
      const json = await fetchShelfStats({ ...params, signal: ac.signal })
      setData(json)
    } catch (e) {
      if (e.name !== 'AbortError') setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Auto-fetch on mount and when params change
    runFetch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.shelfId, params?.start, params?.end, params?.rollupType, params?.group])

  return { data, error, loading, refetch: runFetch }
}

export default function App() {
  const [tab, setTab] = useState('dashboard') // 'dashboard' | 'compare'
  const [shelfId, setShelfId] = useState('859')
  const [start, setStart] = useState('2025-09-24')
  const [end, setEnd] = useState('2025-10-25')
  const [rollupType, setRollupType] = useState('page_1')

  const group = rollupType === 'above_fold' ? 'total' : undefined
  const [sponsoredMode, setSponsoredMode] = useState('all') // 'all' | 'organic' | 'sponsored'
  const [searchIdQuery, setSearchIdQuery] = useState('') // single or comma-separated
  const { data, error, loading, refetch } = useShelfStats({ shelfId, start, end, rollupType, group })

  // Build weighted density emphasizing top 10 positions (80%) vs others (20%)
  const [activeRanks, setActiveRanks] = useState(new Set())
  const toggleRank = (rank) => {
    setActiveRanks((prev) => {
      const next = new Set(prev)
      if (next.has(rank)) next.delete(rank)
      else next.add(rank)
      return next
    })
  }
  // Chart and rank summary are always computed from full filtered data (not pinned scope)
  const [pinned, setPinned] = useState(new Set())
  const [pinnedProducts, setPinnedProducts] = useState(new Set())
  const filteredPayload = useMemo(() => filterPayload(data, { sponsoredMode, searchIds: searchIdQuery, ranks: activeRanks }), [data, sponsoredMode, searchIdQuery, activeRanks])
  const observations = useMemo(() => weightedPriceObservationsFromRanks(filteredPayload), [filteredPayload])
  const density = useMemo(() => buildWeightedDensity(observations, { trimHigh: 0.99 }), [observations])
  const rows = useMemo(() => flattenPriceRows(filteredPayload), [filteredPayload])
  const products = useMemo(() => parseProductsFromShelfStats(filteredPayload), [filteredPayload])
  const brandRatings = useMemo(() => computeBrandRatings(filteredPayload), [filteredPayload])
  const brandExtras = useMemo(() => computeBrandExtras(filteredPayload), [filteredPayload])
  const brandGroups = useMemo(() => groupProductsByBrand(products, brandRatings, brandExtras), [products, brandRatings, brandExtras])
  // Rank summary ignores rank filters so boxes keep their values
  const summaryBase = useMemo(() => filterPayload(data, { sponsoredMode, searchIds: searchIdQuery }), [data, sponsoredMode, searchIdQuery])
  const rankSummary = useMemo(() => avgPriceByRank(summaryBase, 5), [summaryBase])
  const [brandPage, setBrandPage] = useState(0)
  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil((brandGroups?.length || 0) / pageSize))
  const page = Math.min(brandPage, totalPages - 1)
  const pagedBrands = useMemo(() => (brandGroups || []).slice(page * pageSize, page * pageSize + pageSize), [brandGroups, page])
  const [brandTab, setBrandTab] = useState('pinned')
  const togglePin = (brand) => setPinned(prev => {
    const next = new Set(prev)
    if (next.has(brand)) {
      next.delete(brand)
      // also unpin products for that brand
      setPinnedProducts(pp => {
        const np = new Set(pp)
        ;(brandGroups||[]).forEach(g=>{ if (g.brand===brand) g.items.forEach(it=>np.delete(it.asin)) })
        return np
      })
    } else {
      next.add(brand)
      // also pin products for that brand
      setPinnedProducts(pp => {
        const np = new Set(pp)
        ;(brandGroups||[]).forEach(g=>{ if (g.brand===brand) g.items.forEach(it=>np.add(it.asin)) })
        return np
      })
    }
    return next
  })
  const togglePinProduct = (asin, brand) => setPinnedProducts(prev => {
    const next = new Set(prev)
    if (next.has(asin)) next.delete(asin)
    else next.add(asin)
    return next
  })
  const pinnedGroups = useMemo(() => {
    const out = []
    for (const g of (brandGroups || [])) {
      const items = g.items.filter(it => pinnedProducts.has(it.asin))
      if (items.length) out.push({ ...g, items })
    }
    return out
  }, [brandGroups, pinnedProducts])

  return (
    <div className="min-h-full p-4 md:p-6">
      <header className="mb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-800">{tab === 'dashboard' ? 'Market Dashboard' : 'Price Comparison'}</h1>
          <div className="rounded-md bg-slate-100 p-1">
            <button onClick={() => setTab('dashboard')} className={`px-3 py-1.5 text-sm rounded ${tab==='dashboard' ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-800'}`}>Market Dashboard</button>
            <button onClick={() => setTab('compare')} className={`px-3 py-1.5 text-sm rounded ${tab==='compare' ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-800'}`}>Price Comparison</button>
          </div>
        </div>
        <p className="text-sm text-slate-500 mt-1">Price distribution from GrowthVectors shelf stats</p>
      </header>

      {tab === 'dashboard' && (
      <section className="mb-4 rounded-md border bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Shelf ID</label>
            <input value={shelfId} onChange={(e) => setShelfId(e.target.value)} className="mt-1 w-full rounded-full border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Start</label>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded-full border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">End</label>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full rounded-full border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Rollup</label>
            <select value={rollupType} onChange={(e) => setRollupType(e.target.value)} className="mt-1 w-full rounded border px-2 py-1 text-sm">
              <option value="page_1">page_1</option>
              <option value="above_fold">above_fold</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Sponsored</label>
            <select value={sponsoredMode} onChange={(e) => setSponsoredMode(e.target.value)} className="mt-1 w-full rounded-full border px-3 py-2 text-sm">
              <option value="all">All</option>
              <option value="organic">Organic only</option>
              <option value="sponsored">Sponsored only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Search ID</label>
            <input value={searchIdQuery} onChange={(e)=>setSearchIdQuery(e.target.value)} placeholder="e.g. 2846500 or 123,456" className="mt-1 w-full rounded-full border px-3 py-2 text-sm" />
          </div>
          <div className="flex items-end">
            <button onClick={refetch} className="w-full rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Fetch</button>
          </div>
        </div>
        {/* Removed debug and env hints for cleaner UI */}
        {loading && <div className="text-sm text-slate-600">Loading…</div>}
        {error && (
          <div className="text-sm text-red-600">Error: {String(error?.message || error)}</div>
        )}
      </section>
      )}

      {tab === 'dashboard' && (
      <div className="mb-2 flex items-center justify-end gap-4">
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={activeRanks.size === 5}
            onChange={(e) => {
              if (e.target.checked) setActiveRanks(new Set([1,2,3,4,5]))
              else setActiveRanks(new Set())
            }}
          />
          Select all top 5
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={activeRanks.size === 0}
            onChange={(e) => setActiveRanks(new Set())}
          />
          Clear
        </label>
      </div>
      )}
      {tab === 'dashboard' && <RankSummary items={rankSummary} unit="$" activeRanks={activeRanks} onToggle={toggleRank} />}
      {tab === 'dashboard' && <PriceDensityChart data={density} title="Price Density (USD)" unit="$" />}
      {/* Hide the raw price rows by default to focus on products. */}
      {/* <div className="mt-4">
        <PriceTable rows={rows} />
      </div> */}
      {tab === 'dashboard' && (
        <div className="mt-4 mb-8 rounded-md border bg-white">
          <div className="border-b px-3">
            <div className="-mb-px flex gap-6 text-sm">
              <button onClick={()=>setBrandTab('pinned')} className={`border-b-2 px-2 py-2 ${brandTab==='pinned' ? 'border-slate-800 font-semibold text-slate-900' : 'border-transparent text-slate-600 hover:text-slate-800'}`}>Pinned Products ({pinnedProducts.size})</button>
              <button onClick={()=>setBrandTab('all')} className={`border-b-2 px-2 py-2 ${brandTab==='all' ? 'border-slate-800 font-semibold text-slate-900' : 'border-transparent text-slate-600 hover:text-slate-800'}`}>All Brands</button>
            </div>
          </div>
          <div className="p-2">
            {brandTab==='pinned' ? (
              <BrandTable groups={pinnedGroups} onPinProduct={togglePinProduct} pinnedProductSet={pinnedProducts} />
            ) : (
              <>
                <div className="mb-2 flex items-center gap-2">
                  <button disabled={page === 0} onClick={() => setBrandPage(Math.max(0, page - 1))} className={`rounded border px-2 py-1 text-xs ${page===0?'text-slate-400 bg-slate-100':'text-slate-700 hover:bg-slate-50'}`}>Prev 10</button>
                  <span className="text-xs text-slate-600">{page+1} / {totalPages}</span>
                  <button disabled={page >= totalPages - 1} onClick={() => setBrandPage(Math.min(totalPages - 1, page + 1))} className={`rounded border px-2 py-1 text-xs ${page>=totalPages-1?'text-slate-400 bg-slate-100':'text-slate-700 hover:bg-slate-50'}`}>Next 10</button>
                </div>
                <BrandTable groups={pagedBrands} onPinProduct={togglePinProduct} pinnedProductSet={pinnedProducts} />
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'compare' && (
        <PriceComparison />
      )}
    </div>
  )
}

function EnvHint() {
  const hasToken = Boolean(import.meta?.env?.VITE_GV_TOKEN)
  if (hasToken) return null
  return (
    <div className="mb-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
      Set <code>VITE_GV_TOKEN</code> in a <code>.env.local</code> to authenticate against the API.
    </div>
  )
}

function DebugBar({ shelfId, start, end, rollupType }) {
  const base = (import.meta?.env?.VITE_GV_API_BASE || '').replace(/\/+$/, '')
  const prefix = base ? `${base}/api` : '/api'
  const params = new URLSearchParams({ rollup_type: rollupType, start, end })
  if (rollupType === 'above_fold') params.set('group', 'total')
  const url = `${prefix}/shelf_stats/${shelfId}/?${params.toString()}`
  const token = import.meta?.env?.VITE_GV_TOKEN
  return (
    <div className="mb-3 rounded bg-slate-50 p-2 text-[11px] text-slate-700">
      <div><span className="font-mono">URL</span>: <span className="font-mono break-all">{url}</span></div>
      <div><span className="font-mono">Token loaded</span>: {token ? 'yes' : 'no'} {token ? `(len ${String(token).trim().length})` : ''}</div>
    </div>
  )
}
