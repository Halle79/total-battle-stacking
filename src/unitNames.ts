import type { Unit } from "./domain.ts";

// Stabila nycklar används i lager, delningslänkar och profiler.
// Bara namnet som visas ändras när en trupp får ny utrustning på högre nivåer.
const guards: Record<string, string[]> = {
  "G Mounted": ["Rider", "Mounted Knight", "Smiter"],
  "G Archers": ["Archer", "Heavy Arbalester", "Purifier"],
  "G Spearmen": ["Spearman", "Heavy Halberdier", "Punisher"],
  "G Flying": ["Battle Griffin", "Battle Griffin", "Corax"],
};
const roman = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
export function unitName(u: Unit) {
  const name =
    guards[u.group]?.[u.level <= 5 ? 0 : u.level <= 7 ? 1 : 2] ?? u.name;
  return name + " " + roman[u.level];
}
export function family(group: string) {
  const key = group.charAt(0);
  return (
    (
      {
        G: "Guardsmen",
        S: "Specialists",
        M: "Monsters",
        E: "Engineers",
        A: "Mercenaries",
      } as Record<string, string>
    )[key] ?? group
  );
}
export function unitType(group: string) {
  return (
    (
      { "G Archers": "Ranged", "G Spearmen": "Melee" } as Record<string, string>
    )[group] ?? group.slice(2)
  );
}
export function groupName(group: string) {
  const alias = (
    {
      "G Mounted": "Riders",
      "G Spearmen": "Spearmen",
      "G Archers": "Archers",
      "G Flying": "Flying",
    } as Record<string, string>
  )[group];
  return group === "A Mercs"
    ? family(group)
    : family(group) + " · " + (alias ?? unitType(group));
}
