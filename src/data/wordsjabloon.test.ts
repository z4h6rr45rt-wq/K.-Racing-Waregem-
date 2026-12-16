import { describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { leeftijdenUit, naarDataUrl, onbekendeVelden, sjablonenVoor, templateUitDocument, uitDataUrl, veldenIn, vulSjabloon, vulXml, type Sjabloon } from './wordsjabloon'
import { leegTrainersWaarden, popVeldnamen, popWaarden, spelersWaarden, trainersVeldnamen, trainersWaarden } from './sjabloonvelden'
import type { TrainerEvaluatie } from './trainersevaluatie'
import type { Formulier } from './evaluaties'
import { leesDoelen, leesOpvolging } from './iop'

const p = (...runs: string[]) => `<w:p><w:pPr/>${runs.map((r) => `<w:r><w:rPr><w:b/></w:rPr><w:t>${r}</w:t></w:r>`).join('')}</w:p>`
const rij = (...cellen: string[]) => `<w:tr>${cellen.map((c) => `<w:tc>${p(c)}</w:tc>`).join('')}</w:tr>`
const doc = (body: string) => `<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>`
const docx = (body: string, kop = '') =>
  zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'word/document.xml': strToU8(doc(body)), ...(kop ? { 'word/header1.xml': strToU8(`<w:hdr>${p(kop)}</w:hdr>`) } : {}), 'word/media/x.png': new Uint8Array([1, 2, 3]) })
