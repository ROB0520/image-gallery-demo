import { config } from '../../../lib/config'
import { dbReady } from '../../../lib/db'

export async function GET() {
  return Response.json({
    app_name: config.app_name,
    app_env:  config.app_env,
    db_ready: dbReady,
  })
}
