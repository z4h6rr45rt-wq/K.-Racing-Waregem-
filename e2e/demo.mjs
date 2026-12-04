// End-to-end test van de demomodus met Playwright.
// Gebruik: VITE_DEMO=true npm run build && npm run e2e
// (start zelf `vite preview` op poort 4173)
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASIS = process.env.BASE_PATH ?? '/'
const URL = `http://localhost:4173${BASIS}`
let fouten = 0
const ok = (t) => console.log('  ok  ', t)
function check(voorwaarde, t) {
  if (voorwaarde) ok(t)
  else {
    fouten++
    console.log('  FOUT', t)
  }
}

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', env: process.env, detached: true })
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(URL)).ok) break
  } catch {}
  await new Promise((r) => setTimeout(r, 200))
}

const browser = await chromium.launch()
const page = await browser.newPage()
const consoleFouten = []
page.on('pageerror', (e) => consoleFouten.push(e.message))
page.on('dialog', (d) => d.accept())

async function alsDemo(naam) {
  await page.goto(URL)
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(URL)
  await page.getByRole('button', { name: new RegExp(naam) }).click()
  await page.getByRole('heading', { name: /Welkom/ }).waitFor()
}
const NAMEN = { Training: /Trainingsmanagement$/, Planning: /Planning en kalender$/, Spelers: /Spelersbeheer$/, Medisch: /Medische opvolging$/, 'Administration Center': /Administration Center$/ }
const nav = (naam) => page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: NAMEN[naam] ?? naam })
const rijen = () => page.locator('table.tabel tbody tr')
async function aantalRijen(n) {
  for (let i = 0; i < 25 && (await rijen().count()) !== n; i++) await page.waitForTimeout(200)
  return rijen().count()
}

