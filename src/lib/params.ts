// Leest een enkele waarde uit searchParams
export function param(
  sp: Record<string, string | string[] | undefined>,
  sleutel: string,
): string | undefined {
  const v = sp[sleutel];
  return Array.isArray(v) ? v[0] : v;
}

export function datumNl(d: string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("nl-BE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function tijdNl(d: string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("nl-BE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
