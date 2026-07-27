export default function Footer({ appName }: { appName: string }) {
  return (
    <footer className="border-t border-gray-100 bg-white mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-xs text-gray-400">
        <span>&copy; {new Date().getFullYear()} {appName || 'Gallery'}</span>
        <span>TanStack Start</span>
      </div>
    </footer>
  )
}
