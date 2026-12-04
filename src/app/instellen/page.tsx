import { AuthKader } from "@/components/auth-kader";

// Wordt getoond zolang de Supabase-omgevingsvariabelen ontbreken
export default function Instellen() {
  return (
    <AuthKader titel="RAC ONE is nog niet ingesteld">
      <p className="mb-3 text-sm">
        De koppeling met de database ontbreekt. Een beheerder vult deze omgevingsvariabelen in
        (lokaal in <code>.env.local</code>, online bij de hostingprovider):
      </p>
      <ul className="mb-3 list-disc space-y-1 pl-5 font-mono text-xs">
        <li>NEXT_PUBLIC_SUPABASE_URL</li>
        <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
        <li>SUPABASE_SECRET_KEY</li>
        <li>NEXT_PUBLIC_SITE_URL</li>
      </ul>
      <p className="text-sm text-gedempt">Zie README.md, stap 2 en 3.</p>
    </AuthKader>
  );
}
