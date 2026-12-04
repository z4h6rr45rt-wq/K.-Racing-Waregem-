import { Badge } from "./ui";

export function BeschikbaarheidBadge({ waarde }: { waarde: string | null }) {
  if (waarde === "niet beschikbaar") return <Badge kleur="rood">niet beschikbaar</Badge>;
  if (waarde === "beperkt beschikbaar") return <Badge kleur="geel">beperkt</Badge>;
  return <Badge kleur="groen">beschikbaar</Badge>;
}
