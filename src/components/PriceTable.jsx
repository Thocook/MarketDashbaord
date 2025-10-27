export default function PriceTable({ rows }) {
  if (!rows || rows.length === 0) {
    return <div className="rounded-md border bg-white p-4 text-slate-600">No price rows</div>
  }
  const sorted = [...rows].sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
  return (
    <div className="overflow-x-auto rounded-md border bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            <th className="px-3 py-2">Date</th>
            <th className="px-3 py-2">Price</th>
            <th className="px-3 py-2">ASIN</th>
            <th className="px-3 py-2">Keyword</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={i} className={i % 2 ? 'bg-white' : 'bg-slate-50/50'}>
              <td className="px-3 py-2 whitespace-nowrap">{r.date || '—'}</td>
              <td className="px-3 py-2">{typeof r.price === 'number' ? `$${r.price.toFixed(2)}` : '—'}</td>
              <td className="px-3 py-2">{r.asin || '—'}</td>
              <td className="px-3 py-2">{r.keyword || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

