const COLORS = {
  green:  "bg-green-500",
  cyan:   "bg-cyan-500",
  amber:  "bg-amber-500",
  purple: "bg-purple-500",
  blue:   "bg-blue-500",
};

export default function ScoreBar({ label, value, color = "cyan", compact = false }) {
  const score = Math.round(value ?? 0);
  const bar = COLORS[color] || COLORS.cyan;
  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-gray-500 uppercase tracking-wide w-10 shrink-0">{label}</span>
        <div className="flex-1 h-1 bg-navy-700 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${bar}`} style={{ width: `${score}%` }} />
        </div>
        <span className="text-[10px] text-gray-400 font-mono w-5 text-right">{score}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-28 text-gray-400 shrink-0 text-xs">{label}</span>
      <div className="flex-1 h-1.5 bg-navy-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${bar} transition-all duration-500`} style={{ width: `${score}%` }} />
      </div>
      <span className="w-8 text-right text-gray-300 font-mono text-xs">{score}</span>
    </div>
  );
}
