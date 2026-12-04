// RAC ONE - end-to-end test in de browser (Playwright).
// Vereist: lokale Supabase met verse gegevens (npx supabase db reset),
// de app op http://localhost:3000 (npm run build && npm start) en
// .env.local met de lokale sleutels. Starten: npm run test:e2e
// Schermafbeeldingen komen in test-results/e2e.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const BASIS = "http://localhost:3000";
const MAIL = "http://127.0.0.1:54324/api/v1";
const UIT = "test-results/e2e";
fs.mkdirSync(UIT, { recursive: true });
const WW = "Racing-Waregem-2026!";

function totp(secret) {
  const alfabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/=+$/, "").toUpperCase()) bits += alfabet.indexOf(c).toString(2).padStart(5, "0");
  const bytes = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const teller = Buffer.alloc(8);
  teller.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac("sha1", bytes).update(teller).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, "0");
}

async function linkUitMail(adres) {
  for (let i = 0; i < 20; i++) {
    const lijst = await (await fetch(`${MAIL}/messages`)).json();
    const m = lijst.messages.find((x) => x.To[0].Address === adres);
    if (m) {
      const detail = await (await fetch(`${MAIL}/message/${m.ID}`)).json();
      const href = detail.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, "&");
      await fetch(`${MAIL}/messages`, { method: "DELETE", body: JSON.stringify({ IDs: [m.ID] }) });
      return href;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("geen mail voor " + adres);
}

const fouten = [];
function check(voorwaarde, tekst) {
  console.log((voorwaarde ? "OK   " : "FOUT ") + tekst);
  if (!voorwaarde) fouten.push(tekst);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => fouten.push("pageerror: " + e.message));
const shot = (n) => page.screenshot({ path: `${UIT}/${n}.png`, fullPage: true });

const { execSync: ex } = await import("node:child_process");
await fetch(`${MAIL}/messages`, { method: "DELETE" });
ex("node --env-file=.env.local scripts/uitnodigen.mjs superadmin@racone.test");
try {
// 1. Super admin aanvaardt uitnodiging
await page.goto(await linkUitMail("superadmin@racone.test"));
await page.waitForURL("**/wachtwoord");
await page.waitForLoadState("networkidle");
await page.fill("#w1", WW);
await page.fill("#w2", WW);
await page.click("button[type=submit]");
await page.waitForURL("**/mfa");
await page.waitForSelector("img[alt^='QR']");
await shot("01-mfa-inschrijven");
await page.waitForLoadState("networkidle");
const geheim = (await page.locator("p.font-mono").textContent()).trim();
await page.fill("#code", totp(geheim));
await page.click("button[type=submit]");
await page.waitForURL(BASIS + "/");
await page.waitForSelector("text=Welkom, Sam");
check(await page.isVisible("text=Aangemeld met MFA"), "super admin aangemeld met MFA");
await shot("02-start-superadmin");

// 2. Gebruikers en nieuwe persoon
await page.goto(BASIS + "/admin/gebruikers");
await shot("03-gebruikers");
await page.fill("#voornaam", "Eva");
await page.fill("#achternaam", "Nieuwkomer");
await page.fill("#email", "eva@racone.test");
await page.getByRole("button", { name: "Aanmaken", exact: true }).click();
await page.waitForSelector("text=Persoon aangemaakt");
await page.selectOption("#rol_id", { label: "Hoofdtrainer" });
await page.selectOption("#scope", { label: "U12 B" });
await page.getByRole("button", { name: "Rol toekennen", exact: true }).click();
await page.waitForSelector("text=Rol toegekend");
await page.getByRole("button", { name: "Uitnodigen per e-mail", exact: true }).click();
await page.waitForSelector("text=Uitnodiging verstuurd naar eva@racone.test");
await shot("04-gebruiker-detail");
check(Boolean(await linkUitMail("eva@racone.test")), "uitnodiging Eva in mailbox");

// 3. Rollen en rechten
await page.goto(BASIS + "/admin/rollen");
await page.getByRole("link", { name: "Teamafgevaardigde" }).click();
await page.waitForSelector("text=Rechten per module");
await page.check("input[value='spelers:W']");
await page.getByRole("button", { name: "Rechten opslaan", exact: true }).click();
await page.waitForSelector("text=Rechten opgeslagen");
check(await page.isChecked("input[value='spelers:W']"), "recht opgeslagen");
await shot("05-rol-rechten");

// 4. Structuur: team toevoegen
await page.goto(BASIS + "/admin/structuur");
await page.fill("#t-naam", "U12 C");
await page.getByRole("button", { name: "Team toevoegen", exact: true }).click();
await page.waitForSelector("text=Team toegevoegd");
await shot("06-structuur");

// 5. Import met fout, dan goed, dan terugdraaien
const fout = path.join(os.tmpdir(), "rac-fout.csv");
const goed = path.join(os.tmpdir(), "rac-goed.csv");
fs.writeFileSync(fout, "Voornaam;Familienaam;Geboortedatum;Ploeg\nLeo;Fout;31/02/2015;U12 A\n");
fs.writeFileSync(goed, "Voornaam;Familienaam;Geboortedatum;E-mail;Ploeg\nLeo;Import;01/03/2015;;U12 C\nMila;Import;2014-06-02;;U13 A\n");
await page.goto(BASIS + "/admin/import");
await page.setInputFiles("input[type=file]", fout);
await page.waitForURL("**/admin/import/*");
check(await page.isVisible("text=geboortedatum ongeldig"), "import toont fout bij ongeldige datum");
await page.goto(BASIS + "/admin/import");
await page.setInputFiles("input[type=file]", goed);
await page.waitForURL("**/admin/import/*");
await shot("07-import-voorbeeld");
await page.getByRole("button", { name: /3\. Toepassen/ }).click();
await page.waitForSelector("text=2 speler(s) geimporteerd");
await page.goto(BASIS + "/spelers?zoek=import");
check((await page.locator("tbody tr").count()) === 2, "geimporteerde spelers zichtbaar");
await page.goBack();
await page.getByRole("button", { name: "Terugdraaien", exact: true }).click();
await page.waitForSelector("text=Import teruggedraaid");
await shot("08-import-teruggedraaid");

// 6. Module medisch activeren, spelers en medisch
await page.goto(BASIS + "/admin/modules");
await page.locator("tr", { hasText: "Medische opvolging" }).getByRole("button", { name: "Activeren" }).click();
await page.waitForSelector("text=Module bijgewerkt");
await shot("08b-modules");
await page.goto(BASIS + "/spelers");
await shot("09-spelers");
check((await page.locator("tbody tr").count()) === 84, "super admin ziet 84 spelers");
await page.selectOption("#team", { label: "U12 A" });
await page.getByRole("button", { name: "Filteren", exact: true }).click();
await page.waitForURL("**team=*");
await page.locator("tbody tr").nth(1).locator("a").click();
await page.waitForSelector("text=Spelersdossier");
check(await page.isVisible("text=niet beschikbaar"), "beschikbaarheid zichtbaar");
await page.getByRole("link", { name: /Dossier openen/ }).click();
await page.waitForSelector("text=Geen toegang tot medische gegevens");
await page.fill("#reden", "Speler onwel op training, ouders onbereikbaar");
await page.getByRole("button", { name: "Start nooddoorbraak (1 uur)" }).click();
await page.waitForSelector("text=Verstuikte enkel (fictief)");
await shot("10-speler-nooddoorbraak");

// 7. Auditlog
await page.goto(BASIS + "/admin/audit");
check(await page.locator("td", { hasText: "NOODDOORBRAAK" }).first().isVisible(), "nooddoorbraak in auditlog");
await shot("11-audit");

// 8. Afmelden en opnieuw aanmelden: MFA-code gevraagd
await page.getByRole("button", { name: "Afmelden" }).click();
await page.waitForURL("**/login");
await shot("12-login");
await page.waitForLoadState("networkidle");
await page.fill("#email", "superadmin@racone.test");
await page.fill("#wachtwoord", WW);
await page.click("button[type=submit]");
await page.waitForURL("**/mfa");
await page.waitForSelector("text=Vul de code uit uw authenticator-app in");
await page.waitForLoadState("networkidle");
await page.goto(BASIS + "/admin");
check(page.url().endsWith("/mfa"), "zonder MFA-code geen toegang tot admin");
await page.fill("#code", totp(geheim));
await page.click("button[type=submit]");
await page.waitForURL(BASIS + "/");
check(true, "opnieuw aangemeld met MFA-code");

// 9. Trainer U12 A (geen MFA verplicht): enkel eigen team, geen admin
const t = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await fetch("http://localhost:3000"); // opwarmen
const { execSync } = await import("node:child_process");
execSync("node --env-file=.env.local scripts/uitnodigen.mjs trainer.u12a@racone.test");
await t.goto(await linkUitMail("trainer.u12a@racone.test"));
await t.waitForLoadState("networkidle");
await t.fill("#w1", WW);
await t.fill("#w2", WW);
await t.click("button[type=submit]");
await t.waitForURL("**/mfa");
await t.click("text=Later");
await t.waitForURL(BASIS + "/");
await t.goto(BASIS + "/spelers");
check((await t.locator("tbody tr").count()) === 12, "trainer ziet 12 spelers (U12 A)");
await t.screenshot({ path: `${UIT}/13-trainer-gsm-spelers.png`, fullPage: true });
await t.goto(BASIS + "/admin");
await t.waitForURL("**/?fout=*");
check(await t.isVisible("text=Geen toegang"), "trainer geen toegang tot admin");

} catch (e) { console.log('FOUT:', e.message.split('\n')[0]); await shot('ZZ-fout'); console.log('URL', page.url()); console.log((await page.locator('body').innerText({timeout:3000}).catch(()=>'' )).slice(0,800)); throw e; }
await browser.close();
console.log(fouten.length ? `\n${fouten.length} FOUT(EN):\n` + fouten.join("\n") : "\nALLE E2E-CONTROLES GESLAAGD");
process.exit(fouten.length ? 1 : 0);
