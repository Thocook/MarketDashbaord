export default function ProductTable({ products }) {
  if (!products || products.length === 0) {
    return <div className="rounded-md border bg-white p-4 text-slate-600">No products</div>
  }
  return (
    <div className="overflow-x-auto rounded-md border bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            <th className="px-3 py-2">Brand</th>
            <th className="px-3 py-2">ASIN</th>
            <th className="px-3 py-2">Keyword</th>
            <th className="px-3 py-2">Latest Price</th>
            <th className="px-3 py-2">Avg Price</th>
            <th className="px-3 py-2">Avg Rank</th>
            <th className="px-3 py-2">Latest Rating</th>
            <th className="px-3 py-2">Latest Reviews</th>
            <th className="px-3 py-2">Last Seen</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p, i) => (
            <tr key={p.asin || i} className={i % 2 ? 'bg-white' : 'bg-slate-50/50'}>
              <td className="px-3 py-2 whitespace-nowrap">{p.brand || '—'}</td>
              <td className="px-3 py-2 font-mono">{p.asin}</td>
              <td className="px-3 py-2">{p.keyword || '—'}</td>
              <td className="px-3 py-2">{fmtMoney(p.latestPrice)}</td>
              <td className="px-3 py-2">{fmtMoney(p.avgPrice)}</td>
              <td className="px-3 py-2">{fmtNumber(p.avgRank, 2)}</td>
              <td className="px-3 py-2">{fmtNumber(p.latestRating, 2)}</td>
              <td className="px-3 py-2">{fmtInt(p.latestReviews)}</td>
              <td className="px-3 py-2 whitespace-nowrap">{p.lastDate || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function fmtMoney(v) {
  return typeof v === 'number' && isFinite(v) ? `$${v.toFixed(2)}` : '—'
}
function fmtNumber(v, d = 2) {
  return typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '—'
}
function fmtInt(v) {
  return typeof v === 'number' && isFinite(v) ? Math.round(v).toLocaleString() : '—'
}
