import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { pca2d } from "../lib/pca";
import { getCategory, CATEGORY_RULES, OTHER_COLOR } from "../lib/categories";

const TRUST_NUM = { strong: 85, consistent: 65, uncertain: 42, weak: 20 };

function stableHash(str) {
  let h = 2166136261;
  for (let i = 0; i < (str || "").length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 9973) / 9973;
}

function scoreVector(s) {
  const sc = s.scores || {};
  const trust = sc.trust ?? TRUST_NUM[s.trust_label] ?? 50;
  const nh = stableHash(s.name   || String(s.id));
  const mh = stableHash(s.market || s.summary || String(s.id));
  const ch = stableHash((s.name || "") + (s.market || ""));
  return [
    sc.growth          ?? (38 + nh * 44),
    sc.differentiation ?? (32 + mh * 48),
    sc.market_size     ?? (25 + ch * 55),
    trust,
    nh * 100,
    mh * 100,
  ];
}

export default function SemanticMapPanel({ startups = [] }) {
  const [tooltip, setTooltip] = useState(null);
  const navigate = useNavigate();

  const W = 420, H = 300;
  const PAD = { top: 16, right: 16, bottom: 16, left: 16 };
  const PI = 24; // inner padding to keep bubbles off edges
  const CW = W - PAD.left - PAD.right;
  const CH = H - PAD.top - PAD.bottom;

  const points = useMemo(() => {
    if (startups.length < 2) return [];
    try {
      return pca2d(startups.map(scoreVector));
    } catch {
      return startups.map((_, i) => {
        const angle = (i / startups.length) * 2 * Math.PI;
        return [Math.cos(angle), Math.sin(angle)];
      });
    }
  }, [startups]);

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const xMin = xs.length ? Math.min(...xs) : 0;
  const xMax = xs.length ? Math.max(...xs) : 1;
  const yMin = ys.length ? Math.min(...ys) : 0;
  const yMax = ys.length ? Math.max(...ys) : 1;
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;
  const toX = (x) => PI + ((x - xMin) / xRange) * (CW - PI * 2);
  const toY = (y) => CH - PI - ((y - yMin) / yRange) * (CH - PI * 2);

  return (
    <div className="bg-navy-900 border border-navy-600 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-full bg-purple-500" />
        <span className="text-sm font-semibold text-white">Semantic Map</span>
        <span className="ml-auto text-xs text-gray-500">{startups.length} companies</span>
      </div>

      {startups.length < 2 ? (
        <div className="flex items-center justify-center h-[240px] text-center">
          <div>
            <p className="text-gray-500 text-sm">Not enough data</p>
            <p className="text-gray-600 text-xs mt-1">Upload at least 2 notes to populate</p>
          </div>
        </div>
      ) : (
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="w-full">
          <g transform={`translate(${PAD.left},${PAD.top})`}>
            <rect x={0} y={0} width={CW} height={CH} fill="#0e1530" rx={4} />

            {startups.map((s, i) => {
              if (!points[i]) return null;
              const x = toX(points[i][0]);
              const y = toY(points[i][1]);
              const { color } = getCategory(s);
              const overall = s.scores?.overall ?? 50;
              const r = 7 + (overall / 100) * 9;
              const isHov = tooltip?.id === s.id;
              const label = s.name.split(" ")[0].slice(0, 5);
              return (
                <g key={s.id} transform={`translate(${x},${y})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setTooltip({ id: s.id, x, y, name: s.name, market: s.market, score: overall, color, category: getCategory(s).name })}
                  onMouseLeave={() => setTooltip(null)}
                  onClick={() => s.id && navigate(`/startup/${s.id}`)}>
                  <circle r={r + (isHov ? 2 : 0)} fill={color} fillOpacity={isHov ? 1 : 0.8}
                    stroke={color} strokeWidth={isHov ? 1.5 : 0} />
                  <text textAnchor="middle" dominantBaseline="central" fill="white"
                    fontSize={Math.max(5, r * 0.52)} fontWeight="700" pointerEvents="none">
                    {label}
                  </text>
                </g>
              );
            })}

            {tooltip && (() => {
              const tx = Math.min(tooltip.x + 10, CW - 120);
              const ty = Math.max(tooltip.y - 18, 2);
              return (
                <g transform={`translate(${tx},${ty})`} pointerEvents="none">
                  <rect x={0} y={0} width={118} height={44} rx={4} fill="#1a2544" stroke="#2a3a6a" strokeWidth={1} />
                  <rect x={0} y={0} width={3} height={44} rx={2} fill={tooltip.color} />
                  <text x={9} y={14} fill="white" fontSize={9} fontWeight="700">{tooltip.name}</text>
                  <text x={9} y={25} fill="#9ca3af" fontSize={7}>{tooltip.market || "—"}</text>
                  <text x={9} y={36} fill={tooltip.color} fontSize={7} fontWeight="600">{tooltip.category} · {Math.round(tooltip.score)}</text>
                </g>
              );
            })()}
          </g>
        </svg>
      )}

      {/* Category legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
        {CATEGORY_RULES.filter(({ name }) => startups.some((s) => getCategory(s).name === name)).map(({ name, color }) => (
          <span key={name} className="flex items-center gap-1 text-[9px] text-gray-500">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
