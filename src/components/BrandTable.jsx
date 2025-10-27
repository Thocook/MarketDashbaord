import { useState } from 'react'

export default function BrandTable({ groups, onPinProduct, pinnedProductSet }) {
  if (!groups || groups.length === 0) return <div className="rounded-md border bg-white p-4 text-slate-600">No brands</div>

  const [open, setOpen] = useState(() => new Set())
  const toggle = (brand) => {
    const next = new Set(open)
    if (next.has(brand)) next.delete(brand)
    else next.add(brand)
    setOpen(next)
  }

  const [bSortBy, setBSortBy] = useState(null)
  const [bSortDir, setBSortDir] = useState('desc')
  const toggleBrandSort = (key) => {
    setBSortBy((prev) => (prev === key ? key : key))
    setBSortDir((prev) => (bSortBy === key ? (prev === 'asc' ? 'desc' : 'asc') : 'desc'))
  }
  const sortedGroups = [...(groups || [])]
  if (bSortBy) {
    const dir = bSortDir === 'asc' ? 1 : -1
    sortedGroups.sort((a, b) => {
      const va = brandKey(a, bSortBy)
      const vb = brandKey(b, bSortBy)
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va).localeCompare(String(vb)) * dir
    })
  }

  const [pageByBrand, setPageByBrand] = useState({})
  const getPage = (brand) => (pageByBrand[brand] ?? 0)
  const setPage = (brand, p) => setPageByBrand((prev) => ({ ...prev, [brand]: p }))

  return (
    <div className="overflow-x-auto rounded-md border bg-white mb-6">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('brand')}>Brand {sortIcon(bSortBy,bSortDir,'brand')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('asinCount')}>ASINs {sortIcon(bSortBy,bSortDir,'asinCount')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('avgRating')}>Avg Rating {sortIcon(bSortBy,bSortDir,'avgRating')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('avgPrice')}>Avg Price {sortIcon(bSortBy,bSortDir,'avgPrice')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('avgRank')}>Avg Rank {sortIcon(bSortBy,bSortDir,'avgRank')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('orgPositionAvg')}>Org Pos Avg {sortIcon(bSortBy,bSortDir,'orgPositionAvg')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('orgShareOfShelf')}>Org Share Shelf {sortIcon(bSortBy,bSortDir,'orgShareOfShelf')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('shareOfShelf')}>Share of Shelf {sortIcon(bSortBy,bSortDir,'shareOfShelf')}</th>
            <th className="px-3 py-2 cursor-pointer select-none" onClick={()=>toggleBrandSort('lastDate')}>Last Seen {sortIcon(bSortBy,bSortDir,'lastDate')}</th>
          </tr>
        </thead>
        <tbody>
          {sortedGroups.map((g, i) => (
            <>
              <tr key={g.brand} className={i % 2 ? 'bg-white' : 'bg-slate-50/50'}>
                <td className="px-3 py-2">
                  <button onClick={() => toggle(g.brand)} className="mr-2 rounded border px-1 text-xs text-slate-700">{open.has(g.brand) ? '–' : '+'}</button>
                  <span className="font-medium">{g.brand}</span>
                </td>
                <td className="px-3 py-2">{g.asinCount}</td>
                <td className="px-3 py-2">{fmtNumber(g.avgRating, 2)}</td>
                <td className="px-3 py-2">{fmtMoney(g.avgPrice)}</td>
                <td className="px-3 py-2">{fmtNumber(g.avgRank, 2)}</td>
                <td className="px-3 py-2">{fmtNumber(g.orgPositionAvg, 2)}</td>
                <td className="px-3 py-2">{fmtPercent(g.orgShareOfShelf)}</td>
                <td className="px-3 py-2">{fmtPercent(g.shareOfShelf)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{g.lastDate || '—'}</td>
              </tr>
              {open.has(g.brand) && (
                <tr>
                  <td colSpan={9} className="px-3 py-2">
                    <InnerTable brand={g.brand} items={g.items} onPinProduct={onPinProduct} pinnedProductSet={pinnedProductSet} page={getPage(g.brand)} setPage={(p)=>setPage(g.brand,p)} />
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function InnerTable({ brand, items, onPinProduct, pinnedProductSet, page = 0, setPage }) {
  const [sortBy, setSortBy] = useState(null)
  const [sortDir, setSortDir] = useState('desc')

  const toggleSort = (key) => {
    setSortBy((prev) => (prev === key ? key : key))
    setSortDir((prev) => (sortBy === key ? (prev === 'asc' ? 'desc' : 'asc') : 'desc'))
  }

  const sorted = [...(items || [])]
  if (sortBy) {
    const dir = sortDir === 'asc' ? 1 : -1
    sorted.sort((a, b) => {
      const va = getKey(a, sortBy)
      const vb = getKey(b, sortBy)
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va).localeCompare(String(vb)) * dir
    })
  }

  const pageSize = 5
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const cur = Math.min(page, totalPages - 1)
  const start = cur * pageSize
  const view = sorted.slice(start, start + pageSize)

  return (
    <div className="overflow-x-auto rounded border">
      <table className="min-w-full text-xs">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            <th className="px-2 py-1">ASIN</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('searchId')}>Search ID {sortIcon(sortBy, sortDir, 'searchId')}</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('latestPrice')}>Latest Price {sortIcon(sortBy, sortDir, 'latestPrice')}</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('avgPrice')}>Avg Price {sortIcon(sortBy, sortDir, 'avgPrice')}</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('latestRank')}>Latest Rank {sortIcon(sortBy, sortDir, 'latestRank')}</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('avgRank')}>Avg Rank {sortIcon(sortBy, sortDir, 'avgRank')}</th>
            <th className="px-2 py-1 cursor-pointer select-none" onClick={() => toggleSort('lastDate')}>Last Seen {sortIcon(sortBy, sortDir, 'lastDate')}</th>
            <th className="px-2 py-1">Link</th>
            <th className="px-2 py-1 text-right">Pin</th>
          </tr>
        </thead>
        <tbody>
          {view.map((p, i) => (
            <tr key={p.asin || i} className={i % 2 ? 'bg-white' : 'bg-slate-50/50'}>
              <td className="px-2 py-1 font-mono">{p.asin}</td>
              <td className="px-2 py-1">{p.searchId || '—'}</td>
              <td className="px-2 py-1">{fmtMoney(p.latestPrice)}</td>
              <td className="px-2 py-1">{fmtMoney(p.avgPrice)}</td>
              <td className="px-2 py-1">{fmtNumber(p.latestRank, 2)}</td>
              <td className="px-2 py-1">{fmtNumber(p.avgRank, 2)}</td>
              <td className="px-2 py-1 whitespace-nowrap">{p.lastDate || '—'}</td>
              <td className="px-2 py-1"><a className="text-blue-600 hover:underline" href={`https://www.amazon.com/dp/${p.asin}`} target="_blank" rel="noreferrer">amazon</a></td>
              <td className="px-2 py-1 text-right">{onPinProduct && (
                <button onClick={() => onPinProduct(p.asin, p.brand)} title="Pin product" className={`rounded border px-2 py-0.5 text-[10px] ${pinnedProductSet?.has?.(p.asin) ? 'bg-yellow-100 border-yellow-300' : 'hover:bg-slate-50'}`}>📌</button>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-end gap-2 p-2 text-[11px] text-slate-600">
        <button disabled={cur === 0} onClick={()=>setPage(Math.max(0, cur-1))} className={`rounded border px-2 py-0.5 ${cur===0?'text-slate-400 bg-slate-100':'hover:bg-slate-50'}`}>Prev</button>
        <span>{cur+1} / {totalPages}</span>
        <button disabled={cur >= totalPages-1} onClick={()=>setPage(Math.min(totalPages-1, cur+1))} className={`rounded border px-2 py-0.5 ${cur>=totalPages-1?'text-slate-400 bg-slate-100':'hover:bg-slate-50'}`}>Next</button>
      </div>
    </div>
  )
}

function brandKey(g, key) {
  switch (key) {
    case 'brand': return g.brand
    case 'asinCount': return g.asinCount
    case 'avgRating': return g.avgRating
    case 'avgPrice': return g.avgPrice
    case 'avgRank': return g.avgRank
    case 'orgPositionAvg': return g.orgPositionAvg
    case 'orgShareOfShelf': return g.orgShareOfShelf
    case 'shareOfShelf': return g.shareOfShelf
    case 'lastDate': return g.lastDate
    default: return undefined
  }
}

function getKey(p, key) {
  switch (key) {
    case 'searchId': return p.searchId
    case 'latestPrice': return p.latestPrice
    case 'avgPrice': return p.avgPrice
    case 'latestRank': return p.latestRank
    case 'avgRank': return p.avgRank
    case 'lastDate': return p.lastDate
    default: return undefined
  }
}

function sortIcon(sortBy, sortDir, key) {
  if (sortBy !== key) return ''
  return sortDir === 'asc' ? '▲' : '▼'
}

function fmtMoney(v) { return typeof v === 'number' && isFinite(v) ? `$${v.toFixed(2)}` : '—' }
function fmtNumber(v, d = 2) { return typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '—' }
function fmtInt(v) { return typeof v === 'number' && isFinite(v) ? Math.round(v).toLocaleString() : '—' }
function fmtPercent(v) {
  if (!(typeof v === 'number' && isFinite(v))) return '—'
  const val = v > 1.5 ? v : v * 100
  const clamped = Math.max(0, Math.min(100, val))
  return `${clamped.toFixed(1)}%`
}
