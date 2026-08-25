import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import TrustBadge from "../components/TrustBadge";

const URGENCY_ORDER = ["today", "week", "later"];
const URGENCY_CONFIG = {
  today: { label: "Today", classes: "text-red-400 border-red-800/50 bg-red-900/20" },
  week: { label: "This Week", classes: "text-amber-400 border-amber-800/50 bg-amber-900/20" },
  later: { label: "Later", classes: "text-gray-400 border-gray-700/50 bg-gray-800/20" },
};

function TodoCard({ todo, onToggle }) {
  return (
    <div className={`flex gap-3 p-3 rounded-lg border transition-opacity ${todo.done ? "opacity-40" : ""} bg-brand-card border-brand-border`}>
      <input
        type="checkbox"
        checked={todo.done}
        onChange={() => onToggle(todo.id, !todo.done)}
        className="mt-0.5 w-4 h-4 accent-purple-500 cursor-pointer shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${todo.done ? "line-through text-gray-500" : "text-gray-200"}`}>
          {todo.task}
        </p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          {todo.company && (
            <span className="text-xs bg-purple-900/30 text-purple-400 border border-purple-800/40 px-2 py-0.5 rounded-full">
              {todo.company}
            </span>
          )}
          {todo.implicit && (
            <span className="text-xs bg-blue-900/30 text-blue-400 border border-blue-800/40 px-2 py-0.5 rounded-full">
              AI inferred
            </span>
          )}
        </div>
        {todo.source_quote && (
          <p className="text-xs text-gray-500 italic mt-1.5 border-l-2 border-gray-700 pl-2 line-clamp-2">
            "{todo.source_quote}"
          </p>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [todos, setTodos] = useState([]);
  const [recentStartups, setRecentStartups] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      supabase.from("todos").select("*").order("created_at", { ascending: false }),
      supabase.from("startups").select("id, name, summary, trust_label, scores, source, created_at").order("created_at", { ascending: false }).limit(6),
    ]).then(([todosRes, startupsRes]) => {
      if (todosRes.data) setTodos(todosRes.data);
      if (startupsRes.data) setRecentStartups(startupsRes.data);
      setLoading(false);
    });
  }, []);

  async function toggleTodo(id, done) {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
    await supabase.from("todos").update({ done }).eq("id", id);
  }

  const grouped = URGENCY_ORDER.reduce((acc, u) => {
    acc[u] = todos.filter((t) => t.urgency === u);
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">Your action items and recent deals</p>
        </div>
        <button
          onClick={() => navigate("/notes")}
          className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <span>+</span> Add Notes
        </button>
      </div>

      {/* Todos section */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Action Items</h2>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-brand-card border border-brand-border rounded-lg animate-pulse" />
            ))}
          </div>
        ) : todos.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-brand-border rounded-xl">
            <p className="text-gray-500">No action items yet.</p>
            <p className="text-gray-600 text-sm mt-1">Paste some call notes to get started.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {URGENCY_ORDER.map((urgency) => {
              const items = grouped[urgency];
              if (!items.length) return null;
              const cfg = URGENCY_CONFIG[urgency];
              return (
                <div key={urgency}>
                  <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border mb-3 ${cfg.classes}`}>
                    {cfg.label} · {items.length}
                  </div>
                  <div className="space-y-2">
                    {items.map((todo) => (
                      <TodoCard key={todo.id} todo={todo} onToggle={toggleTodo} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent startups */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Recent Startups</h2>
          <button onClick={() => navigate("/map")} className="text-sm text-purple-400 hover:text-purple-300 transition-colors">
            View market map →
          </button>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-brand-card border border-brand-border rounded-xl animate-pulse" />
            ))}
          </div>
        ) : recentStartups.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-brand-border rounded-xl">
            <p className="text-gray-500">No startups logged yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentStartups.map((s) => (
              <div
                key={s.id}
                onClick={() => navigate(`/startup/${s.id}`)}
                className="bg-brand-card border border-brand-border rounded-xl p-4 cursor-pointer hover:border-purple-500/50 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white truncate">{s.name}</span>
                  {s.trust_label && s.source === "notes" && <TrustBadge label={s.trust_label} />}
                </div>
                <p className="text-gray-400 text-xs mt-1 line-clamp-2">{s.summary}</p>
                {s.scores?.overall != null && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1 flex-1 bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-purple-500 rounded-full"
                        style={{ width: `${s.scores.overall}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-400 font-mono">{Math.round(s.scores.overall)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
