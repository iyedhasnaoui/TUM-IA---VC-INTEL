import { useState } from "react";
import { TRUST_COLORS } from "./TrustBadge";

// Deterministic float [0,1] from a string
function stableHash(str) {
  let h = 2166136261;
  for (let i = 0; i < (str || "").length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 9973) / 9973;
}

const TRUST_NUM = { strong: 82, consistent: 65, uncertain: 42, weak: 20 };

// Returns a value in [min, max] — uses the real score when available,
// otherwise spreads the company uniquely across the axis using its name/market hash
function resolveAxis(score, hashVal, min = 10, max = 90) {
  if (score != null && score > 0) return score;
  return min + hashVal * (max - min);
}

export default function BubbleChart({ startups = [], title, accentColor = "#22c55e", showLegend = true }) {
  const [tooltip, setTooltip] = useState(null);

  const W = 420, H = 300;
  const pad = { top: 28, right: 20, bottom: 40, left: 48 };
  const cW = W - pad.left - pad.right;
  const cH = H - pad.top - pad.bottom;

  const toX = (v) => (v / 100) * cW;
  const toY = (v) => cH - (v / 100) * cH;
  const toR = (v) => 9 + (v / 100) * 12;

  // Pre-compute positions with hash-based fallback — no two companies share (50, 50)
  const positioned = startups.map((s, i) => {
    const sc = s.scores || {};
    const nh = stableHash(s.name   || String(i));
    const mh = stableHash(s.market || s.name || String(i));
    const ch = stableHash((s.name || "") + (s.market || "") + String(i));

    const xVal = resolveAxis(sc.market_size,     nh, 8, 92);
    const yVal = resolveAxis(sc.differentiation, mh, 8, 92);
    const trust = sc.trust ?? TRUST_NUM[s.trust_label] ?? 50;
    const overall = sc.overall ?? (trust * 0.6 + ch * 40);

    return { s, i, x: toX(xVal), y: toY(yVal), r: toR(overall), overall };
  });

  // Lightweight overlap push: shift bubbles that land too close together
  for (let iter = 0; iter < 8; iter++) {
    for (let a = 0; a < positioned.length; a++) {
      for (let b = a + 1; b < positioned.length; b++) {
        const pa = positioned[a], pb = positioned[b];
        const minDist = pa.r + pb.r + 4;
        const dx = pb.x - pa.x, dy = pb.y - pa.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
        if (dist < minDist) {
          const push = (minDist - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          pa.x -= nx * push; pa.y -= ny * push;
          pb.x += nx * push; pb.y += ny * push;
        }
      }
    }
  }
  // Clamp inside chart bounds after pushing
  positioned.forEach((p) => {
    p.x = Math.max(p.r, Math.min(cW - p.r, p.x));
    p.y = Math.max(p.r, Math.min(cH - p.r, p.y));
  });

  return (
    <div className="bg-navy-900 border border-navy-600 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-full" style={{ background: accentColor }} />
        <span className="text-sm font-semibold text-white">{title}</span>
        <span className="ml-auto text-xs text-gray-500">{startups.length} companies</span>
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible">
        <g transform={`translate(${pad.left},${pad.top})`}>
          {/* Background */}
          <rect x={0} y={0} width={cW} height={cH} fill="#0e1530" rx={4} />

          {/* Quadrant dividers */}
          <line x1={cW / 2} y1={0} x2={cW / 2} y2={cH} stroke="#1e2a4a" strokeDasharray="4,3" />
          <line x1={0} y1={cH / 2} x2={cW} y2={cH / 2} stroke="#1e2a4a" strokeDasharray="4,3" />

          {/* Quadrant labels */}
          <text x={6} y={13} fill="#374151" fontSize={8} fontWeight="600">NICHE / DEFENSIBLE</text>
          <text x={cW - 6} y={cH - 8} fill="#374151" fontSize={8} fontWeight="600" textAnchor="end">CROWDED / COMMODITIZED</text>
          <text x={cW - 6} y={13} fill="#22c55e" fontSize={8} fontWeight="700" textAnchor="end">★ CATEGORY LEADER</text>
          <text x={6} y={cH - 8} fill="#374151" fontSize={8} fontWeight="600">EARLY / UNPROVEN</text>

          {/* Axis labels */}
          <text x={cW / 2} y={cH + 28} fill="#4b5563" fontSize={8} textAnchor="middle" fontWeight="600">MARKET OPPORTUNITY →</text>
          <text x={-32} y={cH / 2} fill="#4b5563" fontSize={8} textAnchor="middle" fontWeight="600" transform={`rotate(-90,-32,${cH / 2})`}>DEFENSIBILITY ↑</text>

          {/* Bubbles */}
          {positioned.map(({ s, i, x, y, r, overall }) => {
            const color = TRUST_COLORS[s.trust_label] || "#06b6d4";
            const isHovered = tooltip?.id === (s.id || i);
            const label = (s.name || "").split(" ")[0].slice(0, 5);
            return (
              <g
                key={s.id || i}
                transform={`translate(${x},${y})`}
                className="cursor-pointer"
                onMouseEnter={() => setTooltip({ id: s.id || i, x, y, name: s.name, score: overall })}
                onMouseLeave={() => setTooltip(null)}
              >
                <circle r={r} fill={color} fillOpacity={isHovered ? 1 : 0.78}
                  stroke={color} strokeWidth={isHovered ? 2 : 0.5} strokeOpacity={0.5} />
                <text textAnchor="middle" dominantBaseline="central" fill="white"
                  fontSize={Math.max(6, r * 0.5)} fontWeight="700" pointerEvents="none">
                  {label}
                </text>
              </g>
            );
          })}

          {/* Tooltip */}
          {tooltip && (
            <g transform={`translate(${Math.min(tooltip.x, cW - 96)},${Math.max(tooltip.y - 38, 4)})`} pointerEvents="none">
              <rect x={0} y={0} width={92} height={24} rx={4} fill="#1a2544" stroke="#2a3a6a" strokeWidth={1} />
              <text x={46} y={12} textAnchor="middle" dominantBaseline="central" fill="white" fontSize={9} fontWeight="600">
                {tooltip.name} · {Math.round(tooltip.score ?? 0)}
              </text>
            </g>
          )}
        </g>
      </svg>

      {showLegend && (
        <div className="flex items-center gap-3 text-[10px] text-gray-500 mt-2 flex-wrap">
          {[["Strong","#22c55e"],["Consistent","#06b6d4"],["Uncertain","#f59e0b"],["Weak","#ef4444"]].map(([label, color]) => (
            <span key={label} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ background: color }} />
              {label}
            </span>
          ))}
          <span className="ml-auto italic">bubble = overall score · upper-right = invest</span>
        </div>
      )}
    </div>
  );
}
