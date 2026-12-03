import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Libraries change far less often than app code. Giving them their own chunks means a content or
 * copy change only invalidates the small app chunk: returning visitors keep three.js etc. cached.
 */
const VENDOR_CHUNKS: Record<string, RegExp> = {
  // three's addons (glTF loader, post-processing) are only used by the alien view's 3D finale:
  // their own chunk keeps them off the first page load
  'three-addons': /node_modules\/three\/examples\//,
  three: /node_modules\/three\//,
  r3f: /node_modules\/(@react-three|three-stdlib|troika-|camera-controls|maath|meshline|suspend-react|its-fine|zustand)/,
  react: /node_modules\/(react|react-dom|scheduler)\//,
  motion: /node_modules\/(framer-motion|motion-dom|motion-utils)\//,
}

/**
 * Preload the Latin Inter file (the only subset the UI text needs): otherwise the browser only
 * discovers it after downloading and parsing the CSS, which delays the first text paint.
 */
function preloadLatinFont(): Plugin {
  let base = '/'
  return {
    name: 'preload-latin-font',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const font = Object.values(ctx.bundle ?? {}).find((file) =>
          /inter-latin-wght-normal-[\w-]+\.woff2$/.test(file.fileName)
        )
        if (!font) return
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `${base}${font.fileName}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head',
          },
        ]
      },
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), preloadLatinFont()],
  build: {
    // three.js alone is ~700 kB minified; it's split out and long-term cached, so don't warn on it
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep library CSS (e.g. @font-face rules) in the main stylesheet: one render-blocking request
          if (id.endsWith('.css')) return
          for (const [chunk, pattern] of Object.entries(VENDOR_CHUNKS)) {
            if (pattern.test(id)) return chunk
          }
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
})