const tekst = (xml: string) => [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|')

describe('Word-sjabloon invullen', () => {
  it('vult een veld in, ook als Word het over meerdere stukjes verdeelde', () => {
    const uit = vulXml(doc(p('Trainer: {tr', 'ainer', '}')), { trainer: 'Kris & Co <test>' })
    expect(uit).toContain('Trainer: Kris &amp; Co &lt;test&gt;')
    expect(uit).toContain('<w:b/>') // opmaak van het eerste stukje blijft
    expect(tekst(uit)).toBe('Trainer: Kris &amp; Co &lt;test&gt;||')
  })
  it('laat tabs en de tekst rond een veld op hun plaats', () => {
    const xml = doc('<w:p><w:r><w:t>Club</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>Seizoen {sei</w:t></w:r><w:r><w:t>zoen} en {x}</w:t></w:r></w:p>')
    const uit = vulXml(xml, { seizoen: '2030', x: 'y' })
    expect(uit).toContain('<w:t xml:space="preserve">Club</w:t></w:r><w:r><w:tab/></w:r>')
    expect(tekst(uit)).toBe('Club|Seizoen 2030| en y')
  })
  it('laat onbekende velden en gewone tekst staan; regeleinde wordt een <w:br/>', () => {
    const uit = vulXml(doc(p('{onbekend} {x}') + p('Geen veld {}')), { x: 'a\nb' })
    expect(uit).toContain('{onbekend} a</w:t><w:br/><w:t xml:space="preserve">b')
    expect(uit).toContain('Geen veld {}')
  })
  it('herhaalt een tabelrij met {#lijst}; lege lijst geeft één lege rij', () => {
    const body = `<w:tbl>${rij('Kop')}${rij('{#rijen}{titel}', '{score}{/rijen}')}</w:tbl>`
    const uit = vulXml(doc(body), { rijen: [{ titel: 'A', score: '3' }, { titel: 'B', score: 'n.v.t.' }] })
    expect(tekst(uit)).toBe('Kop|A|3|B|n.v.t.')
    expect(tekst(vulXml(doc(body), { rijen: [] }))).toBe('Kop||')
  })
  it('vult ook kop- en voettekst, laat afbeeldingen ongemoeid en vindt de velden', () => {
    const bron = docx(p('{trainer}') + `<w:tbl>${rij('{#werkpunten}{werkpunt}{/werkpunten}')}</w:tbl>`, 'Evaluatie · {seizoen}')
    expect(veldenIn(bron)).toEqual(['#werkpunten', 'seizoen', 'trainer', 'werkpunt'])
    const uit = unzipSync(vulSjabloon(bron, { trainer: 'Kris', seizoen: '2030-2031', werkpunten: [{ werkpunt: 'X' }] }))
    expect(strFromU8(uit['word/header1.xml'])).toContain('Evaluatie · 2030-2031')
    expect(tekst(strFromU8(uit['word/document.xml']))).toBe('Kris|X')
    expect([...uit['word/media/x.png']]).toEqual([1, 2, 3])
    expect(() => vulSjabloon(strToU8('geen zip'), {})).toThrow(/geen Word-bestand/)
    expect(uitDataUrl(naarDataUrl(bron))).toEqual(bron)
  })
  it('kiest de sjablonen voor een doel en formulier (specifieke eerst, enkel actieve)', () => {
    const s = (id: string, extra: Partial<Sjabloon>): Sjabloon => ({ id, naam: id, doel: 'spelersevaluatie', formulierId: '', bestandsnaam: '', bestand: '', actief: true, door: '', ...extra })
    const alle = [s('alg', {}), s('f1', { formulierId: 'f1' }), s('f2', { formulierId: 'f2' }), s('uit', { actief: false }), s('tr', { doel: 'trainersevaluatie' })]
    expect(sjablonenVoor(alle, 'spelersevaluatie', 'f1').map((x) => x.id)).toEqual(['f1', 'alg'])
    expect(sjablonenVoor(alle, 'trainersevaluatie').map((x) => x.id)).toEqual(['tr'])
  })
})

describe('velden per soort evaluatie', () => {
  const e: TrainerEvaluatie = {
    id: 'e', trainerId: 't', teamId: 'team', evaluatorId: 'v', seizoenId: 's', moment: 'eind', gespreksdatum: '2031-05-10', status: 'afgesloten',
    spelvorm: { naam: '5v5', diploma: 'Diploma X', accentInhoud: '', accentWedstrijd: '' }, behaaldDiploma: 'Diploma Y',
    competenties: [
      { id: 'b', nummer: 2, titel: 'Twee', criteria: '', niveaus: ['', '', '', ''], actief: true },
      { id: 'a', nummer: 1, titel: 'Een', criteria: '', niveaus: ['', '', '', ''], actief: true },
      { id: 'c', nummer: 3, titel: 'Uit', criteria: '', niveaus: ['', '', '', ''], actief: false },
    ],
    schaal: [{ nummer: 1, naam: 'laag', omschrijving: '' }],
    scores: { a: { zelf: 3, evaluator: 1, zelfToelichting: 'zt', evaluatorToelichting: 'et' }, b: { zelf: 'nvt' } },
    observaties: [{ id: 'o1', type: 'training', datum: '2031-04-01', notitie: '' }, { id: 'o2', type: 'wedstrijd', datum: '2031-04-05', notitie: '' }],
    sterktes: 'Sterk', werkpunten: [{ id: 'w', werkpunt: 'WP', actie: 'Act', ondersteuning: 'Ond', deadline: '2031-06-01' }],
    opvolging: { oud: { gehaald: 'ja', opmerking: 'ok' } }, akkoordTrainer: '2031-05-11', akkoordEvaluator: '', log: [], gearchiveerd: false, door: '',
  }
  const vorige = { ...e, id: 'v0', werkpunten: [{ id: 'oud', werkpunt: 'Oud WP', actie: '', ondersteuning: '', deadline: '' }] }
  const ctx = { trainer: 'Kris', evaluator: 'Tom', ploeg: 'U9', seizoen: '2030-2031', vorige, evaluatorZichtbaar: true, datum: (x: string) => `D${x}`, vandaag: '2031-05-12' }

  it('trainersevaluatie: gegevens, competenties op nummer, werkpunten, opvolging en akkoord', () => {
    const w = trainersWaarden(e, ctx)
    expect(w).toMatchObject({ trainer: 'Kris', ploeg_en_spelvorm: 'U9 · 5v5', moment: 'Eindgesprek (mei)', vereist_diploma: 'Diploma X', trainingen: 'D2031-04-01', wedstrijden: 'D2031-04-05' })
    expect(w).toMatchObject({ c1_titel: 'Een', c1_zelf: '3', c1_evaluator: '1', c1_toelichting: 'Trainer: zt\nEvaluator: et', c2_titel: 'Twee', c2_zelf: 'n.v.t.', c3_titel: '', c12_zelf: '' })
    expect(w).toMatchObject({ w1_werkpunt: 'WP', w1_deadline: 'D2031-06-01', w2_werkpunt: '', v1_werkpunt: 'Oud WP', v1_gehaald: 'ja', v1_opmerking: 'ok' })
    expect(w).toMatchObject({ akkoord_trainer_naam: 'Kris', akkoord_trainer_datum: 'D2031-05-11', akkoord_evaluator_naam: '', akkoord_evaluator_datum: '' })
    expect(trainersVeldnamen()).toContain('#competenties')
  })
  it('de trainer ziet de score van de evaluator niet vóór het gesprek; leeg formulier is blank', () => {
    const w = trainersWaarden(e, { ...ctx, evaluatorZichtbaar: false })
    expect(w).toMatchObject({ c1_zelf: '3', c1_evaluator: '', c1_toelichting: 'Trainer: zt', c1_toelichting_evaluator: '' })
    expect(trainersWaarden(e, { ...ctx, zelfZichtbaar: false })).toMatchObject({ c1_zelf: '', c1_evaluator: '1', c1_toelichting: 'Evaluator: et' })
    const leeg = trainersWaarden(null, { ...ctx, trainer: '', vorige: undefined })
    expect(leeg).toMatchObject({ trainer: '', c1_titel: '', w1_werkpunt: '', moment: '' })
    expect(leegTrainersWaarden(e, '2030-2031', (x) => x, '')).toMatchObject({ seizoen: '2030-2031', moment: '', status: '', c1_titel: 'Een', c1_zelf: '', trainer: '', schaal: '1 laag' })
    expect(onbekendeVelden(['trainer', 'c1_zelf', 'iets'], trainersVeldnamen())).toEqual(['iets'])
  })
  it('tekstblokken: in volgorde van nummer, met dezelfde zichtbaarheid als de scores', () => {
    const tb = {
      ...e,
      tekstblokken: [
        { id: 's', nummer: 8, titel: 'Samenvatting', uitleg: '', invuller: 'evaluator' as const, actief: true },
        { id: 'f', nummer: 7, titel: 'Feedback', uitleg: '', invuller: 'trainer' as const, actief: true },
      ],
      teksten: { s: 'Goed seizoen', f: 'Meer overleg' },
    }
    expect(trainersWaarden(tb, ctx)).toMatchObject({ t1_nummer: '7', t1_titel: 'Feedback', t1_tekst: 'Meer overleg', t2_titel: 'Samenvatting', t2_tekst: 'Goed seizoen', t6_titel: '' })
    expect(trainersWaarden(tb, { ...ctx, evaluatorZichtbaar: false })).toMatchObject({ t1_tekst: 'Meer overleg', t2_tekst: '' })
    expect(trainersWaarden(tb, { ...ctx, zelfZichtbaar: false })).toMatchObject({ t1_tekst: '', t2_tekst: 'Goed seizoen' })
    expect(trainersWaarden(e, ctx)).toMatchObject({ t1_titel: '', t1_tekst: '' })
    expect(trainersVeldnamen()).toEqual(expect.arrayContaining(['#tekstblokken', 't1_tekst', 'tekst']))
  })
  it('spelersevaluatie: criteria met score, zelfscore en opmerking', () => {
    const f: Formulier = { id: 'f', naam: 'Form', leeftijden: [], doelgroep: 'alle', schaal: { max: 4, labels: ['a', 'b', 'c', 'd'] }, criteria: [{ id: 'k', rubriek: 'techniek', titel: 'Pas', uitleg: '' }], actief: true, door: '', zelfscore: true }
    const w = spelersWaarden({ id: 'x', persoonId: 'p', teamId: 't', formulierId: 'f', periode: 'P1', datum: '2031-01-01', scores: { k: 3 }, zelfscores: { k: 4 }, opmerkingen: { k: 'goed' }, nvt: [], sterktes: 'S', werkpunten: 'W', status: 'concept', door: '', goedgekeurdDoor: '', feedback: '' }, f, { speler: 'Sam', team: 'U9', seizoen: 's', door: 'd', goedgekeurdDoor: '', datum: (x) => x, vandaag: '' })
    expect(spelersWaarden({ id: 'x', persoonId: 'p', teamId: 't', formulierId: 'f', periode: '', datum: '', scores: {}, opmerkingen: {}, nvt: ['k'], sterktes: '', werkpunten: '', status: 'concept', door: '', goedgekeurdDoor: '', feedback: '' }, { ...f, criteria: [{ ...f.criteria[0], categorie: 'Cat' }] }, { speler: '', team: '', seizoen: '', door: '', goedgekeurdDoor: '', datum: (x) => x, vandaag: '' })).toMatchObject({ k1_score: 'n.v.t.', k1_categorie: 'Cat' })
    expect(w).toMatchObject({ speler: 'Sam', formulier: 'Form', schaal: '1 a · 2 b · 3 c · 4 d', k1_rubriek: 'Techniek', k1_titel: 'Pas', k1_score: '3', k1_zelfscore: '4', k1_opmerking: 'goed', k2_titel: '' })
  })
})

describe('inhoud overnemen uit een Word-document', () => {
  const tbl = (...rijen: string[][]) => `<w:tbl>${rijen.map((r) => rij(...r)).join('')}</w:tbl>`
  it('herkent schaal, competenties en spelvormen (fictieve inhoud)', () => {
    const body =
      p('Inleiding') +
      tbl(['Score', 'Niveau', 'Omschrijving'], ['1', 'Laag', 'Weinig'], ['2', 'Midden', 'Soms'], ['3', 'Goed', 'Vaak'], ['4', 'Top', 'Altijd']) +
      p('1. Eerste competentie') + p('Criteria: ', 'doet A, doet B') +
      tbl(['Score', 'Wat je ziet'], ['1', 'n1'], ['2', 'n2'], ['3', 'n3'], ['4', 'n4']) +
      p('2. Tweede') + tbl(['Score', 'Wat je ziet'], ['1', 'x1'], ['4', 'x4']) +
      tbl(['Spelvorm', 'Diploma', 'Inhoud', 'Wedstrijd'], ['3v3', 'Geen', 'i1', 'w1'], ['11v11 U14-U15', 'Dipl', 'i2', 'w2'])
    const t = templateUitDocument(docx(body))
    expect(t.schaal).toEqual([{ nummer: 1, naam: 'Laag', omschrijving: 'Weinig' }, { nummer: 2, naam: 'Midden', omschrijving: 'Soms' }, { nummer: 3, naam: 'Goed', omschrijving: 'Vaak' }, { nummer: 4, naam: 'Top', omschrijving: 'Altijd' }])
    expect(t.competenties).toEqual([
      { nummer: 1, titel: 'Eerste competentie', criteria: 'doet A, doet B', niveaus: ['n1', 'n2', 'n3', 'n4'] },
      { nummer: 2, titel: 'Tweede', criteria: '', niveaus: ['x1', '', '', 'x4'] },
    ])
    expect(t.spelvormen).toEqual([
      { naam: '3v3', diploma: 'Geen', accentInhoud: 'i1', accentWedstrijd: 'w1', leeftijden: [] },
      { naam: '11v11 U14-U15', diploma: 'Dipl', accentInhoud: 'i2', accentWedstrijd: 'w2', leeftijden: ['U14', 'U15'] },
    ])
    expect(leeftijdenUit('U8 en U10-U11')).toEqual(['U8', 'U10', 'U11'])
  })
})

describe('Word-sjabloon POP/PAP', () => {
  const iop = {
    doelen: leesDoelen(JSON.stringify([{ id: 'd1', titel: 'Passing met links', rubriek: 'techniek', acties: 'Muurtje thuis', deadline: '2027-01-15', status: 'loopt' }])),
    opvolging: leesOpvolging(JSON.stringify([{ datum: '2026-12-01', door: 'kris@x.test', tekst: 'Goed bezig', doelId: 'd1' }])),
    afspraken: 'Elke week 10 minuten oefenen',
    besproken: '2026-11-20',
    status: 'actief' as const,
  }
  const c = { speler: 'Lotte (fictief)', team: 'U12 A', seizoen: '2026-2027', datum: (x: string) => x.split('-').reverse().join('/'), naam: () => 'Kris Trainer', vandaag: '2026-12-16', opvolging: false }
  it('vult de doelen en afspraken in, de opvolging enkel op vraag', () => {
    const w = popWaarden(iop, c)
    expect([w.speler, w.d1_titel, w.d1_rubriek, w.d1_aanpak, w.d1_deadline, w.d1_status, w.d2_titel, w.besproken, w.bereikt, w.aantal_doelen]).toEqual(['Lotte (fictief)', 'Passing met links', 'Techniek', 'Muurtje thuis', '15/01/2027', 'Loopt', '', '20/11/2026', '0', '1'])
    expect(w.opvolging).toEqual([])
    expect(popWaarden(iop, { ...c, opvolging: true }).opvolging).toEqual([{ datum: '01/12/2026', door: 'Kris Trainer', doel: '1. Passing met links', tekst: 'Goed bezig' }])
  })
  it('kent alle velden die het invult', () => {
    const namen = popVeldnamen()
    for (const v of ['speler', 'afspraken', 'd10_status', '#doelen', '#opvolging', 'aanpak', 'tekst']) expect(namen).toContain(v)
    const xml = '<w:p><w:r><w:t>{speler}: {d1_titel} ({d1_status})</w:t></w:r></w:p>'
    expect(vulXml(xml, popWaarden(iop, c))).toContain('Lotte (fictief): Passing met links (Loopt)')
  })
})
