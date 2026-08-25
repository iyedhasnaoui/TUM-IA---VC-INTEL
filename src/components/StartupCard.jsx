import TrustBadge from "./TrustBadge";

function Avatar({ name }) {
  const initials = (name || "?").split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const hue = (name || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
      style={{ background: `hsl(${hue},50%,35%)` }}>
      {initials}
    </div>
  );
}

function MiniBar({ value, color }) {
  const pct = Math.round(value ?? 0);
  const colors = { green: "bg-green-500", cyan: "bg-cyan-500", amber: "bg-amber-500", purple: "bg-purple-500" };
  return (
    <div className="flex-1 h-0.5 bg-navy-700 rounded-full overflow-hidden">
      <div className={`h-full rounded-full ${colors[color]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function StartupCard({ startup, rank, fromNotes, onClick, matchScore }) {
  const sc = startup.scores || {};
  const overall = Math.round(sc.overall ?? 0);

  return (
    <div
      onClick={onClick}
      className={`group flex flex-col gap-2 p-3 rounded-xl border transition-all ${onClick ? "cursor-pointer" : ""} bg-navy-900 border-navy-600 hover:border-navy-500`}
    >
      <div className="flex items-start gap-2.5">
        {rank != null && <span className="text-gray-600 text-xs font-mono w-4 shrink-0 mt-1">{rank}</span>}
        <Avatar name={startup.name} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-white text-sm group-hover:text-cyan-300 transition-colors truncate">{startup.name}</span>
            {fromNotes && startup.trust_label && <TrustBadge label={startup.trust_label} />}
            {matchScore != null && (
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                matchScore === 100
                  ? "bg-green-900/40 text-green-300 border-green-700/50"
                  : matchScore >= 50
                  ? "bg-cyan-900/30 text-cyan-400 border-cyan-700/40"
                  : "bg-navy-700 text-gray-400 border-navy-600"
              }`}>
                {matchScore === 100 ? "exact match" : `${matchScore}% similar`}
              </span>
            )}
          </div>
          <p className="text-gray-500 text-xs mt-0.5 line-clamp-1">{startup.summary || startup.description}</p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-bold text-white leading-none">{overall}</div>
          <div className="text-[10px] text-gray-600 uppercase tracking-wide">overall</div>
        </div>
      </div>

      {/* Score bars */}
      <div className="grid grid-cols-4 gap-x-2 gap-y-1 pt-1 border-t border-navy-700">
        {[
          { key: "growth", label: "GROWTH", color: "green", val: sc.growth },
          { key: "trust", label: "TRUST", color: "cyan", val: fromNotes ? (sc.trust ?? (startup.trust_label === "strong" ? 90 : startup.trust_label === "consistent" ? 70 : startup.trust_label === "uncertain" ? 45 : 20)) : null },
          { key: "differentiation", label: "DIFF", color: "amber", val: sc.differentiation },
          { key: "market_size", label: "MARKET", color: "purple", val: sc.market_size },
        ].map(({ key, label, color, val }) => (
          <div key={key} className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-gray-600 uppercase tracking-wide">{label}</span>
              <span className="text-[9px] text-gray-400 font-mono">{val != null ? Math.round(val) : "—"}</span>
            </div>
            <MiniBar value={val ?? 0} color={color} />
          </div>
        ))}
      </div>

      {!fromNotes && (
        <p className="text-[11px] text-gray-600 italic">No notes yet — click to explore</p>
      )}
    </div>
  );
}
