// A string to a 32-bit seed, so a skin's brain starts from the same state every run (CompanionLayer, the lab).
// Moved here from src/fx/beat.ts when the effects layer was removed (PLAN.md P1a, D21).

/** FNV-1a, 32-bit. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
