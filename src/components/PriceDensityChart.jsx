import { ResponsiveContainer, ComposedChart, Area, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid, Legend } from 'recharts'

export default function PriceDensityChart({ data, title = 'Price Density', unit = '$' }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-md border bg-white p-6 text-slate-600">No price data</div>
    )
  }
  const minX = Math.min(...data.map((d) => d.x))
  const maxX = Math.max(...data.map((d) => d.x))
  const maxY = Math.max(...data.map((d) => d.y))
  const maxC = Math.max(...data.map((d) => d.cRaw ?? d.c ?? 0))
  // median from counts (cRaw)
  const totalCount = data.reduce((a,d)=> a + (d.cRaw ?? 0), 0)
  let running = 0, median = data[0]?.x ?? 0
  for (const d of data) {
    running += d.cRaw ?? 0
    if (running >= totalCount / 2) { median = d.x; break }
  }

  return (
    <div className="rounded-md border bg-white p-4">
      <div className="mb-2 text-sm font-medium text-slate-700">{title}</div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 40, right: 28, left: 96, bottom: 20 }} barCategoryGap="12%" barGap={0}>
            <defs>
              <linearGradient id="density" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.6} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis type="number" dataKey="x" domain={[minX, maxX]} tickFormatter={(v) => `${unit}${v}`} padding={{ left: 32, right: 32 }}/>
            <YAxis yAxisId="left" domain={[0, maxC]} tickFormatter={(v) => Math.round(v)} tickMargin={10} />
            <YAxis yAxisId="right" orientation="right" domain={[0, maxY]} hide />
            <Tooltip labelFormatter={(label) => `${unit}${label}`}
              formatter={(value, name, entry) => {
                if (entry && entry.dataKey === 'y') {
                  const r = entry?.payload?.r
                  return [typeof r === 'number' ? r.toFixed(2) : '—', 'avg rank']
                }
                return [Math.round(value), 'count']
              }}
            />
            <Legend verticalAlign="top" align="left" height={32} wrapperStyle={{ paddingBottom: 8 }} />
            <ReferenceLine yAxisId="left" x={Number(median.toFixed(2))} stroke="#10b981" strokeWidth={2} strokeDasharray="4 2" label={{ value: `median ${unit}${median.toFixed(2)}`, position: 'top', fill: '#10b981' }} />
            <Bar yAxisId="left" dataKey="cRaw" name="count" fill="#94a3b8" opacity={0.35} />
            <Area yAxisId="right" type="monotone" dot={false} strokeWidth={2} dataKey="y" name="density" stroke="#2563eb" fillOpacity={1} fill="url(#density)" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
