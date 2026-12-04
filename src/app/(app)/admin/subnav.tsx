"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

export function Navigatie({ items }: { items: { href: string; label: string }[] }) {
  const pad = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-rand">
      {items.map((i) => {
        const actief = i.href === "/admin" ? pad === "/admin" : pad.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm",
              actief ? "border-rood font-semibold text-rood" : "border-transparent text-gedempt hover:text-tekst",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
