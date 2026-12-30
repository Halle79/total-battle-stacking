// TB Wiki, December 2026. Index = Guardsmen tier.
const infantry = [null, 50, 90, 160, 290, 520, 940, 1700, 3060, 5510];
const baseStrength = [
  [null, 100, 180, 320, 580, 1050, 1900, 3400, 6120, 11020],
  infantry,
  infantry,
  [null, null, null, null, null, 10000, 19000, 34000, 61200, 110200],
];
function base(i, l) {
  return String(baseStrength[i]?.[l] ?? '');
}
