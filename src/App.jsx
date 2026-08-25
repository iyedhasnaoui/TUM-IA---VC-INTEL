import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Nav from "./components/Nav";
import InvestmentMap from "./pages/InvestmentMap";
import NoteInput from "./pages/NoteInput";
import StartupDetail from "./pages/StartupDetail";
import EmbeddingMap from "./pages/EmbeddingMap";
import GapsPage from "./pages/GapsPage";

function AppShell() {
  const [stats, setStats] = useState({});
  const [showUpload, setShowUpload] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  function handleGranola() {
    alert("Granola sync coming soon — paste notes manually for now.");
  }

  return (
    <div className="min-h-screen bg-[#070d1b]">
      <Nav
        stats={stats}
        onUpload={() => setShowUpload(true)}
        onGranola={handleGranola}
      />

      {showUpload && (
        <NoteInput
          onClose={() => setShowUpload(false)}
          onComplete={() => { setRefreshKey((k) => k + 1); setShowUpload(false); }}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={<InvestmentMap key={refreshKey} onStats={setStats} onUpload={() => setShowUpload(true)} />}
        />
        <Route path="/startup/:id" element={<StartupDetail />} />
        <Route path="/embedding-map" element={<EmbeddingMap />} />
        <Route path="/gaps" element={<GapsPage />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
