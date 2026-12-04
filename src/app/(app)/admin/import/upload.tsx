"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { Knop } from "@/components/ui";
import { importVoorbeeld } from "../acties";

// Kolomnamen die we herkennen (zonder hoofdletters, accenten of spaties)
const KOLOMMEN: Record<string, string> = {
  voornaam: "voornaam",
  firstname: "voornaam",
  achternaam: "achternaam",
  familienaam: "achternaam",
  naam: "achternaam",
  lastname: "achternaam",
  geboortedatum: "geboortedatum",
  geboorte: "geboortedatum",
  birthdate: "geboortedatum",
  email: "email",
  emailadres: "email",
  mail: "email",
  telefoon: "telefoon",
  gsm: "telefoon",
  tel: "telefoon",
  team: "team",
  ploeg: "team",
};

function sleutel(kop: string): string {
  return kop.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
}

export function ImportUpload() {
  const router = useRouter();
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, start] = useTransition();

  function verwerk(bestand: File) {
    setFout(null);
    Papa.parse<Record<string, string>>(bestand, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => KOLOMMEN[sleutel(h)] ?? sleutel(h),
      complete: (res) => {
        const velden = res.meta.fields ?? [];
        const ontbreekt = ["voornaam", "achternaam", "geboortedatum"].filter((k) => !velden.includes(k));
        if (ontbreekt.length) {
          setFout(`Kolom(men) ontbreken: ${ontbreekt.join(", ")}. Gebruik het sjabloon.`);
          return;
        }
        const rijen = res.data.map((r) => ({
          voornaam: r.voornaam ?? "",
          achternaam: r.achternaam ?? "",
          geboortedatum: r.geboortedatum ?? "",
          email: r.email ?? "",
          telefoon: r.telefoon ?? "",
          team: r.team ?? "",
        }));
        start(async () => {
          const uit = await importVoorbeeld(bestand.name, rijen);
          if ("fout" in uit && uit.fout) setFout(uit.fout);
          else if ("id" in uit) router.push(`/admin/import/${uit.id}`);
        });
      },
      error: () => setFout("Het bestand kon niet gelezen worden."),
    });
  }

  return (
    <div className="space-y-3">
      <input
        type="file"
        accept=".csv,text/csv"
        disabled={bezig}
        onChange={(e) => e.target.files?.[0] && verwerk(e.target.files[0])}
        className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-rood file:px-3 file:py-2 file:text-white"
      />
      {bezig && <p className="text-sm text-gedempt">Bestand wordt gecontroleerd...</p>}
      {fout && <p role="alert" className="text-sm text-rood">{fout}</p>}
      <a href="/sjabloon-spelers.csv" download>
        <Knop type="button" variant="secundair">Sjabloon downloaden</Knop>
      </a>
    </div>
  );
}
