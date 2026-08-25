const FILTERS = [
  { key: "growth",         label: "Growth",          color: "#22c55e" },
  { key: "trust",          label: "Trustworthiness", color: "#06b6d4" },
  { key: "differentiation",label: "Differentiation", color: "#f59e0b" },
  { key: "market_size",    label: "Market size",      color: "#a855f7" },
];

export default function SubScoreFilters({ filters, onChange }) {
  return (
    <div className="bg-navy-900 border border-navy-600 rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white">Subscore filters</h3>
        <button
          onClick={() => onChange({ growth: 0, trust: 0, differentiation: 0, market_size: 0 })}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
        >
          Reset
        </button>
      </div>
      <div className="space-y-4">
        {FILTERS.map(({ key, label, color }) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                <span className="text-xs text-gray-300">{label}</span>
              </div>
              <span className="text-xs text-gray-500 font-mono">≥ {filters[key] ?? 0}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={filters[key] ?? 0}
              onChange={(e) => onChange({ ...filters, [key]: Number(e.target.value) })}
              className="w-full h-1 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, ${color} 0%, ${color} ${filters[key] ?? 0}%, #1e2a4a ${filters[key] ?? 0}%, #1e2a4a 100%)`,
                accentColor: color,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
