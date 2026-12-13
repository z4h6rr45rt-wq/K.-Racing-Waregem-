// Eenvoudige lijn-icoontjes (eigen tekening), in de kleur van de tekst.
import { cn } from './ui'
const PADEN = {
  vandaag: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  kalender: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',
  training: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  oefeningen: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  evaluatie: 'M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M9 4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1zM9 13l2 2 4-4',
  iop: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  performance: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M10 2h4M12 2v3',
  scouting: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.5 14.5 20 20',
  rekrutering: 'M3 7h4l3-3h4l3 3h4M5 7v12h14V7M9 13h6M12 10v6',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  communicatie: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  formulieren: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  leerlijn: 'M4 19h16M6 15l4-4 3 3 5-6',
  spelers: 'M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 21v-2a4 4 0 0 0-3-3.9M4 21v-2a4 4 0 0 1 3-3.9',
  medisch: 'M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11zM9 11h6M12 8v6',
  club: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6',
  instellingen: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  meer: 'M5 12h.01M12 12h.01M19 12h.01',
  module: 'M4 6h16M4 12h16M4 18h10',
  pijl: 'M5 12h14M13 6l6 6-6 6',
  terug: 'M15 6l-6 6 6 6',
  vinkje: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  potlood: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  let: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  sluit: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  zoek: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  pauze: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 9v6M14 9v6',
  start: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.5v7l5.5-3.5z',
  prullenbak: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  greep: 'M5 8h14M5 12h14M5 16h14',
  shirt: 'M8 3 4 5.5 2.5 10l3.5 1.5V21h12v-9.5l3.5-1.5L20 5.5 16 3a4 4 0 0 1-8 0z',
  bal: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5l4 2.9-1.5 4.6h-5L8 10.4zM12 3v4.5M16 10.4l4.3-1.4M14.5 15l2.6 3.7M9.5 15l-2.6 3.7M8 10.4 3.7 9',
  tekentool: 'M3 5h18v14H3zM12 5v14M12 12m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 9l2 2M8 9l-2 2M15 15l3-4',
  evenementen: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  tornooien: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6',
  trainers: 'M12 3 2 8l10 5 10-5zM6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5M22 8v6',
  materiaal: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  rapportage: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  euro: 'M18 6.5A7 7 0 1 0 18 17.5M4 10h9M4 14h9',
  cursor: 'M5 3l14 7-6 2-2 6zM13 13l5 5',
  ongedaan: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  opnieuw: 'M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3',
  huiswerk: 'M4 19V5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM14 3v5h5M9 13l2 2 4-4',
  ster: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  afmelden: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
} as const
export type IcoonNaam = keyof typeof PADEN

export function Icoon({ naam, grootte = 20, className }: { naam: IcoonNaam; grootte?: number; className?: string }) {
  return (
    <svg width={grootte} height={grootte} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("shrink-0", className)}>
      <path d={PADEN[naam]} />
    </svg>
  )
}

/** Icoon per module (code uit startgegevens) */
export const MODULE_ICOON: Record<string, IcoonNaam> = {
  dashboard: 'vandaag',
  clubadministratie: 'club',
  spelers: 'spelers',
  planning: 'kalender',
  training: 'training',
  opleidingsplan: 'leerlijn',
  wedstrijden: 'bal',
  evaluaties: 'evaluatie',
  iop: 'iop',
  performance: 'performance',
  scouting: 'scouting',
  rekrutering: 'rekrutering',
  video: 'video',
  tekentool: 'tekentool',
  evenementen: 'evenementen',
  trainersevaluatie: 'evaluatie',
  tornooien: 'tornooien',
  trainersontwikkeling: 'trainers',
  infrastructuur: 'materiaal',
  rapportage: 'rapportage',
  financieel: 'euro',
  communicatie: 'communicatie',
  formulieren: 'formulieren',
  huiswerk: 'huiswerk', cluboverzicht: 'spelers',
  medisch: 'medisch',
}
