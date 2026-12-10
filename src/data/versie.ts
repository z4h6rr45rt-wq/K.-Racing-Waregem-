/** Staat er in de online index.html een ander hoofdscript dan het script dat nu draait? */
export function nieuweVersie(html: string, huidigScript: string): boolean {
  const m = html.match(/<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+\.js)"/) ?? html.match(/<script[^>]+src="([^"]*\/assets\/[^"]+\.js)"[^>]*type="module"/)
  if (!m) return false
  const naam = (pad: string) => pad.split('/').pop() ?? pad
  return naam(m[1]) !== naam(huidigScript)
}
