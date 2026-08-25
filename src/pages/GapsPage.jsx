import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import GapDetection from "../components/GapDetection";
import { getCategory, CATEGORY_RULES } from "../lib/categories";

export default function GapsPage() {
  const [startups, setStartups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("startups")
      .select("id, name, market, summary, scores, trust_label")
      .eq("source", "notes")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setStartups(data);
        setLoading(false);
      });
  }, []);

  // Group by category for coverage summary
  const categoryCounts = {};
  startups.forEach((s) => {
    const cat = getCategory(s).name;
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });
  const covered = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
  const totalCategories = CATEGORY_RULES.length + 1; // +1 for Other
  const coveragePct = Math.round((covered.length / totalCategories) * 100);

  return (
    <div className="max-w-[1400px] mx-auto px-5 py-6 space-y-6">

      {/* Header */}
      <div>
        <p className="text-xs text-purple-400 font-semibold uppercase tracking-widest mb-1">OPPORTUNITY INTELLIGENCE</p>
        <h1 className="text-2xl font-bold text-white">Market Gaps</h1>
        <p className="text-gray-400 text-sm mt-1 max-w-xl">
          Markets you haven't explored yet — ranked by return potential if you invest now.
        </p>
      </div>

      {/* Coverage overview */}
      {!loading && startups.length > 0 && (
        <div className="grid grid-cols-[1fr_auto] gap-4 bg-navy-900 border border-navy-600 rounded-xl p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-500 uppercase tracking-widest">Your current coverage</p>
              <span className="text-xs font-bold text-purple-400">{coveragePct}% of tracked sectors</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {covered.map(([cat, count]) => {
                const rule = CATEGORY_RULES.find((r) => r.name === cat);
                const color = rule?.color || "#64748b";
                return (
                  <div key={cat} className="flex items-center gap-1.5 bg-navy-800 border border-navy-700 px-3 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
                    <span className="text-xs text-white font-medium">{cat}</span>
                    <span className="text-[10px] text-gray-500">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="text-right flex flex-col justify-center gap-1 shrink-0">
            <div className="text-3xl font-black text-white">{startups.length}</div>
            <div className="text-[10px] text-gray-500 uppercase tracking-widest">companies logged</div>
            <div className="text-lg font-bold text-purple-400">{covered.length} <span className="text-xs font-normal text-gray-500">sectors</span></div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full" />
        </div>
      ) : (
        <GapDetection startups={startups} />
      )}
    </div>
  );
}
