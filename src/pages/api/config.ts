import type { APIRoute } from 'astro'
import { config } from '../../lib/config.js'
import { dbReady } from '../../lib/db.js'

export const GET: APIRoute = async () => {
  return new Response(
    JSON.stringify({ app_name: config.app_name, app_env: config.app_env, db_ready: dbReady }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}
