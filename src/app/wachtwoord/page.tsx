"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthKader } from "@/components/auth-kader";
import { Knop } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function WachtwoordInstellen() {
  const router = useRouter();
  const [fout, setFout] = useState<string | null>(null);

  async function opslaan(form: FormData) {
    const w1 = String(form.get("w1"));
    const w2 = String(form.get("w2"));
    if (w1.length < 12) return setFout("Kies minstens 12 tekens.");
    if (w1 !== w2) return setFout("De twee wachtwoorden zijn niet gelijk.");
    const { error } = await supabaseBrowser().auth.updateUser({ password: w1 });
    if (error) return setFout("Opslaan mislukt: " + error.message);
    router.replace("/mfa");
  }

  return (
    <AuthKader titel="Wachtwoord instellen">
      <p className="mb-4 text-sm text-gedempt">
        Welkom bij RAC ONE. Kies een wachtwoord van minstens 12 tekens. Daarna stelt u een
        authenticator-app in (MFA).
      </p>
      <form action={opslaan} className="space-y-4">
        <div>
          <label className="label" htmlFor="w1">Nieuw wachtwoord</label>
          <input id="w1" name="w1" type="password" required minLength={12} autoComplete="new-password" className="veld" />
        </div>
        <div>
          <label className="label" htmlFor="w2">Herhaal wachtwoord</label>
          <input id="w2" name="w2" type="password" required minLength={12} autoComplete="new-password" className="veld" />
        </div>
        {fout && <p role="alert" className="text-sm text-rood">{fout}</p>}
        <Knop type="submit" className="w-full">Opslaan</Knop>
      </form>
    </AuthKader>
  );
}
