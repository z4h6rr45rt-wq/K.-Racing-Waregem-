// End-to-end test van de lege proefomgeving (demo zonder voorbeelden) met Playwright.
// Gebruik: VITE_DEMO=true npm run build && npm run e2e:leeg
// (start zelf `vite preview` op poort 4173)
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASIS = process.env.BASE_PATH ?? '/'
const URL = `http://localhost:4173${BASIS}`
let fouten = 0
function check(voorwaarde, t) {
  if (voorwaarde) console.log('  ok  ', t)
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

try {
  console.log('Lege proefomgeving')
  await page.goto(URL)
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.goto(URL)
  await page.getByRole('heading', { name: 'Proefomgeving' }).waitFor()
  check(!(await page.getByRole('button', { name: /Kris Trainer|Tom Opleiding/ }).count()), 'geen fictieve gebruikers om uit te kiezen')
  await page.getByRole('button', { name: 'Starten als beheerder' }).click()
  await page.getByRole('heading', { name: 'App inrichten' }).waitFor()
  await page.getByLabel('Voornaam', { exact: true }).fill('Eerste')
  await page.getByLabel('Achternaam').fill('Beheerder')
  await page.getByRole('button', { name: 'Inrichten' }).click()
  await page.getByRole('heading', { name: /Welkom/ }).waitFor()
  check((await page.getByText('Proefomgeving', { exact: true }).count()) === 1, 'herkenbaar als proefomgeving')

  // Elke module openen: geen voorbeeldgegevens en geen fouten
  const menu = page.getByRole('navigation', { name: 'Modules' })
  const links = await menu.getByRole('link').evaluateAll((as) => as.map((a) => ({ naam: a.textContent.trim(), href: a.getAttribute('href') })))
  check(links.length >= 20, `alle modules staan aan (${links.length} in het menu)`)
  const metVoorbeeld = []
  for (const l of links) {
    await page.goto(URL + l.href)
    await page.waitForTimeout(400)
    const tekst = await page.locator('main').innerText()
    if (/fictief|racone\.test.*(Kris|Joke|Tom)|U12 A/i.test(tekst)) metVoorbeeld.push(l.naam)
  }
  check(!metVoorbeeld.length, `geen fictieve voorbeelden in de modules${metVoorbeeld.length ? ': ' + metVoorbeeld.join(', ') : ''}`)

  await page.goto(URL + '#/spelers')
  await page.waitForTimeout(400)
  check((await page.locator('table.tabel tbody tr').count()) === 0, 'Spelersbeheer is leeg')
  await page.goto(URL + '#/admin/teams')
  await page.waitForTimeout(400)
  check((await page.locator('main').getByText(/^U\d+ [A-Z]$/).count()) === 0, 'geen teams')

  // Bestaande installatie zonder de module Huiswerk (kwam met een update): toevoegen en inschakelen
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('racone-leeg-v1'))
    d.modules = d.modules.filter((m) => m.Code !== 'huiswerk')
    localStorage.setItem('racone-leeg-v1', JSON.stringify(d))
  })
  await page.goto(URL + '#/admin/modules')
  await page.reload()
  const nieuweModules = page.getByRole('region', { name: 'Nieuwe modules' })
  await nieuweModules.getByRole('button', { name: 'Huiswerk toevoegen' }).click()
  await page.getByText(/Huiswerk toegevoegd/).waitFor()
  check(!(await nieuweModules.count()), 'nieuwe module uit een update toegevoegd')
  await page.getByRole('row', { name: /Huiswerk/ }).getByRole('button', { name: 'Inschakelen' }).click()
  await page.getByText(/Huiswerk ingeschakeld/).waitFor()
  check((await menu.getByRole('link', { name: /Huiswerk/ }).count()) === 1, 'module Huiswerk ingeschakeld en in het menu')

  // Back-up: herinnering, downloaden
  await page.goto(URL + '#/admin')
  check((await page.getByText('Je hebt nog geen back-up gemaakt.').count()) === 1, 'herinnering om een back-up te maken')
  await page.getByRole('link', { name: 'Back-up', exact: true }).first().click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back-up downloaden' }).click()])
  const backupPad = join(mkdtempSync(join(tmpdir(), 'racone-')), dl.suggestedFilename())
  await dl.saveAs(backupPad)
  check(/^racone-backup-\d{4}-\d{2}-\d{2}-\d{4}\.json$/.test(dl.suggestedFilename()) && (await page.getByText(/Laatste back-up: \d/).count()) === 1, 'back-up gedownload')
  await page.goto(URL + '#/admin')
  check(!(await page.getByText('Je hebt nog geen back-up gemaakt.').count()), 'herinnering verdwijnt na de back-up')

  // Automatische back-up (elke dag om 22u00): een verouderde laatste back-up geeft meteen een nieuwe in de browser
  await page.evaluate(() => localStorage.setItem('racone-auto-backup-laatste|racone-leeg-v1', '2000-01-01T00:00:00.000Z'))
  await page.reload()
  await page.waitForFunction(() => (localStorage.getItem('racone-auto-backup-laatste|racone-leeg-v1') || '') > '2001')
  await page.getByRole('link', { name: 'Back-up', exact: true }).first().click()
  await page.getByRole('list', { name: 'Automatische back-ups' }).waitFor()
  check(
    (await page.getByRole('list', { name: 'Automatische back-ups' }).getByRole('listitem').count()) === 1 &&
      (await page.getByText(/Laatste automatische back-up: \d/).count()) === 1,
    'automatische back-up gemaakt en zichtbaar',
  )
  await page.getByLabel('Bestand om te vergelijken (.json)').setInputFiles(backupPad)
  await page.getByText(/is gelijk aan wat in deze browser staat\./).waitFor()
  check((await page.getByText(/De back-up is gemaakt op .* en bevat \d+ items in \d+ lijsten\. Nu staan er \d+ items in deze browser\./).count()) === 1, 'back-up vergelijken: gelijk, met datum en aantallen')
  await page.goto(URL + '#/admin')
  const voor = await page.evaluate(() => localStorage.getItem('racone-leeg-v1'))

  // Opnieuw aanmelden: de beheerder staat in de lijst; alles wissen begint opnieuw
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(URL)
  check((await page.getByRole('button', { name: /Eerste Beheerder/ }).count()) === 1, 'beheerder in de lijst na de inrichting')
  await page.getByRole('button', { name: 'Alles wissen en opnieuw beginnen' }).click()
  await page.getByRole('button', { name: 'Starten als beheerder' }).waitFor()
  check(true, 'alles gewist, opnieuw beginnen')

  // Back-up terugzetten op het aanmeldscherm: alles is terug
  await page.getByLabel('Back-up terugzetten (.json)').setInputFiles(backupPad)
  await page.getByRole('button', { name: /Eerste Beheerder/ }).waitFor()
  check((await page.evaluate(() => localStorage.getItem('racone-leeg-v1'))) === voor, 'back-up teruggezet: exact dezelfde gegevens')

  // Gedeelde map: opslaan op dit toestel, ophalen op een ander toestel (zonder bestandskiezer van de computer: download en bestand kiezen)
  const zonderKiezer = () => {
    delete window.showSaveFilePicker
    delete window.showOpenFilePicker
  }
  await page.addInitScript(zonderKiezer)
  await page.reload()
  await page.getByRole('button', { name: 'Gedeelde map (actie nodig)' }).click()
  check((await page.getByText(/Dit toestel wisselde nog niets uit/).count()) === 1 && (await page.getByRole('button', { name: 'Gedeelde map (actie nodig)' }).innerText()).includes('Nog niet gedeeld'), 'gedeelde map: nieuw toestel krijgt de raad eerst op te halen')
  await page.getByRole('region', { name: 'Gedeelde map' }).getByRole('button', { name: 'Opslaan' }).click()
  await page.getByRole('alertdialog', { name: 'Toch opslaan?' }).getByRole('button', { name: 'Annuleren' }).click()
  check(!(await page.getByRole('alertdialog').count()), 'gedeelde map: nieuw toestel vraagt eerst bevestiging in het paneel; annuleren slaat niets op')
  await page.getByRole('region', { name: 'Gedeelde map' }).getByRole('button', { name: 'Opslaan' }).click()
  const [deel] = await Promise.all([page.waitForEvent('download'), page.getByRole('alertdialog', { name: 'Toch opslaan?' }).getByRole('button', { name: 'Ja, opslaan' }).click()])
  const deelPad = join(mkdtempSync(join(tmpdir(), 'racone-')), deel.suggestedFilename())
  await deel.saveAs(deelPad)
  await page.getByRole('button', { name: 'Gedeelde map', exact: true }).waitFor()
  check(deel.suggestedFilename() === 'racone-gegevens.json', 'gedeelde map: bestand opgeslagen, melding weg')
  const toestel2 = await browser.newContext()
  await toestel2.addInitScript(zonderKiezer)
  const page2 = await toestel2.newPage()
  page2.on('pageerror', (e) => consoleFouten.push(e.message))
  await page2.goto(URL)
  await page2.getByRole('button', { name: 'Starten als beheerder' }).waitFor()
  await page2.getByRole('button', { name: 'Gedeelde map', exact: true }).click()
  const [kiezer] = await Promise.all([page2.waitForEvent('filechooser'), page2.getByRole('region', { name: 'Gedeelde map' }).getByRole('button', { name: 'Ophalen' }).click()])
  await kiezer.setFiles(deelPad)
  await page2.getByRole('button', { name: /Eerste Beheerder/ }).waitFor()
  check(
    (await page2.evaluate(() => localStorage.getItem('racone-leeg-v1'))) === (await page.evaluate(() => localStorage.getItem('racone-leeg-v1'))) &&
      (await page2.getByRole('button', { name: 'Gedeelde map', exact: true }).count()) === 1,
    'gedeelde map: ander toestel haalt dezelfde gegevens op',
  )
  await toestel2.close()

  // Automatisch synchroniseren (computer): bestand gekozen via de bestandskiezer, hier nagebootst met de privé-opslag van de browser
  await page.addInitScript(() => {
    const greep = async () => (await navigator.storage.getDirectory()).getFileHandle('racone-gegevens.json', { create: true })
    // zoals de echte browser: de bestandskiezer opent enkel na een klik (gebruikersactie)
    window.showSaveFilePicker = async () => {
      if (!navigator.userActivation.isActive) throw new DOMException("Failed to execute 'showSaveFilePicker' on 'Window': Must be handling a user gesture to show a file picker.", 'SecurityError')
      return greep()
    }
    window.showOpenFilePicker = async () => [await greep()]
  })
  const leesBestand = () => page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('racone-gegevens.json')).getFile()).text())
  // als nieuw toestel beginnen: na de bevestiging in het paneel moet de bestandskiezer nog openen
  await page.evaluate(() => localStorage.removeItem('racone-deel-gesynct|racone-leeg-v1'))
  await page.reload()
  await page.getByRole('button', { name: /^Gedeelde map/ }).click()
  await page.getByRole('region', { name: 'Gedeelde map' }).getByRole('button', { name: 'Opslaan' }).click()
  await page.getByRole('alertdialog', { name: 'Toch opslaan?' }).getByRole('button', { name: 'Ja, opslaan' }).click()
  await page.getByText(/Vanaf nu synchroniseert de app automatisch|Opslaan lukte niet/).waitFor()
  check(!(await page.getByText(/Opslaan lukte niet/).count()), 'gedeelde map: bestandskiezer opent na de bevestiging (geen "user gesture"-fout)')
  check(JSON.parse(await leesBestand()).app === 'racone', 'automatisch: bestand gekozen en opgeslagen')
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('racone-leeg-v1'))
    d.teams = [...(d.teams ?? []), { id: '9901', Title: 'Fictief U7 automatisch' }]
    localStorage.setItem('racone-leeg-v1', JSON.stringify(d))
    localStorage.setItem('racone-leeg-v1|gewijzigd', new Date().toISOString())
  })
  await page.waitForFunction(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('racone-gegevens.json')).getFile()).text().then((t) => t.includes('Fictief U7 automatisch')), null, { timeout: 15000, polling: 500 })
  check(true, 'automatisch: wijziging zonder klikken opgeslagen in het bestand')
  // wachten tot alles opgeslagen is (de knop is weer rustig)
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('racone-deel-gesynct|racone-leeg-v1') || '{}').op >= localStorage.getItem('racone-leeg-v1|gewijzigd'), null, { timeout: 15000 })
  await page.evaluate(async () => {
    const b = JSON.parse(await (await (await navigator.storage.getDirectory()).getFileHandle('racone-gegevens.json')).getFile().then((f) => f.text()))
    b.gemaakt = new Date(Date.now() + 60_000).toISOString()
    b.data.teams.push({ id: '9902', Title: 'Fictief U8 ander toestel' })
    const w = await (await (await navigator.storage.getDirectory()).getFileHandle('racone-gegevens.json')).createWritable()
    await w.write(JSON.stringify(b))
    await w.close()
  })
  await page.reload()
  await page.waitForFunction(() => (localStorage.getItem('racone-leeg-v1') || '').includes('Fictief U8 ander toestel'), null, { timeout: 15000 })
  check(true, 'automatisch: nieuwere gegevens van een ander toestel opgehaald bij het openen')
} catch (e) {
  fouten++
  console.log('  FOUT', e.message)
  await page.screenshot({ path: 'e2e-leeg-fout.png', fullPage: true }).catch(() => {})
}
check(!consoleFouten.length, `geen fouten in de browser${consoleFouten.length ? ': ' + consoleFouten.slice(0, 3).join(' | ') : ''}`)
await browser.close()
process.kill(-server.pid)
console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles geslaagd')
process.exit(fouten ? 1 : 0)
