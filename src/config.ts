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
  // Demo met fictieve voorbeelden (voor de tests). Anders start de demo leeg: enkel de basisinrichting.
  voorbeelden: env.VITE_DEMO_VOORBEELDEN === 'true',
  // Optioneel: medische en sportieve gegevens (scouting, rekrutering) in een eigen site,
  // strenger afgeschermd dan de site van de staf. Leeg = submap op dezelfde plaats.
  spSiteMedisch: env.VITE_SP_SITE_MEDISCH || '',
  spMapMedisch: env.VITE_SP_MAP_MEDISCH || 'RAC ONE',
  spSiteSportief: env.VITE_SP_SITE_SPORTIEF || '',
  spMapSportief: env.VITE_SP_MAP_SPORTIEF || 'RAC ONE',
  spSiteFinancieel: env.VITE_SP_SITE_FINANCIEEL || '',
  spMapFinancieel: env.VITE_SP_MAP_FINANCIEEL || 'RAC ONE',
  // Spelersportaal (Huiswerk voor spelers en ouders): enkel in de demo/proefomgeving met fictieve gegevens,
  // tot de DPIA, de verwerkersovereenkomsten en de toestemmingen rond zijn. Dan pas VITE_SPELERSPORTAAL=true.
  spelersportaal: env.VITE_DEMO === 'true' || env.VITE_SPELERSPORTAAL === 'true',
  // Automatisch afmelden na zoveel minuten zonder gebruik (0 = nooit)
  afmeldenNaMinuten: Number(env.VITE_AFMELDEN_MINUTEN ?? 30) || 0,
}

/** Submappen: gewone gegevens, (afgeschermde) medische gegevens en scouting/rekrutering */
export const SUBMAPPEN = { hoofd: 'Gegevens', medisch: 'Medisch', sportief: 'Sportief', financieel: 'Financieel' } as const

/** Waar elke soort gegevens staat */
export function locaties() {
  const eigen = (site: string, map: string, submap: string) => (site ? { site, map, submap } : { site: config.spSite, map: config.spMap, submap })
  return {
    hoofd: { site: config.spSite, map: config.spMap, submap: SUBMAPPEN.hoofd },
    medisch: eigen(config.spSiteMedisch, config.spMapMedisch, SUBMAPPEN.medisch),
    sportief: eigen(config.spSiteSportief, config.spMapSportief, SUBMAPPEN.sportief),
    financieel: eigen(config.spSiteFinancieel, config.spMapFinancieel, SUBMAPPEN.financieel),
  }
}

export function microsoftIngesteld(): boolean {
  return Boolean(config.tenantId && config.clientId && config.spHost)
}
