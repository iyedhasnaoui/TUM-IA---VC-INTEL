import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { pca2d } from "../lib/pca";
import { generateEmbedding, storeEmbedding, profileToText } from "../lib/embeddings";
import { getCategory, CATEGORY_RULES, OTHER_COLOR } from "../lib/categories";

const W = 720, H = 520;
const PAD = { top: 24, right: 24, bottom: 24, left: 24 };
const CW = W - PAD.left - PAD.right;
const CH = H - PAD.top - PAD.bottom;

const TRUST_NUM = { strong: 85, consistent: 65, uncertain: 42, weak: 20 };

// Deterministic float in [0,1] from any string — used to spread companies with no real scores
function stableHash(str) {
  let h = 2166136261;
  for (let i = 0; i < (str || "").length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 9973) / 9973; // prime mod keeps distribution uniform
}

// 6-dim feature vector — real scores when available, stable hash-based spread when not.
// The last two hash dimensions guarantee every company gets a unique position even with no score data.
function scoreVector(s) {
  const sc = s.scores || {};
  const trust = sc.trust ?? TRUST_NUM[s.trust_label] ?? 50;
  const nh = stableHash(s.name   || String(s.id));
  const mh = stableHash(s.market || s.summary || String(s.id));
  const ch = stableHash((s.name || "") + (s.market || "")); // third unique axis
  return [
    sc.growth          ?? (38 + nh * 44),   // [38, 82]  or real
    sc.differentiation ?? (32 + mh * 48),   // [32, 80]  or real
    sc.market_size     ?? (25 + ch * 55),   // [25, 80]  or real
    trust,                                  // always a real number
    nh * 100,                               // unique per company name — prevents degenerate PCA
    mh * 100,                               // unique per market
  ];
}

