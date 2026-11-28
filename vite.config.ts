import { defineConfig, type Plugin } from 'vite'
import solid from 'vite-plugin-solid'
import tailwindcss from '@tailwindcss/vite'
import devtools from 'solid-devtools/vite'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { partytownVite } from '@qwik.dev/partytown/utils'

/**
 * Converts Vite's production <link rel="stylesheet"> tags into non-render-blocking
 * preload links paired with a <noscript> fallback so first paint isn't blocked.
 */
function deferStylesheetsPlugin(): Plugin {
  return {
    name: 'defer-stylesheets',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html.replace(
        /<link\s+rel="stylesheet"([^>]*?)href="([^"]+\.css)"([^>]*)>/g,
        (_match, before, href, after) => {
          const attrs = `${before}${after}`.trim()
          const attrStr = attrs ? ` ${attrs}` : ''
          return `<link rel="preload" href="${href}" as="style"${attrStr} onload="this.onload=null;this.rel='stylesheet'">\n    <noscript><link rel="stylesheet"${attrStr} href="${href}"></noscript>`
        }
      )
    },
  }
}

/**
 * Keeps dist/sitemap.xml <lastmod> synchronized with the latest production build date.
 */
function syncSitemapLastmodPlugin(): Plugin {
  return {
    name: 'sync-sitemap-lastmod',
    apply: 'build',
    closeBundle() {
      const sitemapPath = join(import.meta.dirname, 'dist', 'sitemap.xml')
      if (!existsSync(sitemapPath)) return
      const today = new Date().toISOString().slice(0, 10)
      const xml = readFileSync(sitemapPath, 'utf-8')
      const updated = xml.replace(/<lastmod>[^<]+<\/lastmod>/, `<lastmod>${today}</lastmod>`)
      if (updated !== xml) {
        writeFileSync(sitemapPath, updated, 'utf-8')
      }
    },
  }
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    solid(),
    devtools(),
    partytownVite({
      dest: join(import.meta.dirname, 'dist', '~partytown'),
    }),
    deferStylesheetsPlugin(),
    syncSitemapLastmodPlugin(),
  ],
  base: '/github-issue-form-builder/',
})
