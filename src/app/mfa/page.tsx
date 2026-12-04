"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthKader } from "@/components/auth-kader";
import { Knop } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

type Stand =
  | { soort: "laden" }
  | { soort: "inschrijven"; factorId: string; qr: string; geheim: string }
  | { soort: "controleren"; factorId: string }
  | { soort: "fout"; bericht: string };

// MFA met een authenticator-app (TOTP): eerst inschrijven, nadien bij elke aanmelding een code
export default function MfaPagina() {
  const router = useRouter();
  const [stand, setStand] = useState<Stand>({ soort: "laden" });
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    const supabase = supabaseBrowser();
    (async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return setStand({ soort: "fout", bericht: error.message });
      const geverifieerd = data.totp.find((f) => f.status === "verified");
      if (geverifieerd) return setStand({ soort: "controleren", factorId: geverifieerd.id });

      // Oude, niet-afgewerkte inschrijvingen opruimen
      for (const f of data.all.filter((f) => f.status === "unverified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const res = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "RAC ONE " + new Date().toISOString().slice(0, 10),
      });
      if (res.error) return setStand({ soort: "fout", bericht: res.error.message });
      setStand({
        soort: "inschrijven",
        factorId: res.data.id,
        qr: res.data.totp.qr_code,
        geheim: res.data.totp.secret,
      });
    })();
  }, []);

  async function controleer(form: FormData) {
    if (stand.soort !== "inschrijven" && stand.soort !== "controleren") return;
    setFout(null);
    const { error } = await supabaseBrowser().auth.mfa.challengeAndVerify({
      factorId: stand.factorId,
      code: String(form.get("code")).replace(/\s/g, ""),
    });
    if (error) return setFout("Code niet correct of verlopen. Probeer opnieuw.");
    router.replace("/");
    router.refresh();
  }

  const codeFormulier = (
    <form action={controleer} className="space-y-4">
      <div>
        <label className="label" htmlFor="code">Code van 6 cijfers</label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          required
          autoFocus
          className="veld text-center text-lg tracking-[0.4em]"
        />
      </div>
      {fout && <p role="alert" className="text-sm text-rood">{fout}</p>}
      <Knop type="submit" className="w-full">Bevestigen</Knop>
    </form>
  );

  return (
    <AuthKader titel="Tweestapsverificatie">
      {stand.soort === "laden" && <p className="text-sm text-gedempt">Laden...</p>}
      {stand.soort === "fout" && (
        <p role="alert" className="text-sm text-rood">MFA kon niet geladen worden: {stand.bericht}</p>
      )}
      {stand.soort === "inschrijven" && (
        <>
          <p className="mb-3 text-sm text-gedempt">
            Scan deze code met een authenticator-app (bv. Microsoft of Google Authenticator) en vul
            de code in die de app toont.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stand.qr} alt="QR-code voor de authenticator-app" className="mx-auto mb-3 h-44 w-44 rounded bg-white p-2" />
          <p className="mb-4 break-all text-center font-mono text-xs text-gedempt">{stand.geheim}</p>
          {codeFormulier}
        </>
      )}
      {stand.soort === "controleren" && (
        <>
          <p className="mb-4 text-sm text-gedempt">Vul de code uit uw authenticator-app in.</p>
          {codeFormulier}
        </>
      )}
      <form action="/auth/afmelden" method="post" className="mt-5 flex items-center justify-between text-xs">
        <Link href="/" className="text-gedempt hover:text-rood">Later</Link>
        <button type="submit" className="text-gedempt hover:text-rood">Afmelden</button>
      </form>
    </AuthKader>
  );
}
