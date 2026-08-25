import { useState } from "react";
import { TRUST_COLORS } from "./TrustBadge";
import { useNavigate } from "react-router-dom";

export default function NotesBarChart({ startups = [], title, accentColor = "#22c55e" }) {
  const [hovered, setHovered] = useState(null);
  const navigate = useNavigate();

  const W = 420, H = 300;
  const pad = { top: 28, right: 20, bottom: 72, left: 44 };
  const cW = W - pad.left - pad.right;
  const cH = H - pad.top - pad.bottom;

  // Sort by overall score descending
  const sorted = [...startups].sort((a, b) => (b.scores?.overall ?? 0) - (a.scores?.overall ?? 0));

  const barW = sorted.length > 0 ? Math.max(14, (cW / sorted.length) * 0.62) : 20;
  const gap = sorted.length > 0 ? cW / sorted.length : cW;

  // Y-axis ticks at 0, 25, 50, 75, 100
  const ticks = [0, 25, 50, 75, 100];

  return (
    <div className="bg-navy-900 border border-navy-600 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-full" style={{ background: accentColor }} />
        <span className="text-sm font-semibold text-white">{title}</span>
        <span className="ml-auto text-xs text-gray-500">{startups.length} companies</span>
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="w-full">
        <g transform={`translate(${pad.left},${pad.top})`}>

          {/* Background */}
          <rect x={0} y={0} width={cW} height={cH} fill="#0e1530" rx={4} />

          {/* Horizontal grid lines + Y-axis labels */}
          {ticks.map((t) => {
            const y = cH - (t / 100) * cH;
            return (
              <g key={t}>
                <line x1={0} y1={y} x2={cW} y2={y}
                  stroke={t === 0 ? "#2a3a6a" : "#1a2240"}
                  strokeWidth={t === 0 ? 1.5 : 1}
                  strokeDasharray={t === 0 ? "none" : "3,3"} />
                <text x={-6} y={y} textAnchor="end" dominantBaseline="middle"
                  fill="#4b5563" fontSize={8} fontWeight="500">{t}</text>
              </g>
            );
          })}

          {/* 50-line label */}
          <text x={cW + 4} y={cH * 0.5} dominantBaseline="middle" fill="#4b5563" fontSize={7}>avg</text>

          {/* Bars */}
          {sorted.map((s, i) => {
            const score = s.scores?.overall ?? 0;
            const barH = Math.max(2, (score / 100) * cH);
            const cx = gap * i + gap / 2;
            const color = TRUST_COLORS[s.trust_label] || "#06b6d4";
            const isHov = hovered === i;
            const matchScore = s._similarity;
            const shortName = s.name.length <= 8 ? s.name : s.name.split(" ")[0].slice(0, 8);

            return (
              <g key={s.id || i}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => s.id && !String(s.id).startsWith("sug") && navigate(`/startup/${s.id}`)}>

                {/* Bar */}
                <rect
                  x={cx - barW / 2}
                  y={cH - barH}
                  width={barW}
                  height={barH}
                  rx={3}
                  fill={color}
                  fillOpacity={isHov ? 1 : 0.75}
                />

                {/* Score label on top of bar */}
                <text
                  x={cx}
                  y={cH - barH - 5}
                  textAnchor="middle"
                  fill={isHov ? "white" : "#9ca3af"}
                  fontSize={9}
                  fontWeight="700">
                  {Math.round(score)}
                </text>

                {/* Company name below X axis — rotated */}
                <text
                  x={cx}
                  y={cH + 8}
                  textAnchor="end"
                  fill={isHov ? "white" : "#6b7280"}
                  fontSize={9}
                  fontWeight={isHov ? "700" : "500"}
                  transform={`rotate(-38, ${cx}, ${cH + 8})`}>
                  {shortName}
                </text>

                {/* Match badge */}
                {matchScore != null && (
                  <text x={cx} y={cH + 52} textAnchor="middle"
                    fill={matchScore === 100 ? "#22c55e" : "#06b6d4"} fontSize={7} fontWeight="600">
                    {matchScore === 100 ? "exact" : `${matchScore}%`}
                  </text>
                )}

                {/* Hover tooltip */}
                {isHov && (
                  <g transform={`translate(${Math.min(cx - 44, cW - 92)}, ${Math.max(cH - barH - 38, 2)})`}
                    pointerEvents="none">
                    <rect x={0} y={0} width={92} height={30} rx={4} fill="#1a2544" stroke="#2a3a6a" strokeWidth={1} />
                    <text x={46} y={11} textAnchor="middle" fill="white" fontSize={9} fontWeight="700">{s.name}</text>
                    <text x={46} y={22} textAnchor="middle" fill="#9ca3af" fontSize={8}>{s.market || "—"}</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Y-axis label */}
          <text x={-32} y={cH / 2} fill="#4b5563" fontSize={8} textAnchor="middle" fontWeight="600"
            transform={`rotate(-90,-32,${cH / 2})`}>SCORE ↑</text>

          {/* X-axis baseline */}
          <line x1={0} y1={cH} x2={cW} y2={cH} stroke="#2a3a6a" strokeWidth={1.5} />
        </g>
      </svg>
    </div>
  );
}
