export default function LoadingOverlay({ steps, currentStep }) {
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-navy-900 border border-navy-600 rounded-2xl p-8 w-80 shadow-2xl">
        <div className="flex justify-center mb-6">
          <div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
        </div>
        <div className="space-y-3">
          {steps.map((step, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            return (
              <div key={i} className="flex items-center gap-3">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  done ? "bg-green-500" : active ? "border-2 border-cyan-500 border-t-transparent animate-spin" : "border border-navy-500"
                }`}>
                  {done && (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span className={`text-sm ${active ? "text-white font-medium" : done ? "text-gray-500 line-through" : "text-gray-600"}`}>
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
