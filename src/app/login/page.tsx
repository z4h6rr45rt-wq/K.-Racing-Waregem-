"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthKader } from "@/components/auth-kader";
import { Knop } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LoginPagina() {
  const router = useRouter();
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  async function aanmelden(form: FormData) {
    setBezig(true);
    setFout(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("wachtwoord")),
    });
    setBezig(false);
    if (error) {
      setFout("Aanmelden mislukt. Controleer uw e-mailadres en wachtwoord.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <AuthKader titel="Aanmelden">
      <form action={aanmelden} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">E-mailadres</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="veld" />
        </div>
        <div>
          <label className="label" htmlFor="wachtwoord">Wachtwoord</label>
          <input id="wachtwoord" name="wachtwoord" type="password" required autoComplete="current-password" className="veld" />
        </div>
        {fout && <p role="alert" className="text-sm text-rood">{fout}</p>}
        <Knop type="submit" disabled={bezig} className="w-full">
          {bezig ? "Bezig..." : "Aanmelden"}
        </Knop>
      </form>
      <div className="mt-5 flex justify-between text-xs text-gedempt">
        <Link href="/wachtwoord-vergeten" className="hover:text-rood">Wachtwoord vergeten?</Link>
        <span>Enkel op uitnodiging</span>
      </div>
    </AuthKader>
  );
}
