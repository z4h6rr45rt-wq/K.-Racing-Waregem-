"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

export type NavItem = { href: string; label: string };

export function Navigatie({
  items,
  later,
}: {
  items: NavItem[];
  later: { label: string; fase: number }[];
}) {
  const pad = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
      {items.map((i) => {
        const actief = i.href === "/" ? pad === "/" : pad.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={actief ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium",
              actief ? "bg-geel text-zinc-900" : "hover:bg-white/10",
            )}
          >
            {i.label}
          </Link>
        );
      })}
      {later.length > 0 && (
        <div className="mt-4 hidden md:block">
          <div className="px-3 pb-1 text-[11px] uppercase tracking-wide text-white/60">Volgt later</div>
          {later.map((l) => (
            <div key={l.label} className="flex justify-between px-3 py-1 text-xs text-white/60">
              <span>{l.label}</span>
              <span>fase {l.fase}</span>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
