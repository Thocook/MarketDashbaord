export default function RankSummary({ items, unit = '$', activeRanks = new Set(), onToggle }) {
  const list = Array.isArray(items) ? items : []
  const hasFilter = activeRanks && activeRanks.size > 0
  return (
    <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
      {list.map((it) => {
        const isOn = activeRanks?.has?.(it.rank)
        const cls = isOn ? 'bg-blue-50 border-blue-300' : hasFilter ? 'bg-slate-100 text-slate-500' : 'bg-white'
        return (
          <button key={it.rank} onClick={() => onToggle?.(it.rank)} className={`text-left rounded-md border p-3 shadow-sm transition ${cls}`}>
            <div className="text-xs uppercase tracking-wide">Rank #{it.rank}</div>
            <div className="mt-1 text-lg font-semibold">{fmtMoney(it.avg, unit)}</div>
            <div className="text-[11px]">n={it.count}</div>
          </button>
        )
      })}
    </div>
  )
}

function fmtMoney(v, unit) {
  return typeof v === 'number' && isFinite(v) ? `${unit}${v.toFixed(2)}` : '—'
}
