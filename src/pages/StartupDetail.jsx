import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import TrustBadge from "../components/TrustBadge";
import ScoreBar from "../components/ScoreBar";

const FLAG_STYLE = {
  realistic: "text-emerald-400 bg-emerald-900/30 border-emerald-800/50",
  uncertain: "text-amber-400 bg-amber-900/30 border-amber-800/50",
  suspicious: "text-red-400 bg-red-900/30 border-red-800/50",
};

function Section({ title, children }) {
  return (
    <div className="bg-brand-card border border-brand-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  );
}

function TagList({ items, color = "purple" }) {
  const colors = {
    purple: "bg-purple-900/30 text-purple-300 border-purple-800/40",
    green: "bg-emerald-900/30 text-emerald-300 border-emerald-800/40",
    red: "bg-red-900/30 text-red-300 border-red-800/40",
  };
  if (!items?.length) return <p className="text-gray-500 text-sm">—</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <span key={i} className={`text-xs px-2 py-1 rounded-lg border ${colors[color]}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

export default function StartupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [startup, setStartup] = useState(null);
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("startups").select("*").eq("id", id).single(),
      supabase.from("todos").select("*").ilike("company", "%%").order("created_at", { ascending: false }),
    ]).then(([startupRes, todosRes]) => {
      if (startupRes.data) setStartup(startupRes.data);
      // Filter todos by company name match once we have the startup
      if (todosRes.data) setTodos(todosRes.data);
      setLoading(false);
    });
  }, [id]);

  // Re-filter todos after startup loads
  const relatedTodos = startup
    ? todos.filter((t) => t.company?.toLowerCase().includes(startup.name?.toLowerCase()))
    : [];

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-brand-card border border-brand-border rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!startup) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-400">Startup not found.</p>
        <button onClick={() => navigate("/")} className="mt-4 text-purple-400 hover:text-purple-300 text-sm">
          ← Back to dashboard
        </button>
      </div>
    );
  }

  const scores = startup.scores || {};
  const fromNotes = startup.source === "notes";
  const claimFlags = startup.claim_flags || [];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => navigate(-1)}
          className="mt-1 text-gray-500 hover:text-gray-300 transition-colors shrink-0"
        >
          ←
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-white">{startup.name}</h1>
            {fromNotes && startup.trust_label && <TrustBadge label={startup.trust_label} />}
            {startup.market && (
              <span className="text-xs bg-purple-900/30 text-purple-400 border border-purple-800/40 px-2 py-0.5 rounded-full">
                {startup.market}
              </span>
            )}
          </div>
          {startup.summary && <p className="text-gray-300 mt-1">{startup.summary}</p>}
        </div>
        <button
          onClick={() => navigate(`/notes?company=${encodeURIComponent(startup.name)}`)}
          className="shrink-0 text-xs bg-brand-card border border-brand-border text-gray-400 hover:text-white hover:border-purple-500/40 px-3 py-2 rounded-lg transition-all"
        >
          + Add notes
        </button>
      </div>

      {/* Scores */}
      {scores.overall != null && (
        <Section title="Scores">
          <div className="flex items-center gap-4 mb-4">
            <div className="text-5xl font-bold text-white">{Math.round(scores.overall)}</div>
            <div>
              <div className="text-sm text-gray-400">Overall score</div>
              {scores.score_reason && (
                <p className="text-xs text-gray-500 mt-0.5 max-w-sm">{scores.score_reason}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <ScoreBar label="Growth" value={scores.growth} color="green" />
            <ScoreBar label="Differentiation" value={scores.differentiation} color="purple" />
            <ScoreBar label="Market size" value={scores.market_size} color="blue" />
            {fromNotes && scores.trust != null && (
              <ScoreBar label="Trust" value={scores.trust} color="amber" />
            )}
          </div>
        </Section>
      )}

      {/* Business model */}
      {startup.business_model && (
        <Section title="Business Model">
          <p className="text-gray-300 text-sm">{startup.business_model}</p>
        </Section>
      )}

      {/* Strengths & weaknesses */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Section title="Strengths">
          <TagList items={startup.strengths} color="green" />
        </Section>
        <Section title="Weaknesses">
          <TagList items={startup.weaknesses} color="red" />
        </Section>
      </div>

      {/* Trust section — only for notes-sourced startups */}
      {fromNotes && (startup.trust_label || claimFlags.length > 0) && (
        <Section title="Trust Assessment">
          <div className="space-y-3">
            {startup.trust_label && (
              <div className="flex items-center gap-3">
                <TrustBadge label={startup.trust_label} />
                {startup.trust_reason && (
                  <p className="text-sm text-gray-400 italic">{startup.trust_reason}</p>
                )}
              </div>
            )}
            {claimFlags.length > 0 && (
              <div className="space-y-2 mt-2">
                <p className="text-xs text-gray-500 uppercase tracking-wide">Claim analysis</p>
                {claimFlags.map((cf, i) => (
                  <div key={i} className={`flex items-start gap-2 p-2.5 rounded-lg border text-sm ${FLAG_STYLE[cf.flag] || FLAG_STYLE.uncertain}`}>
                    <span className="capitalize font-medium shrink-0 text-xs mt-0.5">{cf.flag}</span>
                    <span className="text-gray-300">{cf.claim}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Section>
      )}

      {/* Related todos */}
      <Section title={`Action Items${relatedTodos.length ? ` (${relatedTodos.length})` : ""}`}>
        {relatedTodos.length === 0 ? (
          <p className="text-gray-500 text-sm">No action items for this company yet.</p>
        ) : (
          <div className="space-y-2">
            {relatedTodos.map((todo) => (
              <div key={todo.id} className={`flex gap-3 p-3 rounded-lg border border-brand-border transition-opacity ${todo.done ? "opacity-40" : ""}`}>
                <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                  todo.urgency === "today" ? "bg-red-500" : todo.urgency === "week" ? "bg-amber-500" : "bg-gray-500"
                }`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${todo.done ? "line-through text-gray-500" : "text-gray-200"}`}>
                    {todo.task}
                  </p>
                  {todo.implicit && (
                    <span className="text-xs text-blue-400 italic">AI inferred</span>
                  )}
                  {todo.source_quote && (
                    <p className="text-xs text-gray-500 italic mt-1 border-l-2 border-gray-700 pl-2 line-clamp-2">
                      "{todo.source_quote}"
                    </p>
                  )}
                </div>
                <span className={`text-xs shrink-0 mt-0.5 ${
                  todo.urgency === "today" ? "text-red-400" : todo.urgency === "week" ? "text-amber-400" : "text-gray-500"
                }`}>
                  {todo.urgency}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <div className="flex gap-3 pb-4">
        <button
          onClick={() => navigate("/map")}
          className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2.5 rounded-lg text-sm font-medium transition-colors"
        >
          View market map
        </button>
        <button
          onClick={() => navigate("/")}
          className="flex-1 bg-brand-card hover:bg-gray-700/50 border border-brand-border text-gray-300 py-2.5 rounded-lg text-sm transition-colors"
        >
          Back to dashboard
        </button>
      </div>
    </div>
  );
}
