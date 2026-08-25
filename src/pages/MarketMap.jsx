import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { enrichFromWeb, discoverMarket, scoreStartup } from "../lib/claude";
import { findSimilarStartups } from "../lib/embeddings";
import StartupCard from "../components/StartupCard";
import LoadingOverlay from "../components/LoadingOverlay";

const SEARCH_STEPS = [
  "Searching your notes…",
  "Discovering market landscape…",
  "Scoring companies…",
  "Building market map…",
];

const SORT_OPTIONS_NOTES = ["Overall", "Growth", "Differentiation", "Market size", "Trustworthiness"];
const SORT_OPTIONS_SUGGESTED = ["Overall", "Growth", "Differentiation", "Market size"];

const TRUST_SCORE = { consistent: 90, uncertain: 50, "high-risk": 20 };

function sortStartups(list, sortBy) {
  return [...list].sort((a, b) => {
    const sa = a.scores || {};
    const sb = b.scores || {};
    switch (sortBy) {
      case "Growth": return (sb.growth ?? 0) - (sa.growth ?? 0);
      case "Differentiation": return (sb.differentiation ?? 0) - (sa.differentiation ?? 0);
      case "Market size": return (sb.market_size ?? 0) - (sa.market_size ?? 0);
      case "Trustworthiness": return (TRUST_SCORE[sb.trust_label] ?? 0) - (TRUST_SCORE[sa.trust_label] ?? 0);
      default: return (sb.scores?.overall ?? 0) - (sa.scores?.overall ?? 0);
    }
  });
}

