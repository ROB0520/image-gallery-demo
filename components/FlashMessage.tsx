'use client'

import { useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

export default function FlashMessage() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const success = searchParams.get('success')
  const error   = searchParams.get('error')

  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        // Remove flash params from URL
        const params = new URLSearchParams(searchParams.toString())
        params.delete('success')
        params.delete('error')
        const qs = params.toString()
        router.replace(qs ? `/?${qs}` : '/')
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [success, error, searchParams, router])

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
        <span>{message}</span>
      </div>
    </div>
  )
}
