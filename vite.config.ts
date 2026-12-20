import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'

/** Injects the absolute site URL into Open Graph tags (scrapers need absolute URLs). */
function siteUrlPlugin(siteUrl: string): Plugin {
  return {
    name: 'threekeys-site-url',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl.replace(/\/+$/, '')),
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = env.VITE_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
  return {
  plugins: [react(), tailwindcss(), siteUrlPlugin(siteUrl)],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('./supabase/functions/_shared', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (/node_modules[\\/](react|react-dom|scheduler|react-router|cookie|set-cookie-parser)[\\/]/.test(id)) return 'react'
            if (/node_modules[\\/](three|@react-three|three-stdlib|troika-[^\\/]+|maath|camera-controls|meshline|stats-gl|its-fine|suspend-react|zustand)[\\/]/.test(id)) return 'three'
            if (/node_modules[\\/]@supabase[\\/]/.test(id)) return 'supabase'
            if (/node_modules[\\/]gsap[\\/]/.test(id)) return 'gsap'
          }
          return undefined
        },
      },
    },
  },
}
})
