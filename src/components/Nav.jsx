import { NavLink } from "react-router-dom";

const NAV_LINKS = [
  { to: "/",     label: "Investment Map" },
  { to: "/gaps", label: "Market Gaps"    },
];

export default function Nav({ stats, onUpload, onGranola }) {
  const { tracked = 0, suggested = 0, avgScore = 0, hotSector = null } = stats || {};

  return (
    <nav className="sticky top-0 z-40 bg-navy-950/95 backdrop-blur border-b border-navy-700">
      <div className="max-w-[1400px] mx-auto px-5 h-14 flex items-center gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500 to-green-500 flex items-center justify-center">
            <svg viewBox="0 0 16 16" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="4" cy="12" r="1.5" /><circle cx="8" cy="4" r="1.5" /><circle cx="12" cy="9" r="1.5" />
              <line x1="4" y1="12" x2="8" y2="4" /><line x1="8" y1="4" x2="12" y2="9" />
            </svg>
          </div>
          <span className="font-bold text-white text-sm tracking-tight">VC Intel</span>
        </div>

        {/* Page links */}
        <div className="flex items-center gap-1 ml-2">
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-navy-700 text-white"
                    : "text-gray-500 hover:text-gray-300 hover:bg-navy-800"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3 ml-2">
          <Stat label="TRACKED" value={tracked} />
          <Stat label="AI SUGGESTED" value={suggested} />
          <Stat label="AVG SCORE" value={avgScore} highlight />
          {hotSector && (
            <div className="flex items-center gap-1.5 bg-navy-800 border border-navy-600 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <span className="text-[10px] text-gray-500 uppercase tracking-wide">HOT SECTOR</span>
              <span className="text-xs font-semibold text-white">{hotSector.name} · {hotSector.score}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={onGranola}
            className="text-xs text-gray-400 hover:text-white border border-navy-600 hover:border-navy-500 px-3 py-1.5 rounded-lg transition-colors"
          >
            Sync Granola
          </button>
          <button
            onClick={onUpload}
            className="flex items-center gap-1.5 text-xs font-semibold bg-white text-navy-950 hover:bg-gray-100 px-3 py-1.5 rounded-lg transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1M12 12V4m0 0L8 8m4-4l4 4" />
            </svg>
            Upload Notes
          </button>
        </div>
      </div>
    </nav>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className="bg-navy-800 border border-navy-600 px-3 py-1 rounded-full flex items-center gap-1.5">
      <span className="text-[10px] text-gray-500 uppercase tracking-wide">{label}</span>
      <span className={`text-xs font-bold ${highlight ? "text-green-400" : "text-white"}`}>{value}</span>
    </div>
  );
}
