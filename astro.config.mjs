// @ts-check
import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import node from '@astrojs/node'
import tailwindcss from '@tailwindcss/vite'

import { connectDb } from './src/lib/db.js'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    react(),
    {
      name: 'db-init',
      hooks: {
        'astro:server:setup': async () => {
          await connectDb()
        },
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  server: { port: 3000 },
})
