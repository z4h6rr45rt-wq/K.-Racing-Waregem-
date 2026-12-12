// Waarom heeft een team vandaag geen spelers? Uitleg voor een lege spelerslijst (Evaluaties, POP/PAP).

type Lid = { teamId: string; persoonId: string; van: string; tot: string | null }

export function geenSpelersUitleg(st: Lid[], teamId: string, nu: string): string {
  const leden = st.filter((x) => x.teamId === teamId)
  const later = leden.filter((x) => x.van > nu)
  const voorbij = leden.filter((x) => x.van <= nu && x.tot && x.tot < nu)
  const datum = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
  if (later.length) {
    const eerste = later.map((x) => x.van).sort()[0]
    return `Er staan ${new Set(later.map((x) => x.persoonId)).size} speler(s) in dit team vanaf ${datum(eerste)}; vóór die datum verschijnen ze hier niet. Pas de startdatum aan in Spelersbeheer als ze nu al in het team zitten.`
  }
  if (voorbij.length) return `De ${new Set(voorbij.map((x) => x.persoonId)).size} speler(s) van dit team zitten er niet meer in (einddatum voorbij). Zet de spelers van nu in het team via Spelersbeheer.`
  return 'Er zitten nog geen spelers in dit team. Zet ze in het team via Spelersbeheer (kolom Team of In team zetten).'
}
