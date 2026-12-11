/** Eerste letter als hoofdletter, voor het tonen van keuzes (de bewaarde waarde blijft ongewijzigd) */
export function hoofdletter(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('nl-BE') + s.slice(1) : s
}
