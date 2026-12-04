"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthKader } from "@/components/auth-kader";
import { Knop } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function WachtwoordVergeten() {
  const [verstuurd, setVerstuurd] = useState(false);

  async function versturen(form: FormData) {
    await supabaseBrowser().auth.resetPasswordForEmail(String(form.get("email")), {
      redirectTo: `${window.location.origin}/auth/confirm?next=/wachtwoord`,
    });
    // Altijd dezelfde melding, zodat niemand kan nagaan welke adressen bestaan
    setVerstuurd(true);
  }

  return (
    <AuthKader titel="Wachtwoord vergeten">
      {verstuurd ? (
        <p className="text-sm">
          Als dit adres bij de club gekend is, ontvangt u een e-mail met een link om een nieuw
          wachtwoord in te stellen.
        </p>
      ) : (
        <form action={versturen} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">E-mailadres</label>
            <input id="email" name="email" type="email" required className="veld" />
          </div>
          <Knop type="submit" className="w-full">Link versturen</Knop>
        </form>
      )}
      <Link href="/login" className="mt-5 block text-xs text-gedempt hover:text-rood">
        Terug naar aanmelden
      </Link>
    </AuthKader>
  );
}