function SortPills({ options, active, onChange }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-all border ${
            active === opt
              ? "bg-purple-600/30 text-purple-300 border-purple-600/50"
              : "text-gray-500 border-gray-700 hover:text-gray-300 hover:border-gray-600"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function MarketMap() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [fromNotes, setFromNotes] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState(null);
  const [sortNotes, setSortNotes] = useState("Overall");
  const [sortSuggested, setSortSuggested] = useState("Overall");
  const navigate = useNavigate();

  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;

    setError(null);
    setLoading(true);
    setCurrentStep(0);
    setFromNotes([]);
    setSuggested([]);
    setHasSearched(false);

    try {
      // Step 1: search Supabase
      const { data: textMatches } = await supabase
        .from("startups")
        .select("*")
        .ilike("name", `%${query.trim()}%`)
        .limit(1);

      let anchor = textMatches?.[0] || null;

      // If not found, enrich from web (Call 4)
      if (!anchor) {
        const profile = await enrichFromWeb(query.trim());

        const { data: newStartup } = await supabase
          .from("startups")
          .insert({ ...profile, source: "suggested", scores: {} })
          .select()
          .single();

        anchor = newStartup || { ...profile, id: null, source: "suggested", scores: {} };
      }

      setCurrentStep(1);

      // Step 2: market discovery (Call 5)
      const discovered = await discoverMarket(anchor.name, anchor.market, anchor.summary);
      setCurrentStep(2);

      // Cross-check discovered companies against Supabase
      const notesResults = [];
      const suggestedResults = [];

      for (const company of discovered) {
        const { data: match } = await supabase
          .from("startups")
          .select("*")
          .ilike("name", `%${company.name}%`)
          .limit(1);

        if (match?.[0]) {
          notesResults.push(match[0]);
        } else {
          suggestedResults.push({
            id: `suggested-${company.name}`,
            name: company.name,
            summary: company.description,
            market: anchor.market,
            source: "suggested",
            scores: {
              growth: company.growth,
              differentiation: company.differentiation,
              market_size: company.market_size === "large" ? 80 : company.market_size === "mid" ? 50 : 25,
              overall: Math.round((company.growth + company.differentiation) / 2),
            },
          });
        }
      }

      // Also include the anchor if it came from notes
      if (anchor.source === "notes") {
        const alreadyIn = notesResults.some((s) => s.id === anchor.id);
        if (!alreadyIn) notesResults.unshift(anchor);
      }

      setCurrentStep(3);

      // Step 3: score any notes startups that lack scores (Call 6)
      if (notesResults.length > 0) {
        const calibrators = await findSimilarStartups(null, 3);

        for (let i = 0; i < notesResults.length; i++) {
          const s = notesResults[i];
          if (!s.scores?.overall) {
            try {
              const scored = await scoreStartup(s, calibrators);
              const newScores = {
                growth: Math.round(scored.growth),
                differentiation: Math.round(scored.differentiation),
                market_size: Math.round(scored.market_size),
                overall: Math.round(scored.overall),
                trust: s.scores?.trust,
              };
              notesResults[i] = { ...s, scores: newScores };
              if (s.id) {
                await supabase.from("startups").update({ scores: newScores }).eq("id", s.id);
              }
            } catch (_) {}
          }
        }
      }

      setFromNotes(notesResults);
      setSuggested(suggestedResults);
      setHasSearched(true);
    } catch (err) {
      console.error(err);
      setError(err.message || "Search failed");
    } finally {
      setLoading(false);
    }
  }

  const sortedNotes = sortStartups(fromNotes, sortNotes);
  const sortedSuggested = sortStartups(suggested, sortSuggested);

  return (
    <div className="space-y-6">
      {loading && <LoadingOverlay steps={SEARCH_STEPS} currentStep={currentStep} />}

      <div>
        <h1 className="text-2xl font-bold text-white">Market Map</h1>
        <p className="text-gray-400 text-sm mt-1">Search any startup to see its competitive landscape</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search startup name… e.g. Stripe, Coupa, Notion"
          className="flex-1 bg-brand-card border border-brand-border rounded-xl px-4 py-3 text-gray-200 text-sm placeholder:text-gray-600 focus:outline-none focus:border-purple-500/60 transition-colors"
        />
        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white px-6 py-3 rounded-xl text-sm font-medium transition-colors"
        >
          Discover
        </button>
      </form>

      {error && (
        <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3 text-red-400 text-sm">
          {error}
        </div>
      )}

      {hasSearched && (
        <div className="space-y-8">
          {/* From your notes */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <h2 className="font-semibold text-emerald-400">From Your Notes</h2>
                <span className="text-gray-500 text-sm">({fromNotes.length})</span>
              </div>
              <SortPills options={SORT_OPTIONS_NOTES} active={sortNotes} onChange={setSortNotes} />
            </div>
            {sortedNotes.length === 0 ? (
              <div className="border border-dashed border-emerald-900/50 rounded-xl p-8 text-center">
                <p className="text-gray-500 text-sm">None of the discovered companies match your notes.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedNotes.map((s, i) => (
                  <StartupCard
                    key={s.id}
                    startup={s}
                    rank={i + 1}
                    fromNotes={true}
                    onClick={() => s.id && !s.id.startsWith("suggested") && navigate(`/startup/${s.id}`)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Suggested */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-500" />
                <h2 className="font-semibold text-purple-400">Suggested Companies</h2>
                <span className="text-gray-500 text-sm">({suggested.length})</span>
              </div>
              <SortPills options={SORT_OPTIONS_SUGGESTED} active={sortSuggested} onChange={setSortSuggested} />
            </div>
            {sortedSuggested.length === 0 ? (
              <div className="border border-dashed border-purple-900/30 rounded-xl p-8 text-center">
                <p className="text-gray-500 text-sm">All discovered companies are already in your notes.</p>
              </div>
            ) : (
              <div className="space-y-3 border border-dashed border-purple-900/40 rounded-xl p-4">
                {sortedSuggested.map((s, i) => (
                  <StartupCard
                    key={s.id}
                    startup={s}
                    rank={i + 1}
                    fromNotes={false}
                    onClick={null}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!hasSearched && !loading && (
        <div className="text-center py-20 border border-dashed border-brand-border rounded-xl">
          <p className="text-gray-500">Search a startup to build its market map.</p>
          <p className="text-gray-600 text-xs mt-1">Checks your notes first, then discovers similar companies via web search.</p>
        </div>
      )}
    </div>
  );
}
