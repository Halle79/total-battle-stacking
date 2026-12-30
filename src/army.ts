import { catalog, groups, inStock, type Book } from "./domain.ts";
// Håll kvar kortet medan användaren raderar ett tal för att skriva ett nytt.
export const families = ["G", "S", "E", "M", "A"];
export function armyGroups(
  book: Book,
  filter: string,
  owned: boolean,
  editing = "",
) {
  return families
    .flatMap((f) => groups.filter((g) => g.startsWith(f + " ")))
    .filter((g) => !filter || g === filter || g[0] === filter)
    .map((group) => {
      const units = catalog
        .filter(
          (u) =>
            u.group === group &&
            (!owned || u.id === editing || inStock(book, u.id)),
        )
        .sort((a, b) => a.level - b.level);
      return {
        group,
        units,
        count: units.reduce((s, u) => s + (book.stock[u.id] ?? 0), 0),
      };
    })
    .filter((g) => g.units.length);
}
