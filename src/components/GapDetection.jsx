import { useState } from "react";
import { discoverOpportunities } from "../lib/claude";

const URGENCY = {
  high:   { label: "Hot now",  bg: "bg-red-900/30",    border: "border-red-700/40",    text: "text-red-400",    dot: "bg-red-400"    },
  medium: { label: "Emerging", bg: "bg-amber-900/20",  border: "border-amber-700/40",  text: "text-amber-400",  dot: "bg-amber-400"  },
  low:    { label: "Watch",    bg: "bg-blue-900/20",   border: "border-blue-700/40",   text: "text-blue-400",   dot: "bg-blue-400"   },
};

function OpportunityCard({ opp, rank }) {
  const u = URGENCY[opp.urgency] || URGENCY.low;
  const multipleHigh = parseFloat((opp.potential_multiple || "5x").split("-").pop()) || 5;
  const barWidth = Math.min(opp.win_probability ?? 50, 100);
  const returnPct = Math.round((multipleHigh - 1) * 100);

  return (
    <div className={`rounded-xl border ${u.border} bg-navy-900 overflow-hidden`}>
      {/* Top band */}
      <div className={`px-5 py-3 ${u.bg} border-b ${u.border} flex items-center justify-between gap-4`}>
        <div className="flex items-center gap-2.5">
          <span className={`w-2 h-2 rounded-full shrink-0 animate-pulse ${u.dot}`} />
          <span className="font-bold text-white text-base">{opp.market}</span>
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${u.bg} ${u.border} ${u.text}`}>
            {u.label}
          </span>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[10px] text-gray-500 uppercase tracking-widest">Potential return</div>
          <div className={`text-2xl font-black leading-tight ${u.text}`}>{opp.potential_multiple || "—"}</div>
        </div>
      </div>

      <div className="px-5 py-4 grid grid-cols-[1fr_auto] gap-6">
        {/* Left: insight */}
        <div className="space-y-3 min-w-0">
          <p className="text-gray-300 text-sm leading-relaxed">{opp.why_now}</p>
          <p className="text-gray-500 text-xs italic">{opp.why_undiscovered}</p>

          {/* Example companies */}
          {opp.example_companies?.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] text-gray-600 uppercase tracking-widest">Players:</span>
              {opp.example_companies.map((c) => (
                <span key={c} className="text-[11px] bg-navy-800 border border-navy-600 text-gray-300 px-2 py-0.5 rounded-full">
                  {c}
                </span>
              ))}
            </div>
          )}

          {/* Win probability bar */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-gray-600 uppercase tracking-widest">Success probability</span>
              <span className={`text-[10px] font-bold ${u.text}`}>{opp.win_probability ?? "—"}%</span>
            </div>
            <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all ${u.dot.replace("bg-", "bg-")}`}
                style={{ width: `${barWidth}%` }} />
            </div>
          </div>
        </div>

        {/* Right: metrics */}
        <div className="shrink-0 flex flex-col gap-3 text-right min-w-[130px]">
          <Metric label="Market size" value={opp.market_size_b ? `$${opp.market_size_b}B` : "—"} />
          <Metric label="CAGR" value={opp.growth_cagr ? `${opp.growth_cagr}%` : "—"} highlight />
          <Metric label="Horizon" value={opp.time_horizon_years ? `${opp.time_horizon_years} yrs` : "—"} />
          <div className="mt-auto pt-2 border-t border-navy-700">
            <div className="text-[9px] text-gray-600 uppercase tracking-widest">10% allocation could yield</div>
            <div className={`text-lg font-black ${u.text}`}>+{returnPct}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, highlight }) {
  return (
    <div>
      <div className="text-[9px] text-gray-600 uppercase tracking-widest">{label}</div>
      <div className={`text-sm font-bold ${highlight ? "text-green-400" : "text-white"}`}>{value}</div>
    </div>
  );
}

export default function GapDetection({ startups = [] }) {
  const [opportunities, setOpportunities] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const coveredMarkets = [...new Set(startups.map((s) => s.market).filter(Boolean))];
      const recentSummaries = startups.slice(0, 10).map((s) => s.summary).filter(Boolean);
      const result = await discoverOpportunities(coveredMarkets, recentSummaries);
      setOpportunities(result);
    } catch (err) {
      setError(err.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Trigger */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-400 text-sm">
            {startups.length > 0
              ? `Based on ${startups.length} notes across ${[...new Set(startups.map((s) => s.market).filter(Boolean))].length} markets`
              : "Upload call notes to unlock opportunity analysis"}
          </p>
        </div>
        <button
          onClick={run}
          disabled={loading || startups.length === 0}
          className="flex items-center gap-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white px-5 py-2.5 rounded-xl transition-colors"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Scanning markets…
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              Find Opportunities
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3 text-red-400 text-sm">{error}</div>
      )}

      {opportunities ? (
        <div className="space-y-4">
          {opportunities.map((opp, i) => (
            <OpportunityCard key={i} opp={opp} rank={i + 1} />
          ))}
        </div>
      ) : !loading && (
        <div className="text-center py-16 border border-dashed border-navy-600 rounded-xl">
          <div className="text-4xl mb-3">📡</div>
          <p className="text-gray-400 font-medium">Discover what you're missing</p>
          <p className="text-gray-600 text-sm mt-1 max-w-sm mx-auto">
            AI scans trending markets and cross-references your deal flow to surface high-return opportunities you haven't seen yet.
          </p>
        </div>
      )}
    </div>
  );
}
