// The pet's saved setting (PLAN.md §4b; P1b): on or off, a species, one of its palettes and what it wears. It's all
// the player saves since the theme system went (D20). Pure functions over a storage-like object, so they're testable
// without a DOM. Stored data is untrusted: anything invalid falls back field by field, and this module never produces
// user-visible text (COPY.md rule).
import { DEFAULT_SKIN, SKINS } from "./registry";

/** Where it's saved since P1b. The e2e specs write it out too: changing it would lose every saved pet. */
export const COMPANION_STORAGE_KEY = "mp.companion.v1";
/**
 * Where it was saved before P1b, inside the appearance (`{ theme, variant, companion }`). Read once, at the first
 * launch since, to carry the pet over; then removed.
 */
export const OLD_APPEARANCE_KEY = "mp.appearance.v1";

export interface CompanionSetting {
  on: boolean;
  /** A bundled skin id. */
  skin: string;
  /** One of that skin's palette names. */
  palette: string;
  /** What it wears (D2c): one of that skin's accessory ids, or null for nothing. */
  accessory: string | null;
}

/** On by default (D25; your call, 2026-11-18): the default species in its default palette, wearing nothing. */
export const defaultCompanion = (): CompanionSetting => ({ on: true, skin: DEFAULT_SKIN, palette: "default", accessory: null });

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** An accessory id the skin has, else null (accessories belong to a species, like palettes). */
const wearable = (skin: string, accessory: unknown): string | null =>
  typeof accessory === "string" && has(SKINS[skin].accessories ?? {}, accessory) ? accessory : null;

/**
 * Picked from the menu or the settings window (C6a, D2c): that species in that palette, wearing that accessory,
 * turned on, since picking any of them means wanting to see it. A palette it doesn't have (palettes belong to a
 * species) falls back to its default, an accessory it doesn't have to nothing; an unknown species changes nothing.
 */
export function pickCompanion(
  current: CompanionSetting,
  skin: string,
  palette = current.palette,
  accessory: string | null = current.accessory,
): CompanionSetting {
  if (!has(SKINS, skin)) return current;
  return { on: true, skin, palette: has(SKINS[skin].palettes, palette) ? palette : "default", accessory: wearable(skin, accessory) };
}

/** Untrusted (storage, another window): each field that isn't valid falls back to the default's. */
export function parseCompanion(raw: unknown): CompanionSetting {
  const out = defaultCompanion();
  if (!isRecord(raw)) return out;
  const { on, skin, palette, accessory } = raw;
  if (typeof on === "boolean") out.on = on;
  if (typeof skin === "string" && has(SKINS, skin)) {
    out.skin = skin;
    if (typeof palette === "string" && has(SKINS[skin].palettes, palette)) out.palette = palette;
    out.accessory = wearable(skin, accessory);
  }
  return out;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function parseJson(raw: string | null): unknown {
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * The saved setting, only read (the settings window never writes): the new key's if there is one; else the pet
 * carried over from an appearance saved before P1b, whatever its theme; else the default. Never throws.
 */
export function readCompanion(storage: StorageLike | null): CompanionSetting {
  try {
    const raw = storage?.getItem(COMPANION_STORAGE_KEY) ?? null;
    if (raw !== null) return parseCompanion(parseJson(raw));
    const old = parseJson(storage?.getItem(OLD_APPEARANCE_KEY) ?? null);
    return parseCompanion(isRecord(old) ? old.companion : undefined);
  } catch {
    return defaultCompanion();
  }
}

/** Saves it under the new key. False if it couldn't be (no storage, or storage refused): it won't persist this run. */
export function saveCompanion(storage: StorageLike | null, setting: CompanionSetting): boolean {
  if (!storage) return false;
  try {
    storage.setItem(COMPANION_STORAGE_KEY, JSON.stringify(setting));
    return true;
  } catch {
    return false;
  }
}

/**
 * The player's read at launch: `readCompanion`, saved back under the new key (so anything invalid on disk is
 * rewritten as what's shown), and then, only once that save worked, the old appearance removed: the pet is carried
 * over once, and a failed save never loses it.
 */
export function loadCompanion(storage: StorageLike | null): CompanionSetting {
  const setting = readCompanion(storage);
  if (saveCompanion(storage, setting)) {
    try {
      storage?.removeItem(OLD_APPEARANCE_KEY);
    } catch {
      // Left behind: harmless, the new key wins from now on.
    }
  }
  return setting;
}
