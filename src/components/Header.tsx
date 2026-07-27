import { Link } from '@tanstack/react-router'

export default function Header({ appName }: { appName: string }) {
  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
        <Link to="/" className="flex items-center gap-2 no-underline">
          <svg className="w-6 h-6 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
          </svg>
          <span className="text-lg font-bold text-gray-900">{appName || 'Gallery'}</span>
        </Link>

        <nav className="flex items-center gap-1">
          <Link
            to="/"
            activeProps={{ className: 'bg-brand-50 text-brand-600' }}
            inactiveProps={{ className: 'text-gray-600 hover:bg-gray-100' }}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline"
          >
            Gallery
          </Link>
          <Link
            to="/upload"
            activeProps={{ className: 'bg-brand-50 text-brand-600' }}
            inactiveProps={{ className: 'text-gray-600 hover:bg-gray-100' }}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline"
          >
            Upload
          </Link>
        </nav>
      </div>
    </header>
  )
}
