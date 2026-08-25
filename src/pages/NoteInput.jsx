import { useState } from "react";
import { supabase } from "../lib/supabase";
import { extractStartupProfile, scoreTrust, extractTodos } from "../lib/claude";
import { profileToText, generateEmbedding, storeEmbedding } from "../lib/embeddings";
import LoadingOverlay from "../components/LoadingOverlay";
import TrustBadge from "../components/TrustBadge";

const STEPS = [
  "Extracting startup profile…",
  "Extracting action items…",
  "Scoring trust & credibility…",
  "Saving to database…",
];

export default function NoteInput({ onClose, onComplete }) {
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleSave() {
    if (!notes.trim()) return;
    setError(null);
    setLoading(true);
    setCurrentStep(0);

    try {
      await supabase.from("notes").insert({ raw_text: notes });

      const [profile, todos] = await Promise.all([
        extractStartupProfile(notes),
        extractTodos(notes),
      ]);
      setCurrentStep(2);

      const trust = await scoreTrust(profile.name, profile.market, profile.claims || []);
      setCurrentStep(3);

      const trustScore = trust.trust_label === "strong" ? 95 : trust.trust_label === "consistent" ? 72 : trust.trust_label === "uncertain" ? 45 : 18;

      const { data: startup, error: startupErr } = await supabase
        .from("startups")
        .insert({
          name: profile.name,
          summary: profile.summary,
          business_model: profile.business_model,
          market: profile.market,
          strengths: profile.strengths,
          weaknesses: profile.weaknesses,
          source: "notes",
          trust_label: trust.trust_label,
          trust_reason: trust.trust_reason,
          claim_flags: trust.claim_flags || [],
          scores: { trust: trustScore },
        })
        .select()
        .single();
      if (startupErr) throw startupErr;

      if (todos?.length) {
        await supabase.from("todos").insert(todos.map((t) => ({ ...t, done: false })));
      }

      // Await embedding so it's in DB before the component remounts on onComplete
      const vector = await generateEmbedding(profileToText(profile));
      if (vector && startup?.id) await storeEmbedding(startup.id, vector);

      setResult({ startup, trust, todosCount: todos?.length || 0 });
      onComplete?.();
    } catch (err) {
      console.error(err);
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      {loading && <LoadingOverlay steps={STEPS} currentStep={currentStep} />}

      <div className="bg-navy-900 border border-navy-600 rounded-2xl w-full max-w-xl shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-navy-700">
          <div>
            <h2 className="font-semibold text-white">Upload Call Notes</h2>
            <p className="text-gray-500 text-xs mt-0.5">Claude extracts profile, scores trust, and pulls action items</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors text-xl leading-none">×</button>
        </div>

        <div className="p-5">
          {result ? (
            <div className="space-y-4">
              <div className="bg-green-900/20 border border-green-700/40 rounded-xl p-4">
                <div className="flex items-center gap-2 text-green-400 font-semibold text-sm mb-1">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Processed successfully
                </div>
                <p className="text-gray-400 text-sm">
                  Extracted <strong className="text-white">{result.startup.name}</strong> and{" "}
                  <strong className="text-white">{result.todosCount}</strong> action items.
                </p>
              </div>

              <div className="bg-navy-800 border border-navy-600 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{result.startup.name}</span>
                  <TrustBadge label={result.startup.trust_label} />
                </div>
                <p className="text-gray-400 text-sm">{result.startup.summary}</p>
                {result.trust?.trust_reason && (
                  <p className="text-xs text-gray-500 italic border-l-2 border-amber-700/50 pl-2">{result.trust.trust_reason}</p>
                )}
              </div>

              <div className="flex gap-2">
                <button onClick={onClose} className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors">
                  View on map
                </button>
                <button onClick={() => { setResult(null); setNotes(""); }} className="px-4 bg-navy-800 hover:bg-navy-700 border border-navy-600 text-gray-300 py-2.5 rounded-xl text-sm transition-colors">
                  Add more
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste call notes here…"
                className="w-full h-56 bg-navy-800 border border-navy-600 rounded-xl p-4 text-gray-200 text-sm placeholder:text-gray-600 resize-none focus:outline-none focus:border-cyan-700 transition-colors scrollbar-thin"
              />
              {error && (
                <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3 text-red-400 text-sm">{error}</div>
              )}
              <button
                onClick={handleSave}
                disabled={!notes.trim() || loading}
                className="w-full bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-navy-950 font-semibold py-3 rounded-xl text-sm transition-colors"
              >
                Extract intelligence
              </button>
              <p className="text-xs text-gray-600 text-center">Runs 3 Claude calls — takes ~10 seconds</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
