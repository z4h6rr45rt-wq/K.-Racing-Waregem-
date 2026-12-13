// Afdrukken en PDF: alle tekst van tekstvakken moet zichtbaar zijn.
// Browsers drukken een tekstvak af op zijn schermhoogte (de rest valt weg). Vlak voor het afdrukken
// krijgt elk tekstvak de hoogte van zijn volledige inhoud; daarna komt de oude hoogte terug.

/** Hoogte (px) die een tekstvak nodig heeft om alles te tonen: inhoud plus de rand */
export const volleHoogte = (scrollHeight: number, offsetHeight: number, clientHeight: number) => scrollHeight + Math.max(0, offsetHeight - clientHeight)

const oud = new Map<HTMLTextAreaElement, string>()

export function voorAfdrukken(doc: Document = document) {
  doc.querySelectorAll('textarea').forEach((t) => {
    if (!oud.has(t)) oud.set(t, t.style.height)
    t.style.height = `${volleHoogte(t.scrollHeight, t.offsetHeight, t.clientHeight)}px`
  })
}

export function naAfdrukken() {
  oud.forEach((h, t) => { t.style.height = h })
  oud.clear()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', () => voorAfdrukken())
  window.addEventListener('afterprint', naAfdrukken)
}
