import type { ReactNode } from "react";
import { Logo } from "./ui";

// Kader voor aanmelden, MFA en wachtwoord: smal, gecentreerd, in clubkleuren
export function AuthKader({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-rood to-rood-donker p-4">
      <div className="w-full max-w-sm rounded-xl bg-kaart p-7 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <Logo grootte={44} />
          <div>
            <div className="text-lg font-extrabold tracking-tight">RAC ONE</div>
            <div className="text-xs text-gedempt">K. Racing Waregem · 1 club, 1 DNA</div>
          </div>
        </div>
        <h1 className="mb-4 text-xl font-bold">{titel}</h1>
        {children}
      </div>
    </main>
  );
}
