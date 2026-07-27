import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { useState, useEffect, useCallback, Suspense } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import StatsBar from '../components/StatsBar'
import DbOfflineBanner from '../components/DbOfflineBanner'
import FlashMessage from '../components/FlashMessage'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Gallery' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="bg-gray-50 text-gray-900 min-h-screen flex flex-col">
        <Header appName={appName} />
        <StatsBar stats={stats} appEnv={appEnv} />
        {!dbReady && <DbOfflineBanner />}
        <Suspense fallback={null}><FlashMessage /></Suspense>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
          {children}
        </main>
        <Footer appName={appName} />
        <Scripts />
      </body>
    </html>
  )
}
