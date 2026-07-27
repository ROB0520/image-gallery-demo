function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const pow = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return (bytes / Math.pow(1024, pow)).toFixed(pow > 0 ? 2 : 0) + ' ' + units[pow]
}

export default function StatsBar({
  stats,
  appEnv,
}: {
  stats: { count: number; total_size: number }
  appEnv: string
}) {
  if (stats.count === undefined) return null

  return (
    <div className="bg-white border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-3 text-sm text-gray-500">
        <span>{stats.count} image{stats.count !== 1 ? 's' : ''}</span>
        <span className="w-1 h-1 rounded-full bg-gray-300" />
        <span>{formatBytes(Number(stats.total_size) || 0)} total</span>
        {appEnv !== 'production' && (
          <>
            <span className="w-1 h-1 rounded-full bg-gray-300" />
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">Dev mode</span>
          </>
        )}
      </div>
    </div>
  )
}
