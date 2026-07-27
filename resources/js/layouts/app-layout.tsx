import { createContext, useContext, useState, useEffect  } from 'react'
import type {ReactNode} from 'react';
import { fetchConfig, fetchStats } from '@/api'

interface Config {
  app_name: string
  app_env: string
  db_ready: boolean
  upload_max: string
}

interface Stats {
  count: number
  total_size: number
}

interface AppContextType {
  config: Config
  stats: Stats
  notify: (message: string, type?: 'success' | 'error') => void
  refreshStats: () => void
}

const AppContext = createContext<AppContextType | null>(null)
export const useApp = () => useContext(AppContext)!

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const pow = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return (bytes / Math.pow(1024, pow)).toFixed(pow > 0 ? 2 : 0) + ' ' + units[pow]
}

function Header({ appName }: { appName: string }) {
  const path = window.location.pathname

  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
        <a href="/" className="flex items-center gap-2 no-underline">
          <svg className="w-6 h-6 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
          </svg>
          <span className="text-lg font-bold text-gray-900">{appName}</span>
        </a>

        <nav className="flex items-center gap-1">
          <a
            href="/"
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline ${
              path === '/' ? 'bg-brand-50 text-brand-600' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Gallery
          </a>
          <a
            href="/upload"
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline ${
              path.startsWith('/upload') ? 'bg-brand-50 text-brand-600' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Upload
          </a>
        </nav>
      </div>
    </header>
  )
}

function StatsBar({ count, totalSize, env }: { count: number; totalSize: number; env: string }) {
  if (!count && !totalSize) return null

  return (
    <div className="bg-white border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-3 text-sm text-gray-500">
        <span>{count} image{count !== 1 ? 's' : ''}</span>
        <span className="w-1 h-1 rounded-full bg-gray-300" />
        <span>{formatBytes(totalSize)} total</span>
        {env !== 'production' && (
          <>
            <span className="w-1 h-1 rounded-full bg-gray-300" />
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">Dev mode</span>
          </>
        )}
      </div>
    </div>
  )
}

function DbOfflineBanner() {
  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 text-sm text-amber-700 flex items-center gap-2">
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <span>Database unavailable — running in file-only mode.</span>
      </div>
    </div>
  )
}

function FlashMessage({ notify: notifyState }: { notify: { message: string; type: string } | null }) {
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [type, setType] = useState('success')

  useEffect(() => {
    if (!notifyState) return
    setMessage(notifyState.message)
    setType(notifyState.type || 'success')
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), 5000)
    return () => clearTimeout(timer)
  }, [notifyState])

  const handleDismiss = () => setVisible(false)

  if (!visible) return null

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
      <div
        className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          type === 'success'
            ? 'bg-green-50 text-green-700 border border-green-200'
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}
      >
        {type === 'success' ? (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        <span className="flex-1">{message}</span>
        <button onClick={handleDismiss} className="opacity-60 hover:opacity-100 transition-opacity">&times;</button>
      </div>
    </div>
  )
}

function Footer({ appName }: { appName: string }) {
  return (
    <footer className="border-t border-gray-100 bg-white mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-xs text-gray-400">
        <span>&copy; {new Date().getFullYear()} {appName}</span>
        <span>Laravel 13 &amp; Inertia</span>
      </div>
    </footer>
  )
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Config>({ app_name: 'Gallery', app_env: 'production', db_ready: false, upload_max: '16M' })
  const [stats, setStats] = useState<Stats>({ count: 0, total_size: 0 })
  const [notifyState, setNotifyState] = useState<{ message: string; type: string } | null>(null)

  useEffect(() => {
    fetchConfig().then(setConfig).catch(() => {})
    fetchStats().then(setStats).catch(() => {})
  }, [])

  const notify = (message: string, type: 'success' | 'error' = 'success') => {
    setNotifyState({ message, type })
  }

  const refreshStats = () => {
    fetchStats().then(setStats).catch(() => {})
  }

  return (
    <AppContext.Provider value={{ config, stats, notify, refreshStats }}>
      <div className="min-h-screen flex flex-col">
        <Header appName={config.app_name} />

        {config.db_ready ? (
          <StatsBar count={stats.count} totalSize={stats.total_size} env={config.app_env} />
        ) : (
          <DbOfflineBanner />
        )}

        <FlashMessage notify={notifyState} />

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1">
          {children}
        </main>

        <Footer appName={config.app_name} />
      </div>
    </AppContext.Provider>
  )
}
