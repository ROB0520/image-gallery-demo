import { createFileRoute } from '@tanstack/react-router'
import { config } from '../lib/config'
import { dbReady } from '../lib/db'

export const Route = createFileRoute('/api/config')({
  server: {
    handlers: {
      GET: async () => {
        return new Response(JSON.stringify({
          app_name: config.app_name,
          app_env:  config.app_env,
          db_ready: dbReady,
        }), {
          headers: { 'Content-Type': 'application/json' },
        })
      },
    },
  },
})
