import { AuthKader } from "@/components/auth-kader";

export default function GeenToegang() {
  return (
    <AuthKader titel="Geen toegang">
      <p className="mb-4 text-sm">
        Uw account is aangemeld, maar niet (meer) gekoppeld aan een actieve persoon van de club. Neem
        contact op met de clubadministratie.
      </p>
      <form action="/auth/afmelden" method="post">
        <button type="submit" className="text-sm text-rood hover:underline">Afmelden</button>
      </form>
    </AuthKader>
  );
}
