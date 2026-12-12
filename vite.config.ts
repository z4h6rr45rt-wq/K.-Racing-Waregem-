import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vitest/config'

/**
 * Content-Security-Policy (enkel in de build): de pagina mag enkel scripts van zichzelf laden
 * en enkel verbinding maken met de Microsoft-aanmelding, Microsoft Graph en de SharePoint-site(s)
 * van de club. Zo kan geen ingesloten of ingeslopen code gegevens naar een andere server sturen.
 * GitHub Pages kan geen headers zetten; daarom als meta-tag.
 */
export function csp(spHosts: string[]): string {
  const sp = [...new Set(spHosts.filter(Boolean))].map((h) => `https://${h}`)
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob:", // filmpjes bij een oefening, enkel van dit toestel
    `connect-src 'self' https://login.microsoftonline.com https://graph.microsoft.com ${sp.join(' ')}`.trim(),
    'frame-src https://login.microsoftonline.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

function cspPlugin(): Plugin {
  return {
    name: 'racone-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const beleid = csp([process.env.VITE_SP_HOST || 'dikaioma.sharepoint.com'])
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${beleid}" />`)
    },
  }
}

// BASE_PATH: map op GitHub Pages, bv. /K.-Racing-Waregem-/ (wordt gezet door de workflow)
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), cspPlugin()],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
