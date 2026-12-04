import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ComponentProps, ReactNode } from "react";

export function cn(...args: Parameters<typeof clsx>) {
  return twMerge(clsx(...args));
}

type Variant = "primair" | "secundair" | "gevaar" | "stil";

const varianten: Record<Variant, string> = {
  primair: "bg-rood text-white hover:bg-rood-donker",
  secundair: "border border-rand bg-kaart hover:border-rood hover:text-rood",
  gevaar: "border border-rood text-rood hover:bg-rood hover:text-white",
  stil: "text-gedempt hover:text-rood",
};

export function Knop({
  variant = "primair",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        varianten[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Kaart({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-lg border border-rand bg-kaart p-5 shadow-sm", className)}
      {...props}
    />
  );
}

export function Badge({
  kleur = "grijs",
  children,
}: {
  kleur?: "grijs" | "rood" | "geel" | "groen";
  children: ReactNode;
}) {
  const k = {
    grijs: "bg-zinc-500/10 text-gedempt",
    rood: "bg-rood/10 text-rood",
    geel: "bg-geel/25 text-yellow-800 dark:text-geel",
    groen: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  }[kleur];
  return (
    <span className={cn("inline-block shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium", k)}>
      {children}
    </span>
  );
}

export function PaginaKop({
  titel,
  uitleg,
  children,
}: {
  titel: string;
  uitleg?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{titel}</h1>
        {uitleg && <p className="mt-1 text-sm text-gedempt">{uitleg}</p>}
      </div>
      {children}
    </div>
  );
}

// Toont ?ok= of ?fout= uit de URL (na een server action)
export function Melding({ ok, fout }: { ok?: string; fout?: string }) {
  if (!ok && !fout) return null;
  return (
    <div
      role={fout ? "alert" : "status"}
      className={cn(
        "mb-5 rounded-md border px-4 py-3 text-sm",
        fout
          ? "border-rood/40 bg-rood/10 text-rood"
          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      )}
    >
      {fout ?? ok}
    </div>
  );
}

export function Logo({ grootte = 36 }: { grootte?: number }) {
  return (
    <svg width={grootte} height={grootte * 1.1} viewBox="0 0 40 44" aria-hidden="true">
      <path d="M20 1 L38 7 V22 C38 33 30 40 20 43 C10 40 2 33 2 22 V7 Z" fill="#ffd100" />
      <path d="M20 4.5 L35 9.5 V22 C35 31 28.5 37 20 39.8 C11.5 37 5 31 5 22 V9.5 Z" fill="#c8102e" />
      <text x="20" y="29" textAnchor="middle" fontSize="19" fontWeight="800" fill="#ffd100" fontFamily="Arial, sans-serif">
        R
      </text>
    </svg>
  );
}
