import {
  BowArrow,
  ChessKnight,
  Swords,
  Feather,
  Eye,
  Castle,
  PawPrint,
  Flame,
  Gem,
  Mountain,
  Shield,
} from "lucide-react";
import type { Unit } from "./domain.ts";
import { family, unitName, unitType } from "./unitNames.ts";

export function UnitIcon({ group }: { group: string }) {
  const type = unitType(group);
  const icons: Record<string, typeof Shield> = {
    Ranged: BowArrow,
    Mounted: ChessKnight,
    Melee: Swords,
    Flying: Feather,
    Scout: Eye,
    Siege: Castle,
    Beast: PawPrint,
    Dragon: Flame,
    Elemental: Gem,
    Giant: Mountain,
  };
  const Icon = icons[type] ?? Shield;
  return (
    <i className={"crest " + type} aria-hidden="true">
      <Icon size={20} />
    </i>
  );
}
export function UnitLabel({ unit: u }: { unit: Unit }) {
  return (
    <span className="troop">
      <UnitIcon group={u.group} />
      <span className="troop-name">
        {unitName(u)}
        <small>
          <em data-level={u.level}>{u.tier}</em>
          {u.group === "A Mercs"
            ? family(u.group)
            : unitType(u.group) + " · " + family(u.group)}
        </small>
      </span>
    </span>
  );
}
