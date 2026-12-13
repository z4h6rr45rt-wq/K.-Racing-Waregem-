import { hoofdletter } from './data/tekst'
import { clsx } from 'clsx'
import { useCallback, useEffect, useState, type ComponentProps, type ReactNode } from 'react'

export const cn = clsx

type Variant = 'primair' | 'secundair' | 'gevaar' | 'stil'
const varianten: Record<Variant, string> = {
  primair: 'bg-rood font-semibold text-white hover:bg-rood-donker',
  secundair: 'border border-[#d9d4c7] bg-kaart font-semibold hover:border-inkt',
  gevaar: 'border border-rood text-rood hover:bg-rood hover:text-white',
  stil: 'text-gedempt hover:text-rood',
}

export function Knop({ variant = 'primair', className, ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        varianten[variant],
        className,
      )}
      {...props}
    />
  )
}

export function Kaart({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('rounded-2xl border border-rand bg-kaart p-5 md:p-6', className)} {...props} />
}

export function Badge({ kleur = 'grijs', children }: { kleur?: 'grijs' | 'rood' | 'geel' | 'groen'; children: ReactNode }) {
  const k = {
    grijs: 'bg-zinc-500/10 text-gedempt',
    rood: 'bg-rood/10 text-rood',
    geel: 'bg-geel/25 text-yellow-800 dark:text-geel',
    groen: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  }[kleur]
  return <span className={cn('inline-block shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', k)}>{typeof children === 'string' ? hoofdletter(children) : children}</span>
}

export function PaginaKop({ titel, uitleg, children }: { titel: string; uitleg?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{titel}</h1>
        {uitleg && <p className="mt-2 max-w-3xl text-sm text-gedempt">{uitleg}</p>}
      </div>
      {children}
    </div>
  )
}

export function Melding({ ok, fout }: { ok?: string | null; fout?: string | null }) {
  if (!ok && !fout) return null
  return (
    <div
      role={fout ? 'alert' : 'status'}
      className={cn(
        'mb-5 rounded-xl border px-4 py-3 text-sm',
        fout
          ? 'border-rood/40 bg-rood/10 text-rood'
          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
      )}
    >
      {fout ?? ok}
    </div>
  )
}

/** Clublogo van K. Racing Waregem (public/logo-klein.png) */
export function Logo({ grootte = 36 }: { grootte?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo-klein.png`}
      alt="Kon. Rac. Waregem"
      style={{ height: Math.round(grootte * 1.5) }}
      className="w-auto shrink-0 drop-shadow"
    />
  )
}

export function Laden() {
  return <p className="text-sm text-gedempt">Laden...</p>
}

export function BeschikbaarheidBadge({ waarde }: { waarde?: string | null }) {
  if (waarde === 'niet beschikbaar') return <Badge kleur="rood">niet beschikbaar</Badge>
  if (waarde === 'beperkt beschikbaar') return <Badge kleur="geel">beperkt</Badge>
  return <Badge kleur="groen">beschikbaar</Badge>
}

/** Laadt gegevens en geeft een functie om opnieuw te laden */
export function useLaden<T>(laad: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [fout, setFout] = useState<string | null>(null)
  const [teller, setTeller] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const f = useCallback(laad, deps)
  useEffect(() => {
    let weg = false
    f().then(
      (d) => !weg && (setData(d), setFout(null)),
      (e: Error) => !weg && setFout(e.message),
    )
    return () => {
      weg = true
    }
  }, [f, teller])
  return { data, fout, herlaad: () => setTeller((t) => t + 1) }
}

/** Voert een actie uit en toont het resultaat */
export function useActie() {
  const [bezig, setBezig] = useState(false)
  const [ok, setOk] = useState<string | null>(null)
  const [fout, setFout] = useState<string | null>(null)
  async function voer(actie: () => Promise<string | void>) {
    setBezig(true)
    setOk(null)
    setFout(null)
    try {
      const r = await actie()
      setOk(r || 'Opgeslagen.')
    } catch (e) {
      setFout(foutTekst(e))
    } finally {
      setBezig(false)
    }
  }
  return { bezig, ok, fout, voer, setFout }
}

export function foutTekst(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  if (/Geen toegang|403|401/.test(m)) return 'U heeft in SharePoint geen recht om dit te doen.'
  if (/quota|QuotaExceeded/i.test(m) || (e instanceof Error && e.name === 'QuotaExceededError'))
    return 'De opslag in deze browser is vol: er werd niets bewaard. Verwijder wat niet meer nodig is (bv. grote foto\'s of Word-sjablonen) of maak een back-up en ruim op.'
  return m
}

export function datumNl(d?: string | null) {
  if (!d) return ''
  const [j, m, dag] = d.slice(0, 10).split('-')
  return dag ? `${dag}/${m}/${j}` : d
}

export function tijdNl(d?: string | null) {
  if (!d) return ''
  return new Date(d).toLocaleString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export const vandaag = () => new Date().toISOString().slice(0, 10)

/** Toont de inhoud enkel met het juiste recht */
export function Vereist({ ok, children }: { ok: boolean; children: ReactNode }) {
  if (!ok) return <p className="text-sm text-rood">U heeft geen toegang tot dit onderdeel.</p>
  return <>{children}</>
}
