const CONFIG = {
  strong:     { label: "Strong",     dot: "bg-green-400",  classes: "bg-green-900/40 text-green-400 border-green-700/60" },
  consistent: { label: "Consistent", dot: "bg-cyan-400",   classes: "bg-cyan-900/40 text-cyan-400 border-cyan-700/60" },
  uncertain:  { label: "Uncertain",  dot: "bg-amber-400",  classes: "bg-amber-900/40 text-amber-400 border-amber-700/60" },
  weak:       { label: "Weak",       dot: "bg-red-400",    classes: "bg-red-900/40 text-red-400 border-red-700/60" },
  "high-risk":{ label: "Weak",       dot: "bg-red-400",    classes: "bg-red-900/40 text-red-400 border-red-700/60" },
};

export default function TrustBadge({ label, size = "sm" }) {
  const cfg = CONFIG[label] || CONFIG.uncertain;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-medium ${size === "xs" ? "text-xs" : "text-xs"} ${cfg.classes}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export const TRUST_COLORS = {
  strong:     "#22c55e",
  consistent: "#06b6d4",
  uncertain:  "#f59e0b",
  weak:       "#ef4444",
  "high-risk":"#ef4444",
};