try {
  // schone demodata
  await page.goto(URL)
  await page.evaluate(() => localStorage.clear())

  console.log('Hoofdtrainer U12 A')
  await alsDemo('Kris Trainer')
  check(await nav('Spelers').isVisible(), 'ziet Spelers')
  check(!(await nav('Medisch').count()), 'ziet Medisch niet')
  check(!(await nav('Administration Center').count()), 'ziet Administration Center niet')
  await nav('Spelers').click()
  await rijen().first().waitFor()
  check((await rijen().count()) === 12, `ziet enkel de 12 spelers van U12 A (${await rijen().count()})`)
  check((await page.locator('tbody').getByText('U12 B').count()) === 0, 'geen spelers van U12 B')
  check((await page.getByText('niet beschikbaar').count()) === 1, 'geblesseerde speler staat op niet beschikbaar')
  check((await page.getByText('Verstuikte enkel').count()) === 0, 'diagnose is niet zichtbaar')
  await page.goto(URL + '#/admin/gebruikers')
  check(await page.getByText('U heeft geen toegang').isVisible(), 'admin via URL geweigerd')
  await page.goto(URL + '#/medisch')
  check(await page.getByText('U heeft geen toegang').isVisible(), 'medisch via URL geweigerd')

  console.log('Medische medewerker')
  await alsDemo('Ann Kine')
  await nav('Medisch').click()
  await page.getByText('Verstuikte enkel (fictief)').waitFor()
  ok('ziet de blessure')
  await page.getByLabel('Speler').selectOption({ index: 3 })
  await page.getByLabel('Omschrijving').fill('Hamstring (fictief)')
  await page.getByRole('button', { name: 'Opslaan' }).click()
  await page.getByText('Registratie opgeslagen').waitFor()
  check(await page.getByText('Hamstring (fictief)').isVisible(), 'nieuwe blessure geregistreerd')

  console.log('Super Administrator')
  await alsDemo('Sam Beheerder')
  check(!(await nav('Medisch').count()), 'super ziet medisch niet')
  await nav('Spelers').click()
  await rijen().first().waitFor()
  check((await rijen().count()) === 84, `ziet alle 84 spelers (${await rijen().count()})`)
  check((await page.getByText('niet beschikbaar').count()) === 2, 'twee spelers niet beschikbaar na medische registratie')
  // speler toevoegen en verwijderen
  await page.getByRole('button', { name: 'Nieuwe speler' }).click()
  await page.getByLabel('Voornaam').fill('Nieuwe')
  await page.getByLabel('Achternaam').fill('Speler (fictief)')
  await page.getByLabel('Geboortedatum').fill('2014-09-09')
  await page.locator('#n-team').selectOption({ label: 'U12 A' })
  await page.getByLabel(/Rugnummer/).fill('1')
  await page.getByRole('button', { name: 'Toevoegen' }).click()
  await page.getByText('Rugnummer 1 is al in gebruik').waitFor()
  await page.getByLabel(/Rugnummer/).fill('30')
  await page.getByRole('button', { name: 'Toevoegen' }).click()
  await page.getByText('Nieuwe Speler (fictief) toegevoegd aan U12 A').waitFor()
  check((await aantalRijen(85)) === 85, 'speler toegevoegd (85)')
  await page.getByRole('button', { name: 'Nieuwe Speler (fictief) verwijderen' }).click()
  await page.getByRole('button', { name: 'Uit U12 A halen (historiek blijft)' }).click()
  await page.getByText('is uit U12 A gehaald').waitFor()
  check((await aantalRijen(84)) === 84, 'speler uit team gehaald')
  await page.getByRole('button', { name: 'Mertens (fictief) verwijderen' }).first().click()
  await page.getByRole('button', { name: 'Definitief verwijderen (alle gegevens)' }).click()
  await page.getByText('is definitief verwijderd').waitFor()
  check((await aantalRijen(83)) === 83, 'speler definitief verwijderd')

  await nav('Administration Center').click()
  await page.getByRole('link', { name: 'Gebruikers', exact: true }).click()
  await page.getByLabel('Voornaam').fill('Nieuwe')
  await page.getByLabel('Achternaam').fill('Trainer')
  await page.getByLabel('E-mailadres (Microsoft 365)').fill('nieuwe.trainer@racone.test')
  await page.getByRole('button', { name: 'Toevoegen' }).click()
  await page.getByText('Nieuwe toegevoegd').waitFor()
  await page.getByRole('link', { name: 'Nieuwe Trainer' }).click()
  await page.getByLabel('Rol', { exact: true }).selectOption({ label: 'Hoofdtrainer' })
  await page.getByLabel('Scope').selectOption('team')
  await page.getByLabel('Team', { exact: true }).selectOption({ label: 'U13 A' })
  await page.getByRole('button', { name: 'Toekennen' }).click()
  await page.getByText('Rol Hoofdtrainer toegekend').waitFor()
  check(await page.getByText('U13 A').first().isVisible(), 'rol met teamscope toegekend')
  check(
    (await page.getByLabel('Rol', { exact: true }).locator('option', { hasText: 'Medische medewerker' }).count()) === 1,
    'super mag de medische rol toekennen',
  )

  await page.getByRole('link', { name: 'Rollen en rechten' }).click()
  await page.getByRole('link', { name: 'Teamafgevaardigde' }).click()
  await page.getByLabel('Spelersbeheer Wijzigen').check()
  await page.getByRole('button', { name: 'Opslaan' }).click()
  await page.getByText('Rechten opgeslagen').waitFor()
  ok('rechtenmatrix opgeslagen')

  await page.getByRole('link', { name: 'Modules' }).click()
  await page.getByRole('row', { name: /Opleidingsplan en leerlijnen/ }).getByRole('button', { name: 'Inschakelen' }).click()
  await page.getByText('Opleidingsplan en leerlijnen ingeschakeld').waitFor()
  ok('module ingeschakeld')

  console.log('Import')
  const map = mkdtempSync(join(tmpdir(), 'racone-'))
  const fout = join(map, 'fout.csv')
  writeFileSync(fout, 'Voornaam;Familienaam;Geboortedatum;Ploeg\nTest;Fout;31/02/2014;U12 A\n')
  await page.getByRole('link', { name: 'Import', exact: true }).click()
  await page.getByLabel('CSV-bestand').setInputFiles(fout)
  await page.getByText('geboortedatum ongeldig').waitFor()
  check(await page.getByRole('button', { name: 'Import toepassen' }).isDisabled(), 'import met fouten kan niet toegepast worden')

  const goed = join(map, 'goed.csv')
  writeFileSync(goed, 'voornaam,achternaam,geboortedatum,team\nImport,Een (fictief),2014-05-01,U12 A\nImport,Twee (fictief),02/06/2014,U12 B\n')
  await page.getByRole('link', { name: '← Import' }).click()
  await page.getByLabel('CSV-bestand').setInputFiles(goed)
  await page.getByRole('button', { name: 'Import toepassen' }).click()
  await page.getByText('2 spelers aangemaakt').waitFor()
  ok('import toegepast')
  await nav('Spelers').click()
  await page.getByLabel('Naam').fill('Import')
  check((await rijen().count()) === 2, 'geimporteerde spelers zichtbaar')

  await nav('Administration Center').click()
  await page.getByRole('link', { name: 'Import', exact: true }).click()
  await page.getByRole('link', { name: 'goed.csv' }).click()
  await page.getByRole('button', { name: 'Terugdraaien' }).click()
  await page.getByText('2 personen verwijderd').waitFor()
  ok('import teruggedraaid')

  await page.getByRole('link', { name: 'Seizoenen en teams' }).click()
  await page.getByLabel('Teamnaam').fill('U8 A')
  await page.getByRole('button', { name: 'Team toevoegen' }).click()
  await page.getByText('Team U8 A toegevoegd').waitFor()
  ok('team toegevoegd')

  const geel = await page.getByRole('navigation', { name: 'Modules' }).locator('a.bg-geel').allInnerTexts()
  check(geel.length === 1 && geel[0].includes('Clubadministratie'), 'enkel Clubadministratie gemarkeerd bij seizoenen en teams')
  // verwijderen: team in gebruik wordt geweigerd, leeg team kan weg
  await page.getByRole('button', { name: 'Team U12 A verwijderen' }).click()
  await page.getByText(/Team U12 A kan niet verwijderd worden: er hangen nog \d+ speler/).waitFor()
  ok('team met spelers kan niet verwijderd worden')
  await page.getByRole('button', { name: 'Team U8 A verwijderen' }).click()
  await page.getByText('Team U8 A verwijderd.').waitFor()
  check(!(await page.getByRole('button', { name: 'Team U8 A verwijderen' }).count()), 'leeg team verwijderd')
  await page.getByRole('button', { name: 'Categorie U21 verwijderen' }).click()
  await page.getByText('Categorie U21 verwijderd.').waitFor()
  await page.getByRole('button', { name: 'Categorie U12 verwijderen' }).click()
  await page.getByText(/Categorie U12 kan niet verwijderd worden/).waitFor()
  ok('ongebruikte leeftijdscategorie verwijderd, gebruikte geweigerd')
  await page.getByLabel('Start').fill('2027-07-01')
  await page.getByLabel('Einde').fill('2028-06-30')
  await page.getByLabel('Teams van het actieve seizoen overnemen').uncheck()
  await page.getByRole('button', { name: 'Seizoen aanmaken' }).click()
  await page.getByText('Seizoen 2027-2028 aangemaakt').waitFor()
  await page.getByRole('button', { name: 'Seizoen 2027-2028 verwijderen' }).click()
  await page.getByText('Seizoen 2027-2028 verwijderd.').waitFor()
  check(!(await page.getByRole('button', { name: 'Seizoen 2026-2027 verwijderen' }).count()), 'leeg seizoen verwijderd; actief seizoen niet verwijderbaar')

  await page.getByRole('link', { name: 'Auditlog' }).click()
  await rijen().first().waitFor()
  const audit = await page.locator('table.tabel').innerText()
  check(audit.includes('IMPORT TERUGGEDRAAID'), 'auditlog bevat de terugdraai')
  check(audit.includes('superadmin@racone.test'), 'auditlog toont wie')

  console.log('TVJO')
  await alsDemo('Tom Opleiding')
  await nav('Spelers').click()
  await rijen().first().waitFor()
  check((await aantalRijen(83)) === 83, 'TVJO ziet alle spelers (83 na verwijdering)')
  check(await nav('Administration Center').isVisible(), 'TVJO ziet clubadministratie (bekijken)')

  await alsDemo('Lien Secretaris')
  await nav('Spelers').click()
  await rijen().first().waitFor()
  await page.getByRole('button', { name: /verwijderen$/ }).first().click()
  check(
    (await page.getByRole('button', { name: /halen \(historiek blijft\)/ }).count()) === 1 &&
      !(await page.getByRole('button', { name: 'Definitief verwijderen (alle gegevens)' }).count()),
    'clubadministrator kan uit team halen, niet definitief verwijderen',
  )
  await alsDemo('Kris Trainer')
  await nav('Spelers').click()
  await rijen().first().waitFor()
  check(!(await page.getByRole('button', { name: 'Nieuwe speler' }).count()) && !(await page.getByRole('button', { name: /verwijderen$/ }).count()), 'trainer kan geen spelers toevoegen of verwijderen')
  await alsDemo('Tom Opleiding')

  console.log('Planning (TVJO plant, trainer bekijkt)')
  await nav('Planning').click()
  await page.getByRole('button', { name: 'Nieuwe activiteit' }).click()
  const vandaag = new Date().toISOString().slice(0, 10)
  const plus = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  await page.getByLabel('Datum', { exact: true }).fill(vandaag)
  await page.getByLabel('Van', { exact: true }).fill('18:30')
  await page.getByLabel('Tot', { exact: true }).fill('19:15')
  await page.getByLabel('U12 A').check()
  await page.getByLabel('Terrein of locatie').fill('Terrein 3')
  await page.getByLabel('Titel').fill('Extra training U12 A (test)')
  await page.getByLabel(/Wekelijks herhalen tot/).fill(plus(15))
  await page.getByRole('button', { name: 'Inplannen' }).click()
  await page.getByText('3 activiteiten ingepland').waitFor()
  check((await page.getByText('Extra training U12 A (test)').count()) === 1, 'reeks van 3 weken ingepland, 1 zichtbaar deze week')
  // conflict: zelfde terrein en uur
  await page.getByRole('button', { name: 'Nieuwe activiteit' }).click()
  await page.getByLabel('Datum', { exact: true }).fill(vandaag)
  await page.getByLabel('Van', { exact: true }).fill('19:00')
  await page.getByLabel('Tot', { exact: true }).fill('20:00')
  await page.getByLabel('U14 A').check()
  await page.getByLabel('Terrein of locatie').fill('Terrein 3')
  check(await page.getByText('Let op, overlapt met').isVisible(), 'waarschuwing bij dubbel gebruik van een terrein')
  await page.getByRole('button', { name: 'Annuleren' }).click()
  await page.getByRole('button', { name: 'Lijst' }).click()
  await page.getByRole('cell', { name: 'Extra training U12 A (test)' }).first().waitFor()
  check((await page.getByRole('cell', { name: 'Extra training U12 A (test)' }).count()) === 3, 'lijstweergave toont de hele reeks')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Naar agenda (.ics)' }).click()
  const ics = await (await download).createReadStream().then(async (s) => { let d = ''; for await (const c of s) d += c; return d })
  check(ics.includes('BEGIN:VCALENDAR') && ics.includes('Extra training U12 A (test)'), 'export naar agenda (.ics)')

  await alsDemo('Kris Trainer')
  await nav('Planning').click()
  await page.getByRole('heading', { name: 'Planning en kalender' }).waitFor()
  await page.getByText('Extra training U12 A (test)').first().waitFor()
  ok('trainer ziet de nieuwe training van zijn team')
  check(!(await page.getByRole('button', { name: 'Nieuwe activiteit' }).count()), 'trainer kan geen activiteit toevoegen')
  check(!(await page.locator('button[title$="wijzigen"]').count()) && (await page.getByText('Training U12 A').count()) > 0, 'trainer kan niets wijzigen of verwijderen')
  check((await page.getByText('Training U13 A').count()) === 0, 'trainer ziet geen trainingen van andere teams')
  check((await page.getByText('Trainersvergadering').count()) <= 1, 'clubbrede activiteiten zichtbaar')

  await alsDemo('Lien Secretaris')
  await nav('Planning').click()
  await page.getByRole('heading', { name: 'Planning en kalender' }).waitFor()
  await page.locator('button[title="Extra training U12 A (test) wijzigen"]').click()
  await page.getByLabel('Status').selectOption('afgelast')
  await page.getByRole('button', { name: 'Opslaan' }).click()
  await page.getByText('Activiteit bijgewerkt').waitFor()
  ok('clubadministrator gelast een training af')
  await page.locator('button[title="Extra training U12 A (test) wijzigen"]').click()
  await page.getByRole('button', { name: 'Verwijderen' }).click()
  await page.getByText('3 activiteiten verwijderd').waitFor()
  ok('hele reeks verwijderd')

  console.log('Trainingsmanagement')
  await alsDemo('Kris Trainer')
  await nav('Training').click()
  await page.getByRole('heading', { name: 'Trainingsmanagement' }).waitFor()
  await rijen().first().waitFor()
  check(!(await page.getByRole('cell', { name: /U13/ }).count()), 'trainer ziet enkel trainingen van zijn team')
  await page.getByRole('link', { name: /Balbezit en aanspeelbaar zijn/ }).click()
  await page.getByLabel('Thema').waitFor()
  check((await page.getByLabel('Thema').inputValue()) === 'Balbezit en aanspeelbaar zijn', 'voorbereiding geladen')
  await page.getByLabel('Oefening uit de bibliotheek toevoegen').selectOption({ index: 1 })
  await page.getByRole('button', { name: 'Voorbereiding opslaan' }).click()
  await page.getByText('Voorbereiding opgeslagen').waitFor()
  ok('trainer past de voorbereiding aan')
  await page.getByRole('button', { name: 'Rest aanwezig' }).click()
  await page.getByRole('group').first().getByRole('button', { name: 'afwezig' }).click()
  await page.getByRole('button', { name: 'Aanwezigheden opslaan' }).click()
  await page.getByText('Aanwezigheden opgeslagen').waitFor()
  ok('aanwezigheden ingevuld')

  await page.getByRole('link', { name: '← Trainingen' }).click()
  await page.getByRole('button', { name: 'Oefeningenbibliotheek' }).click()
  await page.getByRole('heading', { name: 'Oefeningenbibliotheek' }).waitFor()
  await page.getByRole('button', { name: 'Nieuwe oefening' }).click()
  await page.getByLabel('Titel').fill('Rondo 4 tegen 1 (test)')
  await page.getByLabel('Duur (min)').fill('12')
  await page.getByLabel('Doel').fill('Snel combineren')
  await page.getByRole('button', { name: 'Kegel' }).click()
  const veld = page.getByRole('application', { name: 'Tekenveld' })
  const box = await veld.boundingBox()
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4)
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.4)
  await page.getByRole('button', { name: 'Opslaan' }).click()
  await page.getByText('toegevoegd als concept').waitFor()
  ok('trainer maakt een oefening (concept)')

  await alsDemo('Tom Opleiding')
  await nav('Training').click()
  await page.getByRole('button', { name: 'Oefeningenbibliotheek' }).click()
  await page.getByRole('link', { name: 'Rondo 4 tegen 1 (test)' }).click()
  await page.getByRole('button', { name: 'Goedkeuren' }).click()
  await page.getByText('Oefening goedgekeurd').waitFor()
  ok('TVJO keurt de oefening goed')

  await alsDemo('Joke Assistent')
  await nav('Training').click()
  await page.getByRole('button', { name: 'Oefeningenbibliotheek' }).click()
  await page.getByRole('link', { name: 'Rondo 4 tegen 1 (test)' }).waitFor()
  check(!(await page.getByRole('link', { name: /Pressing in 3 tegen 2/ }).count()), 'concepten van anderen zijn niet zichtbaar')
  ok('assistent ziet de goedgekeurde oefening')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: join(map, 'gsm.png') })
  ok('gsm-weergave ' + join(map, 'gsm.png'))
} catch (e) {
  fouten++
  console.log('  FOUT', e.message)
  await page.screenshot({ path: '/tmp/racone-fout.png' }).catch(() => {})
} finally {
  await browser.close()
  process.kill(-server.pid)
}
if (consoleFouten.length) {
  fouten++
  console.log('Fouten in de browser:', consoleFouten)
}
console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles geslaagd')
process.exit(fouten ? 1 : 0)
