import { Routes, Route, Navigate } from 'react-router-dom'
import { useState, useCallback, useEffect } from 'react'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import FlashMessage from './components/FlashMessage.jsx'
import StatsBar from './components/StatsBar.jsx'
import DbOfflineBanner from './components/DbOfflineBanner.jsx'
import Gallery from './pages/Gallery.jsx'
import Upload from './pages/Upload.jsx'
import View from './pages/View.jsx'

export default function App() {
  const [flash, setFlash] = useState(null);
  const [stats, setStats] = useState({ count: 0, total_size: 0 });
  const [config, setConfig] = useState({
    app_name: 'Gallery',
    app_env: 'production',
    db_ready: false,
  });

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => {});
  }, []);

  const notify = useCallback((type, message) => {
    setFlash({ type, message });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const dismissFlash = useCallback(() => setFlash(null), []);
  const refreshStats = useCallback((s) => setStats(s), []);

  return (
    <div className='flex flex-col min-h-dvh'>
      <Header appName={config.app_name} />
      <StatsBar stats={stats} appEnv={config.app_env} />
      {!config.db_ready && <DbOfflineBanner />}
      {flash && <FlashMessage flash={flash} onDismiss={dismissFlash} />}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
        <Routes>
          <Route path="/" element={<Gallery notify={notify} refreshStats={refreshStats} />} />
          <Route path="/upload" element={<Upload notify={notify} refreshStats={refreshStats} />} />
          <Route path="/view/:id" element={<View notify={notify} refreshStats={refreshStats} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer appName={config.app_name} />
    </div>
  );
}
