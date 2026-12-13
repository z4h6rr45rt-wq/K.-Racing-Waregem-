// Trainingsfiche als PDF (A4), volledig in de browser gemaakt.
import type { jsPDF as JsPDF } from 'jspdf'
import { ONDERDELEN, isOnderdeel } from '../../data/opleiding'
import { heeftInhoud } from '../../data/schets'
import type { Blok, Oefening } from '../../data/training'
import { veldAfbeelding } from '../tekentool/schets/export'

export type Fiche = {
  titel: string
  datum: string // bv. "dinsdag 8 december 2026"
  uur: string
  team: string
  locatie: string
  thema: string
  doel: string
  /** bv. de week uit het sportief jaarplan: per veld een titel, kleur en tekst */
  focus: { titel: string; onderdelen: { naam: string; kleur: string; tekst: string; leerdoelen: string[] }[] } | null
  blokken: (Blok & { oefening?: Oefening })[]
  evaluatie: string
}

const ROOD: [number, number, number] = [200, 16, 46]
const GEEL: [number, number, number] = [255, 209, 0]
const GRIJS: [number, number, number] = [100, 100, 110]
const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]

async function logo(): Promise<string | null> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}logo-klein.png`)
    if (!r.ok) return null
    const b = await r.blob()
    return await new Promise((ok) => {
      const f = new FileReader()
      f.onload = () => ok(String(f.result))
      f.onerror = () => ok(null)
      f.readAsDataURL(b)
    })
  } catch {
    return null
  }
}

/** Tekens die de standaardletter van PDF niet kent vervangen */
const veilig = (t: string) => t.replace(/[→⟶]/g, '->').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff–—€…•]/g, '')

export async function maakTrainingsPdf(f: Fiche): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc: JsPDF = new jsPDF({ unit: 'mm', format: 'a4' })
  const B = 210
  const H = 297
  const M = 14
  const breed = B - 2 * M
  let y = 0

  const tekst = (t: string, x: number, yy: number, o: { size?: number; bold?: boolean; kleur?: [number, number, number]; max?: number } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal')
    doc.setFontSize(o.size ?? 10)
    doc.setTextColor(...(o.kleur ?? [20, 20, 25]))
    const regels = doc.splitTextToSize(veilig(t), o.max ?? breed) as string[]
    doc.text(regels, x, yy)
    return regels.length * (o.size ?? 10) * 0.42
  }
  const hoogte = (t: string, size: number, max: number) => {
    doc.setFontSize(size)
    return (doc.splitTextToSize(veilig(t), max) as string[]).length * size * 0.42
  }
  const ruimte = (nodig: number) => {
    if (y + nodig > H - 16) {
      doc.addPage()
      y = 16
    }
  }

  // Kop
  doc.setFillColor(...ROOD)
  doc.rect(0, 0, B, 30, 'F')
  doc.setFillColor(...GEEL)
  doc.rect(0, 30, B, 1.2, 'F')
  // Clublogo rechtsboven
  const l = await logo()
  const x = M
  const logoRuimte = l ? 19 : 0
  if (l) doc.addImage(l, 'PNG', B - M - 13.75, 4, 13.75, 22)
  tekst('TRAININGSFICHE', x, 11, { size: 9, bold: true, kleur: [255, 230, 230] })
  tekst(f.titel, x, 18.5, { size: 16, bold: true, kleur: [255, 255, 255], max: B - x - M - logoRuimte })
  tekst([f.datum, f.uur, f.team, f.locatie].filter(Boolean).join('  ·  '), x, 25, { size: 9.5, kleur: [255, 255, 255], max: B - x - M - logoRuimte })
  y = 40

  if (f.thema || f.doel) {
    if (f.thema) y += tekst(`Thema: ${f.thema}`, M, y, { size: 12, bold: true }) + 1
    if (f.doel) y += tekst(`Doel: ${f.doel}`, M, y, { size: 10 }) + 1
    y += 3
  }

  // Focus volgens jaarplan
  if (f.focus && f.focus.onderdelen.length) {
    const kol = (breed - 6) / 2
    const blokH = (o: Fiche['focus'] & object) =>
      o.onderdelen.map((d) => 5 + (d.tekst ? hoogte(d.tekst, 9, kol - 4) : 0) + d.leerdoelen.reduce((s, ld) => s + hoogte(`• ${ld}`, 8.5, kol - 6), 0) + 2)
    const hs = blokH(f.focus)
    const rijen: number[] = []
    for (let i = 0; i < hs.length; i += 2) rijen.push(Math.max(hs[i], hs[i + 1] ?? 0))
    const totaal = 9 + rijen.reduce((a, b) => a + b, 0) + 2
    ruimte(totaal)
    doc.setFillColor(248, 248, 250)
    doc.setDrawColor(220, 220, 228)
    doc.roundedRect(M, y, breed, totaal, 2, 2, 'FD')
    tekst(f.focus.titel, M + 4, y + 6, { size: 10.5, bold: true, kleur: ROOD })
    let yy = y + 11
    f.focus.onderdelen.forEach((d, i) => {
      const kx = M + 4 + (i % 2) * (kol + 2)
      const ky = yy
      doc.setFillColor(...hex(d.kleur))
      doc.rect(kx, ky - 3, 1.2, 4, 'F')
      tekst(d.naam.toUpperCase(), kx + 2.5, ky, { size: 8.5, bold: true, kleur: hex(d.kleur) })
      let dy = ky + 4.5
      if (d.tekst) dy += tekst(d.tekst, kx, dy, { size: 9, max: kol - 4 })
      for (const ld of d.leerdoelen) dy += tekst(`• ${ld}`, kx + 1, dy, { size: 8.5, kleur: GRIJS, max: kol - 6 })
      if (i % 2 === 1 || i === f.focus!.onderdelen.length - 1) yy += rijen[Math.floor(i / 2)]
    })
    y += totaal + 6
  }

  // Verloop
  const duur = f.blokken.reduce((s, b) => s + b.duur, 0)
  ruimte(12)
  tekst('Verloop van de training', M, y, { size: 12, bold: true })
  doc.setFontSize(10)
  doc.setTextColor(...GRIJS)
  doc.text(`${duur} min`, B - M, y, { align: 'right' })
  y += 3
  doc.setDrawColor(...ROOD)
  doc.setLineWidth(0.6)
  doc.line(M, y, B - M, y)
  y += 6

  let start = 0
  for (const [i, b] of f.blokken.entries()) {
    const o = b.oefening
    // schets, of anders de foto van een tekening op papier
    const metFoto = !!o?.foto && !heeftInhoud(o.schets)
    const metSchets = (!!o && heeftInhoud(o.schets)) || metFoto
    const tekstBreed = metSchets ? breed - 12 - 85 : breed - 12
    const regels: { t: string; size: number; bold?: boolean; kleur?: [number, number, number] }[] = []
    if (b.notitie) regels.push({ t: b.notitie, size: 9, kleur: ROOD })
    if (o?.doel) regels.push({ t: `Doel: ${o.doel}`, size: 9 })
    if (o?.beschrijving) regels.push({ t: o.beschrijving, size: 9 })
    if (o?.coaching) regels.push({ t: `Coaching: ${o.coaching}`, size: 9, kleur: GRIJS })
    if (o?.materiaal || o?.spelers) regels.push({ t: [o.spelers && `Spelers: ${o.spelers}`, o.materiaal && `Materiaal: ${o.materiaal}`].filter(Boolean).join('   '), size: 8.5, kleur: GRIJS })
    const tekstH = 7 + regels.reduce((s, r) => s + hoogte(r.t, r.size, tekstBreed) + 1, 0)
    const schetsH = metSchets ? (80 * 64) / 100 : 0
    const h = Math.max(tekstH, schetsH) + 4
    ruimte(h)

    // nummer en tijd
    doc.setFillColor(...ROOD)
    doc.circle(M + 4, y - 1.2, 4, 'F')
    tekst(String(i + 1), M + 4 - (i + 1 >= 10 ? 2 : 1), y + 0.2, { size: 9, bold: true, kleur: [255, 255, 255], max: 10 })
    tekst(`${start}'-${start + b.duur}'`, M + 0.5, y + 7, { size: 7, kleur: GRIJS, max: 12 })
    start += b.duur

    const tx = M + 12
    const ond = b.onderdeel && isOnderdeel(b.onderdeel) ? ONDERDELEN[b.onderdeel] : null
    tekst(b.titel || 'Blok', tx, y, { size: 11, bold: true, max: tekstBreed - 20 })
    tekst(`${b.deel ? `${b.deel}  ·  ` : ''}${b.duur} min${ond ? `  ·  ${ond.naam}` : ''}${o ? `  ·  ${o.categorie}` : ''}`, tx, y + 4.5, { size: 8.5, kleur: ond ? hex(ond.kleur) : GRIJS, max: tekstBreed })
    let ty = y + 9.5
    for (const r of regels) ty += tekst(r.t, tx, ty, { size: r.size, kleur: r.kleur, max: tekstBreed }) + 1

    if (metFoto) {
      try {
        const { width, height } = doc.getImageProperties(o!.foto!)
        const f = Math.min(80 / width, schetsH / height)
        doc.addImage(o!.foto!, 'JPEG', B - M - 80 + (80 - width * f) / 2, y - 4 + (schetsH - height * f) / 2, width * f, height * f)
      } catch {
        // foto niet leesbaar: de rest van de PDF gaat gewoon door
      }
    } else if (metSchets) {
      const png = await veldAfbeelding(o!.schets)
      doc.addImage(png, 'PNG', B - M - 80, y - 4, 80, schetsH)
    }
    y += h
    doc.setDrawColor(225, 225, 232)
    doc.setLineWidth(0.2)
    doc.line(M, y - 3, B - M, y - 3)
    y += 2
  }

  if (f.evaluatie) {
    ruimte(20)
    y += tekst('Evaluatie', M, y, { size: 11, bold: true }) + 1
    y += tekst(f.evaluatie, M, y, { size: 9.5 })
  }
  // Notitieruimte voor op het veld
  ruimte(30)
  y += 4
  tekst('Notities', M, y, { size: 10, bold: true, kleur: GRIJS })
  doc.setDrawColor(200, 200, 208)
  for (let k = 1; k <= 4 && y + k * 7 < H - 16; k++) doc.line(M, y + k * 7, B - M, y + k * 7)

  // Voettekst
  const n = doc.getNumberOfPages()
  for (let p = 1; p <= n; p++) {
    doc.setPage(p)
    doc.setFontSize(7.5)
    doc.setTextColor(...GRIJS)
    doc.text(veilig(`K. Racing Waregem  ·  ${f.titel}  ·  ${f.datum}`), M, H - 8)
    doc.text(`${p}/${n}`, B - M, H - 8, { align: 'right' })
  }
  return doc.output('blob')
}
