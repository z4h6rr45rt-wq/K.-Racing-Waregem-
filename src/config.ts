// Instellingen uit de build (Vite). Geen geheimen: alles hier is publiek zichtbaar.
const env = import.meta.env

export const config = {
  // Tenant: id of domein; standaard het domein van de club-tenant
  tenantId: env.VITE_TENANT_ID || 'dikaioma.onmicrosoft.com',
  clientId: env.VITE_CLIENT_ID ?? '',
  spHost: env.VITE_SP_HOST || 'dikaioma.sharepoint.com',
  spSite: env.VITE_SP_SITE || '/sites/RacingWaregem',
  // Map in de standaard documentbibliotheek ("Gedeelde documenten")
  spMap: env.VITE_SP_MAP || 'Algemeen/Soccer app',
  demo: env.VITE_DEMO === 'true',
}

/** Submappen: gewone gegevens en (afgeschermde) medische gegevens */
export const SUBMAPPEN = { hoofd: 'Gegevens', medisch: 'Medisch' } as const

export function microsoftIngesteld(): boolean {
  return Boolean(config.tenantId && config.clientId && config.spHost)
}
