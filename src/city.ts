import refs from "./cityRefs.json" with { type: "json" };
import { catalog } from "./domain.ts";
export type Frame = { width: number; height: number; data: Uint8ClampedArray };
type Point = { x: number; y: number; tier: number; score: number };
function pixel(f: Frame, x: number, y: number) {
  return (y * f.width + x) * 4;
}

// Hitta nivåmärken, oberoende av rubriker och mellanrum mellan rader.
function badges(f: Frame) {
  const hits: Point[] = [];
  for (const [key, ref] of Object.entries(refs.badges)) {
    for (let y = 16; y < f.height - 99; y += 2)
      for (let x = 16; x < f.width - 100; x += 2) {
        let score = 0;
        for (let i = 0; i < 49 && score < 340; i++) {
          let p = pixel(
            f,
            x + (i % 7) * 5 - 15,
            y + Math.floor(i / 7) * 5 - 15,
          );
          for (let j = 0; j < 3; j++)
            score += Math.abs((f.data[p + j] >> 4) - ref[i * 3 + j]);
        }
        if (score < 340) hits.push({ x, y, tier: +key, score });
      }
  }
  const found: Point[] = [];
  for (const pt of hits.sort((a, b) => a.score - b.score)) {
    if (
      !found.some((q) => Math.abs(q.x - pt.x) < 70 && Math.abs(q.y - pt.y) < 70)
    )
      found.push(pt);
  }
  return found.sort((a, b) =>
    Math.abs(a.y - b.y) < 12 ? a.x - b.x : a.y - b.y,
  );
}

export function glyphs(f: Frame, { x, y }: Point) {
  const lit = (i: number, j: number) => {
    const p = pixel(f, x + i, y + j);
    return f.data[p] > 165 && f.data[p + 1] > 160 && f.data[p + 2] > 90;
  };
  const result: number[][] = [];
  let end = 0,
    last = 93;
  for (let i = 96; i >= 17; i--) {
    let count = 0;
    for (let j = 79; j < 98; j++) if (lit(i, j)) count++;
    if (count >= 2) {
      if (!end) {
        if (last - i > 8) break;
        end = i;
      }
      continue;
    }
    if (!end) continue;
    const width = end - i;
    if (width > 10 || (width < 3 && result.length !== 3)) break;
    if (width >= 3) {
      let top = 99,
        bottom = 0;
      for (let a = i + 1; a <= end; a++)
        for (let j = 79; j < 98; j++)
          if (lit(a, j)) {
            top = Math.min(top, j);
            bottom = Math.max(bottom, j);
          }
      if (bottom - top >= 8) {
        result.unshift(
          Array.from({ length: 80 }, (_, k) =>
            Number(
              lit(
                i + 1 + Math.floor((((k % 8) + 0.5) * width) / 8),
                top +
                  Math.floor(
                    ((Math.floor(k / 8) + 0.5) * (bottom - top + 1)) / 10,
                  ),
              ),
            ),
          ),
        );
      } else if (result.length !== 3) break;
    }
    last = i;
    end = 0;
  }
  return result;
}
export function identify(f: Frame) {
  return badges(f).map((pt) => {
    const { x, y, tier } = pt;
    const ref = Array.from({ length: 36 }, (_, i) => {
      const a = [0, 0, 0];
      for (let dx = 0; dx < 16; dx += 3)
        for (let dy = 0; dy < 12; dy += 3) {
          const p = pixel(
            f,
            x - 7 + (i % 6) * 16 + dx,
            y + 3 + Math.floor(i / 6) * 12 + dy,
          );
          for (let j = 0; j < 3; j++) a[j] += f.data[p + j];
        }
      return a.map((c) => Math.round(c / 24 / 16));
    }).flat();
    const best = refs.refs
      .map((r, index) => ({
        index,
        group: r.group,
        d: r.ref.reduce((n, c, i) => n + Math.abs(c - ref[i]), 0),
      }))
      .sort((a, b) => a.d - b.d)[0];
    const id =
      best.d < 90
        ? catalog.find((u) => u.group === best.group && u.level === tier)?.id
        : undefined;
    return { ...pt, best, id, ref };
  });
}

import digits from "./digits.json" with { type: "json" };
// Jämför varje tecken med små binära siffermallar. Avstå vid osäker träff.
export function readDigits(f: Frame, pt: Point) {
  let value = "";
  for (const glyph of glyphs(f, pt)) {
    const ranked = Object.entries(digits)
      .map(([digit, examples]) => ({
        digit,
        error: Math.min(
          ...examples.map((ex) =>
            glyph.reduce((s, n, i) => s + Number(n !== Number(ex[i])), 0),
          ),
        ),
      }))
      .sort((a, b) => a.error - b.error);
    if (ranked[0].error > 19 || ranked[1].error - ranked[0].error < 2)
      return "";
    value += ranked[0].digit;
  }
  return /^[1-9]\d{0,8}$/.test(value) ? value : "";
}

export function cityCards(f: Frame) {
  const hits = identify(f);
  // Kräv flera kort på samma rad för att undvika att tolka andra vyer som rutnät.
  const aligned = hits.filter((p) =>
    hits.some(
      (q) =>
        q !== p &&
        Math.abs(q.y - p.y) < 9 &&
        Math.abs(Math.abs(q.x - p.x) - 172) < 10,
    ),
  );
  if (aligned.length < 2) return [];
  return hits
    .filter(
      (p) =>
        aligned.includes(p) ||
        aligned.some((q) => Math.abs(p.x - q.x) < 6 && p.score < 300),
    )
    .map((p) => ({
      ...p,
      value: readDigits(f, p),
      key: p.tier + "-" + p.ref.map((n) => n.toString(17)).join(""),
    }));
}

export type CityItem = {
  id: string;
  value: string;
  key: string;
  source: number;
  tier: number;
  image: string;
  portrait?: string;
};
// Flera tidsbegränsade Mercs på samma bild summeras. Överlapp mellan
// bilder kräver ett aktivt val, annars kan samma kort räknas två gånger.
export function cityTotals(items: CityItem[]) {
  const totals = new Map<string, number>(),
    sources = new Map<string, number>();
  const conflicts = new Set<string>();
  for (const { id, value, source } of items) {
    if (!id || !value) continue;
    if (sources.has(id) && (sources.get(id) !== source || !id.startsWith("A ")))
      conflicts.add(id);
    sources.set(id, source);
    const n = (totals.get(id) ?? 0) + Number(value);
    if (!Number.isSafeInteger(n) || n > 999999999) conflicts.add(id);
    totals.set(id, n);
  }
  return { totals, conflicts };
}

// Små skillnader i komprimering ska inte kräva ett nytt val.
export function similar(a: string, b: string) {
  if (a[0] !== b[0] || a.length !== b.length) return false;
  let distance = 0;
  for (let i = 2; i < a.length; i++)
    distance += Math.abs(parseInt(a[i], 17) - parseInt(b[i], 17));
  return distance < 65;
}
