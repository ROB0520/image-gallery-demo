'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import Header from './Header'
import Footer from './Footer'
import StatsBar from './StatsBar'
import DbOfflineBanner from './DbOfflineBanner'
import FlashMessage from './FlashMessage'

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [appName, setAppName] = useState('Gallery')
  const [appEnv, setAppEnv] = useState('production')
  const [dbReady, setDbReady] = useState(false)
  const [stats, setStats] = useState({ count: 0, total_size: 0 })

  const refreshStats = useCallback((s: { count: number; total_size: number }) => setStats(s), [])

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg) => {
        setAppName(cfg.app_name)
        setAppEnv(cfg.app_env)
        setDbReady(cfg.db_ready)
      })
      .catch(() => {})

    fetch('/api/stats')
      .then((r) => r.json())
      .then(setStats)
      .catch(() => {})
  }, [])

  return (
    <>
      <Header appName={appName} />
      <StatsBar stats={stats} appEnv={appEnv} />
      {!dbReady && <DbOfflineBanner />}
      <Suspense fallback={null}><FlashMessage /></Suspense>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
        {children}
      </main>
      <Footer appName={appName} />
    </>
  )
}
