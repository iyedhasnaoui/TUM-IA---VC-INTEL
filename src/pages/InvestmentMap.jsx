import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { discoverMarket, scoreStartup, enrichFromWeb } from "../lib/claude";
import { findSimilarStartups, generateEmbedding, profileToText } from "../lib/embeddings";
import NotesBarChart from "../components/NotesBarChart";
import SemanticMapPanel from "../components/SemanticMapPanel";
import StartupCard from "../components/StartupCard";
import SubScoreFilters from "../components/SubScoreFilters";
import TodoPanel from "../components/TodoPanel";
import LoadingOverlay from "../components/LoadingOverlay";

const SEARCH_STEPS = ["Searching notes…", "Discovering market…", "Scoring companies…", "Building map…"];

import { getCategory } from "../lib/categories";

// Word-overlap similarity between two startup objects (0–100)
function wordSet(s) {
  const text = [s.name, s.market, s.summary, s.business_model].filter(Boolean).join(" ").toLowerCase();
  return new Set((text.match(/\b\w{4,}\b/g) || []));
}
function textSimilarity(a, b) {
  const wa = wordSet(a), wb = wordSet(b);
  const intersection = [...wa].filter((x) => wb.has(x)).length;
  const union = new Set([...wa, ...wb]).size;
  return union > 0 ? Math.round((intersection / union) * 100) : 0;
}

// Merge two arrays by id, keeping the most recent version of each entry
function mergeById(existing, incoming) {
  const map = new Map(existing.map((s) => [s.id, s]));
  incoming.forEach((s) => map.set(s.id, s));
  return [...map.values()];
}

// Deterministic fallback score when Claude scoring fails
function buildFallbackScore(startup) {
  const TRUST_VALS = { strong: 82, consistent: 68, uncertain: 45, weak: 22 };
  const trust = TRUST_VALS[startup.trust_label] ?? 50;
  const overall = Math.round(0.35 * 52 + 0.25 * 52 + 0.20 * 52 + 0.20 * trust);
  return { growth: 52, differentiation: 52, market_size: 52, trust, overall, score_reason: "Estimated from trust profile" };
}

const SORT_NOTES = ["Overall", "Growth", "Trustworthiness", "Differentiation", "Market size"];
const SORT_SUGG = ["Overall", "Growth", "Differentiation", "Market size"];
const TRUST_SCORE = { strong: 95, consistent: 72, uncertain: 45, weak: 18, "high-risk": 18 };

function sortList(list, by) {
  return [...list].sort((a, b) => {
    const sa = a.scores || {}, sb = b.scores || {};
    if (by === "Growth") return (sb.growth ?? 0) - (sa.growth ?? 0);
    if (by === "Differentiation") return (sb.differentiation ?? 0) - (sa.differentiation ?? 0);
    if (by === "Market size") return (sb.market_size ?? 0) - (sa.market_size ?? 0);
    if (by === "Trustworthiness") return (TRUST_SCORE[b.trust_label] ?? 0) - (TRUST_SCORE[a.trust_label] ?? 0);
    return (sb.overall ?? 0) - (sa.overall ?? 0);
  });
}

function passesFilter(startup, filters) {
  const sc = startup.scores || {};
  if ((sc.growth ?? 0) < filters.growth) return false;
  if ((sc.differentiation ?? 0) < filters.differentiation) return false;
  if ((sc.market_size ?? 0) < filters.market_size) return false;
  if ((TRUST_SCORE[startup.trust_label] ?? 0) < filters.trust && startup.source === "notes") return false;
  return true;
}

