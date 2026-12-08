// End-to-end test van de lege proefomgeving (demo zonder voorbeelden) met Playwright.
// Gebruik: VITE_DEMO=true npm run build && npm run e2e:leeg
// (start zelf `vite preview` op poort 4173)
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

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
  await page.getByLabel('Voornaam').fill('Eerste')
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

  // Opnieuw aanmelden: de beheerder staat in de lijst; alles wissen begint opnieuw
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(URL)
  check((await page.getByRole('button', { name: /Eerste Beheerder/ }).count()) === 1, 'beheerder in de lijst na de inrichting')
  await page.getByRole('button', { name: 'Alles wissen en opnieuw beginnen' }).click()
  await page.getByRole('button', { name: 'Starten als beheerder' }).waitFor()
  check(true, 'alles gewist, opnieuw beginnen')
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
