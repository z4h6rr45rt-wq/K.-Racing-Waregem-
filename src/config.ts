// Instellingen uit de build (Vite). Geen geheimen: alles hier is publiek zichtbaar.
const env = import.meta.env

export const config = {
  tenantId: env.VITE_TENANT_ID ?? '',
  clientId: env.VITE_CLIENT_ID ?? '',
  spHost: env.VITE_SP_HOST ?? '',
  spSite: env.VITE_SP_SITE ?? '/sites/racone',
  spSiteMedisch: env.VITE_SP_SITE_MEDISCH ?? '/sites/racone-medisch',
  demo: env.VITE_DEMO === 'true',
}

export function microsoftIngesteld(): boolean {
  return Boolean(config.tenantId && config.clientId && config.spHost)
}