function SortPills({ options, active, onChange }) {
  return (
    <div className="flex gap-1 flex-wrap">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)}
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all ${
            active === o ? "bg-cyan-900/40 text-cyan-300 border-cyan-700/60" : "text-gray-500 border-navy-600 hover:text-gray-300"
          }`}>
          {o}
        </button>
      ))}
    </div>
  );
}

export default function InvestmentMap({ onStats }) {
  const navigate = useNavigate();
  const [allNotes, setAllNotes] = useState([]);
  // Accumulated across all searches — new searches merge in, never replace
  const [fromNotes, setFromNotes] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]); // query strings
  const [todos, setTodos] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [sortNotes, setSortNotes] = useState("Overall");
  const [sortSugg, setSortSugg] = useState("Overall");
  const [filters, setFilters] = useState({ growth: 0, trust: 0, differentiation: 0, market_size: 0 });

  useEffect(() => {
    supabase.from("startups").select("*").order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setAllNotes(data.filter((s) => s.source === "notes")); });
    supabase.from("todos").select("*").order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setTodos(data); });
  }, []);

  useEffect(() => {
    const avgScore = allNotes.length
      ? Math.round(allNotes.reduce((a, s) => a + (s.scores?.overall ?? 0), 0) / allNotes.length)
      : 0;
    const markets = {};
    allNotes.forEach((s) => {
      if (s.market) markets[s.market] = (markets[s.market] || []).concat(s.scores?.overall ?? 0);
    });
    let hotSector = null, best = -1;
    Object.entries(markets).forEach(([name, scores]) => {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      if (avg > best) { best = avg; hotSector = { name, score: Math.round(avg) }; }
    });
    onStats?.({ tracked: allNotes.length, suggested: suggested.length, avgScore, hotSector });
  }, [allNotes, suggested]);

  function clearMap() {
    setFromNotes([]);
    setSuggested([]);
    setSearchHistory([]);
    setHasSearched(false);
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setLoading(true);
    setStep(0);

    try {
      // Find or create anchor startup
      const { data: textMatches } = await supabase.from("startups").select("*").ilike("name", `%${query.trim()}%`).limit(1);
      let anchor = textMatches?.[0] || null;

      if (!anchor) {
        const profile = await enrichFromWeb(query.trim());
        const { data: newStartup } = await supabase.from("startups")
          .insert({ ...profile, source: "suggested", scores: {} }).select().single();
        anchor = newStartup || { ...profile, id: null, source: "suggested", scores: {} };
      }
      setStep(1);

      const discovered = await discoverMarket(anchor.name, anchor.market, anchor.summary);
      setStep(2);

      const notesResults = [];
      const suggestedResults = [];

      // Cross-reference discovered companies against notes
      for (const company of discovered) {
        const { data: match } = await supabase.from("startups").select("*").ilike("name", `%${company.name}%`).limit(1);
        if (match?.[0]) {
          notesResults.push(match[0]);
        } else {
          suggestedResults.push({
            id: `sug-${company.name}`,
            name: company.name,
            summary: company.description,
            market: anchor.market,
            source: "suggested",
            scores: {
              growth: company.growth,
              differentiation: company.differentiation,
              market_size: company.market_size === "large" ? 80 : company.market_size === "mid" ? 52 : 28,
              overall: Math.round((company.growth + company.differentiation) / 2),
            },
          });
        }
      }

      // Always include anchor if from notes — marked as 100% exact match
      if (anchor.source === "notes" && !notesResults.some((s) => s.id === anchor.id)) {
        notesResults.unshift({ ...anchor, _similarity: 100 });
      } else if (anchor.source === "notes") {
        const idx = notesResults.findIndex((s) => s.id === anchor.id);
        if (idx !== -1) notesResults[idx] = { ...notesResults[idx], _similarity: 100 };
      }

      // Rank ALL remaining notes by similarity — same-category gets a +30 bonus, no threshold cutoff
      const anchorCategory = getCategory(anchor).name;
      const ranked = allNotes
        .filter((s) => !notesResults.some((r) => r.id === s.id))
        .map((s) => {
          const base = textSimilarity(anchor, s);
          const categoryBonus = getCategory(s).name === anchorCategory ? 30 : 0;
          return { ...s, _similarity: Math.min(99, base + categoryBonus) };
        })
        .sort((a, b) => b._similarity - a._similarity);
      // Always push the top 3 most similar — guarantees results even for low overlap
      notesResults.push(...ranked.slice(0, 3));

      // Generate anchor embedding for calibrator lookup (best-effort, non-blocking)
      const anchorEmbedding = await generateEmbedding(profileToText(anchor));

      setStep(3);

      // Score any notes company that lacks an overall score
      const rawCalibrators = await findSimilarStartups(anchorEmbedding, 3);
      const calibrators = rawCalibrators.filter((s) => s.scores?.overall != null);

      for (let i = 0; i < notesResults.length; i++) {
        const s = notesResults[i];
        if (!s.scores?.overall) {
          let scored = null;
          try {
            const result = await scoreStartup(s, calibrators);
            const overall = Math.round(result.overall);
            if (overall > 0 && !isNaN(overall)) scored = result;
          } catch (err) {
            console.warn("Scoring failed for", s.name, err.message);
          }
          if (!scored) scored = buildFallbackScore(s);

          const newScores = {
            growth: Math.round(scored.growth),
            differentiation: Math.round(scored.differentiation),
            market_size: Math.round(scored.market_size),
            overall: Math.round(scored.overall),
            trust: s.scores?.trust,
          };
          notesResults[i] = { ...s, scores: newScores };
          if (s.id) await supabase.from("startups").update({ scores: newScores }).eq("id", s.id);
        }
      }

      // Accumulate: merge new results with everything already on the map
      setFromNotes((prev) => mergeById(prev, notesResults));
      setSuggested((prev) => mergeById(prev, suggestedResults));
      setSearchHistory((prev) => [...new Set([...prev, query.trim()])]);
      setHasSearched(true);
    } catch (err) {
      console.error(err);
      setError(err.message || "Search failed");
    } finally {
      setLoading(false);
    }
  }

  const displayNotes = useMemo(() => sortList(fromNotes.filter((s) => passesFilter(s, filters)), sortNotes), [fromNotes, filters, sortNotes]);
  const displaySugg = useMemo(() => sortList(suggested.filter((s) => passesFilter(s, filters)), sortSugg), [suggested, filters, sortSugg]);

  const topPick = useMemo(() => {
    return [...fromNotes, ...allNotes].sort((a, b) => (b.scores?.overall ?? 0) - (a.scores?.overall ?? 0))[0] || null;
  }, [fromNotes, allNotes]);

  const showMap = hasSearched || allNotes.length > 0;

  return (
    <div className="max-w-[1400px] mx-auto px-5 py-6 space-y-6">
      {loading && <LoadingOverlay steps={SEARCH_STEPS} currentStep={step} />}

      {/* Hero */}
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="text-xs text-cyan-500 font-semibold uppercase tracking-widest mb-1">AI-DRIVEN INVESTMENT INTELLIGENCE</p>
          <h1 className="text-3xl font-bold text-white leading-tight">
            Encode every meeting<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-green-400 italic">into a market map</span>
          </h1>
          <p className="text-gray-500 text-sm mt-2 max-w-lg">
            Notes are encoded into structured signals. The left map shows what you've already met. The right surfaces companies the AI thinks you should explore next.
          </p>
        </div>
        {topPick && (
          <div className="shrink-0 bg-navy-900 border border-navy-600 rounded-xl p-4 min-w-[180px]">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Top pick from your notes</p>
            <p className="font-bold text-white">{topPick.name}</p>
            <p className="text-xs text-gray-400">{topPick.market} · score {Math.round(topPick.scores?.overall ?? 0)}</p>
          </div>
        )}
      </div>

      {/* Search + history */}
      <div className="space-y-2">
        <form onSubmit={handleSearch} className="flex gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any startup to build its competitive market map…"
            className="flex-1 bg-navy-900 border border-navy-600 rounded-xl px-4 py-2.5 text-sm text-gray-200 placeholder:text-gray-600 focus:outline-none focus:border-cyan-700 transition-colors"
          />
          <button type="submit" disabled={!query.trim() || loading}
            className="bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors">
            Discover
          </button>
          {hasSearched && (
            <button type="button" onClick={clearMap}
              className="text-xs text-gray-500 hover:text-red-400 border border-navy-600 hover:border-red-800/50 px-4 py-2.5 rounded-xl transition-colors">
              Clear map
            </button>
          )}
        </form>

        {/* Recent search history pills */}
        {searchHistory.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-gray-600 uppercase tracking-widest">Mapped:</span>
            {searchHistory.map((q) => (
              <span key={q} className="text-[11px] bg-cyan-900/20 text-cyan-400 border border-cyan-800/40 px-2.5 py-0.5 rounded-full">
                {q}
              </span>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3 text-red-400 text-sm">{error}</div>
      )}

      {/* Top charts — bar chart of notes on left, semantic map on right (always visible) */}
      {showMap && (
        <div className="grid grid-cols-2 gap-4">
          <NotesBarChart
            startups={hasSearched ? displayNotes : allNotes}
            title="From your notes"
            accentColor="#22c55e"
          />
          <SemanticMapPanel startups={allNotes} />
        </div>
      )}

      {/* Lists + filters */}
      {hasSearched && (
        <div className="grid grid-cols-[1fr_1fr_280px] gap-4 items-start">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              <h2 className="text-sm font-semibold text-green-400">From your notes</h2>
              <span className="text-gray-600 text-xs">({displayNotes.length})</span>
              <div className="ml-auto"><SortPills options={SORT_NOTES} active={sortNotes} onChange={setSortNotes} /></div>
            </div>
            {displayNotes.length === 0 ? (
              <div className="border border-dashed border-green-900/40 rounded-xl p-8 text-center">
                <p className="text-gray-500 text-sm">No matches in your notes.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {displayNotes.map((s, i) => (
                  <StartupCard key={s.id} startup={s} rank={i + 1} fromNotes matchScore={s._similarity} onClick={() => s.id && !s.id.startsWith("sug") && navigate(`/startup/${s.id}`)} />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <h2 className="text-sm font-semibold text-amber-400">Suggested companies</h2>
              <span className="text-gray-600 text-xs">({displaySugg.length})</span>
              <div className="ml-auto"><SortPills options={SORT_SUGG} active={sortSugg} onChange={setSortSugg} /></div>
            </div>
            {displaySugg.length === 0 ? (
              <div className="border border-dashed border-amber-900/30 rounded-xl p-8 text-center">
                <p className="text-gray-500 text-sm">All discovered companies are in your notes.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {displaySugg.map((s, i) => (
                  <StartupCard key={s.id} startup={s} rank={i + 1} fromNotes={false} onClick={null} />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <SubScoreFilters filters={filters} onChange={setFilters} />
            <TodoPanel todos={todos} onUpdate={setTodos} />
          </div>
        </div>
      )}

      {/* Bottom recommendation */}
      {hasSearched && displaySugg.length > 0 && (() => {
        const top = sortList(displaySugg, "Overall")[0];
        const topScore = Math.round(top?.scores?.overall ?? 0);
        const allScores = [...displayNotes, ...displaySugg].map((s) => s.scores?.overall ?? 0);
        const poolAvg = allScores.length ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 50;
        const diff = topScore - poolAvg;
        return (
          <div className="bg-navy-900 border border-navy-600 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Best place to deploy capital · Live market signal</p>
              <p className="text-xl font-bold text-green-400">{top.name} · <span className="text-gray-400 text-sm font-normal">{top.market || "Market"}</span></p>
              <p className="text-xs text-gray-500 mt-0.5">conviction-weighted score {topScore} ({diff >= 0 ? "+" : ""}{diff}% vs. pool avg)</p>
            </div>
            <div className="text-right bg-green-900/30 border border-green-800/40 rounded-xl px-5 py-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-widest">Suggested allocation</p>
              <p className="text-2xl font-bold text-green-400">{Math.min(Math.round((topScore / 100) * 25), 30)}%</p>
              <p className="text-[10px] text-gray-500">of new ticket</p>
            </div>
          </div>
        );
      })()}

      <p className="text-center text-xs text-gray-700 pb-4">
        Encoded from Granola · scores update with every new meeting transcript
      </p>
    </div>
  );
}
