import { useEffect, useState } from 'react'

interface FlashState {
  success: string | null
  error: string | null
}

function getFlashFromUrl(): FlashState {
  if (typeof window === 'undefined') return { success: null, error: null }
  const params = new URLSearchParams(window.location.search)
  return {
    success: params.get('success'),
    error: params.get('error'),
  }
}

function clearFlashFromUrl(): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  params.delete('success')
  params.delete('error')
  const qs = params.toString()
  const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
  window.history.replaceState({}, '', url)
}

export default function FlashMessage() {
  const [{ success, error }, setFlash] = useState<FlashState>(getFlashFromUrl)

  useEffect(() => {
    const handler = () => setFlash(getFlashFromUrl())
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])

  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        clearFlashFromUrl()
        setFlash({ success: null, error: null })
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [success, error])

  if (!success && !error) return null

  const isSuccess = !!success
  const message = success || error

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
      <div
        className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          isSuccess
            ? 'bg-green-50 text-green-700 border border-green-200'
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}
      >
        {isSuccess ? (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        <span className="flex-1">{message}</span>
        <button onClick={() => { clearFlashFromUrl(); setFlash({ success: null, error: null }) }} className="ml-auto text-current opacity-60 hover:opacity-100 transition-opacity cursor-pointer">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}