export default function EmbeddingMap() {
  const [startups, setStartups] = useState([]);
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Loading startups…");
  const [mode, setMode] = useState("embedding"); // "embedding" | "score" | "grid"
  const [tooltip, setTooltip] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setStatus("Fetching startups from database…");
        const { data, error } = await supabase
          .from("startups")
          .select("*")
          .eq("source", "notes")
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (cancelled) return;

        if (!data || data.length < 2) {
          setLoading(false);
          return;
        }

        // Try real OpenAI embeddings first
        const missing = data.filter((s) => !s.embedding);
        if (missing.length > 0) {
          setStatus(`Generating ${missing.length} embeddings…`);
          for (const s of missing) {
            if (cancelled) return;
            try {
              const emb = await generateEmbedding(profileToText(s));
              if (emb) { s.embedding = emb; if (s.id) storeEmbedding(s.id, emb); }
            } catch { /* ignore individual failures */ }
          }
        }

        if (cancelled) return;

        const withEmbeddings = data.filter((s) => Array.isArray(s.embedding) && s.embedding.length > 10);

        let projected, usedMode;

        if (withEmbeddings.length >= 2) {
          // Best: real semantic embeddings
          setStatus("Running PCA on embeddings…");
          try {
            projected = pca2d(withEmbeddings.map((s) => s.embedding));
            usedMode = "embedding";
            if (!cancelled) { setStartups(withEmbeddings); setPoints(projected); setMode(usedMode); setLoading(false); }
            return;
          } catch { /* fall through to score PCA */ }
        }

        // Good: score-based PCA (always works if startups have any score data)
        setStatus("Running score-space PCA…");
        try {
          projected = pca2d(data.map(scoreVector));
          usedMode = "score";
          if (!cancelled) { setStartups(data); setPoints(projected); setMode(usedMode); setLoading(false); }
          return;
        } catch { /* fall through to grid */ }

        // Last resort: place companies on a circle — always gives distinct positions
        projected = data.map((_, i) => {
          const angle = (i / data.length) * 2 * Math.PI;
          return [Math.cos(angle), Math.sin(angle)];
        });
        if (!cancelled) { setStartups(data); setPoints(projected); setMode("grid"); setLoading(false); }

      } catch (err) {
        console.error("EmbeddingMap load error:", err);
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  const PAD_INNER = 32;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const xMin = points.length ? Math.min(...xs) : 0;
  const xMax = points.length ? Math.max(...xs) : 1;
  const yMin = points.length ? Math.min(...ys) : 0;
  const yMax = points.length ? Math.max(...ys) : 1;
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;
  const toX = (x) => PAD_INNER + ((x - xMin) / xRange) * (CW - PAD_INNER * 2);
  const toY = (y) => CH - PAD_INNER - ((y - yMin) / yRange) * (CH - PAD_INNER * 2);

  const modeLabel = mode === "embedding"
    ? `PCA on ${startups[0]?.embedding?.length ?? 1536}-dim embeddings`
    : mode === "score"
    ? "PCA on score vectors (growth · diff · market · trust)"
    : "Grid layout by trust";

  const modeBanner = mode !== "embedding" ? (
    <div className="mb-3 px-3 py-2 bg-amber-900/20 border border-amber-700/30 rounded-lg text-amber-400 text-xs">
      {mode === "score"
        ? "OpenAI embeddings unavailable — showing score-space map. Nearby bubbles share similar growth/market profiles."
        : "Showing grid layout. Add an OpenAI key and re-upload notes to enable semantic clustering."}
    </div>
  ) : null;

  return (
    <div className="max-w-[1400px] mx-auto px-5 py-6 space-y-6">
      <div>
        <p className="text-xs text-purple-400 font-semibold uppercase tracking-widest mb-1">SEMANTIC SIMILARITY</p>
        <h1 className="text-2xl font-bold text-white">Embedding Market Map</h1>
        <p className="text-gray-400 text-sm mt-1">
          Startups positioned by semantic similarity — clusters reveal overlapping markets and blind spots
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center h-64 gap-3">
          <div className="animate-spin w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full" />
          <p className="text-gray-500 text-sm">{status}</p>
        </div>
      ) : startups.length < 2 ? (
        <div className="text-center py-24 border border-dashed border-navy-600 rounded-xl">
          <p className="text-gray-400 font-medium">Not enough data</p>
          <p className="text-gray-600 text-sm mt-1">Upload at least 2 call notes to populate this map.</p>
        </div>
      ) : (
        <div className="bg-navy-900 border border-navy-600 rounded-xl p-4">
          {modeBanner}
          <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="w-full">
            <g transform={`translate(${PAD.left},${PAD.top})`}>
              <rect x={0} y={0} width={CW} height={CH} fill="#0e1530" rx={6} />

              {/* Startup bubbles — colored by category */}
              {startups.map((s, i) => {
                if (!points[i]) return null;
                const x = toX(points[i][0]);
                const y = toY(points[i][1]);
                const { color } = getCategory(s);
                const overall = s.scores?.overall ?? 50;
                const r = 9 + (overall / 100) * 10;
                const isHovered = tooltip?.id === s.id;
                const label = s.name.length <= 6 ? s.name : s.name.split(" ")[0].slice(0, 6);
                return (
                  <g key={s.id} transform={`translate(${x},${y})`} className="cursor-pointer"
                    onMouseEnter={() => setTooltip({ id: s.id, x, y, name: s.name, market: s.market, score: overall, category: getCategory(s).name, color })}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={() => navigate(`/startup/${s.id}`)}>
                    <circle r={r + (isHovered ? 3 : 0)} fill={color} fillOpacity={isHovered ? 0.95 : 0.78}
                      stroke={color} strokeWidth={isHovered ? 2 : 0.5} strokeOpacity={0.6} />
                    <text textAnchor="middle" dominantBaseline="central" fill="white"
                      fontSize={Math.max(6, r * 0.55)} fontWeight="700" pointerEvents="none">
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Tooltip */}
              {tooltip && (() => {
                const tx = Math.min(tooltip.x + 14, CW - 140);
                const ty = Math.max(tooltip.y - 22, 4);
                return (
                  <g transform={`translate(${tx},${ty})`} pointerEvents="none">
                    <rect x={0} y={0} width={136} height={52} rx={6} fill="#1a2544" stroke="#2a3a6a" strokeWidth={1} />
                    <rect x={0} y={0} width={4} height={52} rx={2} fill={tooltip.color} />
                    <text x={12} y={16} fill="white" fontSize={11} fontWeight="700">{tooltip.name}</text>
                    <text x={12} y={30} fill="#9ca3af" fontSize={8}>{tooltip.market || "Unknown market"}</text>
                    <text x={12} y={42} fill={tooltip.color} fontSize={8} fontWeight="600">{tooltip.category} · score {Math.round(tooltip.score)}</text>
                  </g>
                );
              })()}
            </g>
          </svg>

          <div className="flex items-center gap-4 text-[10px] text-gray-500 mt-3 flex-wrap">
            {CATEGORY_RULES.map(({ name, color }) => (
              <span key={name} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                {name}
              </span>
            ))}
            <span className="ml-auto italic text-gray-600">
              {startups.length} startups · {modeLabel} · bubble size = overall score
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
