import { describe, expect, it } from "vitest";
import { DEFAULT_SKIN, SKINS } from "./registry";
import {
  COMPANION_STORAGE_KEY,
  OLD_APPEARANCE_KEY,
  defaultCompanion,
  loadCompanion,
  parseCompanion,
  pickCompanion,
  readCompanion,
  saveCompanion,
  type StorageLike,
} from "./setting";

function memory(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
/** An appearance as the app saved it before P1b: a theme, its variant and the companion. */
const oldAppearance = (theme: string, companion?: unknown) =>
  JSON.stringify({ theme, variant: { theme, contract: 12, layout: "card", overrides: { "--mp-accent": "#123456" }, hidden: ["album"] }, ...(companion !== undefined && { companion }) });

describe("the pet's saved setting", () => {
  it("with nothing saved: on (D25), the default species in its default palette, wearing nothing; saved so", () => {
    expect(defaultCompanion()).toEqual({ on: true, skin: DEFAULT_SKIN, palette: "default", accessory: null });
    const store = memory();
    expect(loadCompanion(store)).toEqual(defaultCompanion());
    expect(JSON.parse(store.data.get(COMPANION_STORAGE_KEY)!)).toEqual(defaultCompanion());
  });

  it("round-trips on or off, a species, one of its palettes and one of its accessories", () => {
    const skin = "bookworm";
    const palette = Object.keys(SKINS[skin].palettes).find((p) => p !== "default")!;
    const accessory = Object.keys(SKINS[skin].accessories!)[1];
    for (const on of [true, false]) {
      const store = memory();
      expect(saveCompanion(store, { on, skin, palette, accessory })).toBe(true);
      expect(loadCompanion(store)).toEqual({ on, skin, palette, accessory });
    }
  });

  it("carries the pet over from an appearance saved before P1b, whatever its theme, once: the old key goes", () => {
    const off = { on: false, skin: "pilcrow", palette: "default", accessory: null };
    const dressed = { on: true, skin: "cassette", palette: "chrome", accessory: "scarf" };
    for (const theme of ["t1-default", "t2-artwork", "t3-pill", "t4-extreme", "t5-kinetic", "fixture-paper", "gone"])
      for (const companion of [off, dressed]) {
        const store = memory({ [OLD_APPEARANCE_KEY]: oldAppearance(theme, companion) });
        expect(loadCompanion(store), theme).toEqual(companion);
        expect(JSON.parse(store.data.get(COMPANION_STORAGE_KEY)!), theme).toEqual(companion);
        expect(store.data.has(OLD_APPEARANCE_KEY), theme).toBe(false);
        // The next launch reads the new key.
        expect(loadCompanion(store), theme).toEqual(companion);
      }
  });

  it("an old appearance with no companion (saved before it existed) or that won't parse gives the default", () => {
    for (const raw of [oldAppearance("t1-default"), "{not json", "null", "[]", JSON.stringify({ companion: "junk" })]) {
      const store = memory({ [OLD_APPEARANCE_KEY]: raw });
      expect(loadCompanion(store), raw).toEqual(defaultCompanion());
      expect(store.data.has(OLD_APPEARANCE_KEY), raw).toBe(false);
    }
  });

  it("keeps a companion saved before accessories (D2c) as it was, wearing nothing", () => {
    const store = memory({ [OLD_APPEARANCE_KEY]: oldAppearance("t1-default", { on: true, skin: "cassette", palette: "chrome" }) });
    expect(loadCompanion(store)).toEqual({ on: true, skin: "cassette", palette: "chrome", accessory: null });
  });

  it("the new key wins over an old appearance still there, which is removed", () => {
    const mine = { on: false, skin: "bookworm", palette: "default", accessory: null };
    const store = memory({
      [COMPANION_STORAGE_KEY]: JSON.stringify(mine),
      [OLD_APPEARANCE_KEY]: oldAppearance("t1-default", { on: true, skin: "cassette", palette: "default", accessory: null }),
    });
    expect(loadCompanion(store)).toEqual(mine);
    expect(store.data.has(OLD_APPEARANCE_KEY)).toBe(false);
  });

  it("a saved value that won't parse is the default, rewritten as valid data", () => {
    const store = memory({ [COMPANION_STORAGE_KEY]: "{not json" });
    expect(loadCompanion(store)).toEqual(defaultCompanion());
    expect(JSON.parse(store.data.get(COMPANION_STORAGE_KEY)!)).toEqual(defaultCompanion());
  });

  it("reading never writes (the settings window only reads)", () => {
    const writes: string[] = [];
    const store: StorageLike = {
      getItem: (k) => (k === OLD_APPEARANCE_KEY ? oldAppearance("t1-default", { on: false, skin: "pilcrow", palette: "ink" }) : null),
      setItem: (k) => void writes.push(`set ${k}`),
      removeItem: (k) => void writes.push(`remove ${k}`),
    };
    expect(readCompanion(store)).toEqual({ on: false, skin: "pilcrow", palette: "ink", accessory: null });
    expect(writes).toEqual([]);
  });

  it("storage that throws or refuses: the default, nothing thrown, and the old appearance kept when the save fails", () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {
        throw new Error("x");
      },
    };
    expect(loadCompanion(throwing)).toEqual(defaultCompanion());
    expect(saveCompanion(throwing, defaultCompanion())).toBe(false);
    expect(loadCompanion(null)).toEqual(defaultCompanion());
    expect(saveCompanion(null, defaultCompanion())).toBe(false);
    // Full storage: the save fails, so the old appearance stays, and the pet with it, for the next launch.
    const old = oldAppearance("t1-default", { on: false, skin: "pilcrow", palette: "default", accessory: null });
    const full = memory({ [OLD_APPEARANCE_KEY]: old });
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(loadCompanion(full)).toMatchObject({ on: false, skin: "pilcrow" });
    expect(full.data.get(OLD_APPEARANCE_KEY)).toBe(old);
  });
});

describe("parseCompanion", () => {
  it("falls back field by field on unknown skins, palettes, accessories and a non-boolean on", () => {
    expect(parseCompanion({ on: "yes", skin: "evil", palette: "x", accessory: "beanie" })).toEqual(defaultCompanion());
    expect(parseCompanion({ on: false, skin: "evil" })).toEqual({ ...defaultCompanion(), on: false });
    expect(parseCompanion({ on: true, skin: "bookworm", palette: "no-such-palette" })).toEqual({ on: true, skin: "bookworm", palette: "default", accessory: null });
    expect(parseCompanion({ on: true, skin: "__proto__" })).toEqual({ on: true, skin: DEFAULT_SKIN, palette: "default", accessory: null });
    // An accessory belongs to its species: one the skin doesn't have, or anything not an id, is nothing worn.
    expect(parseCompanion({ on: true, skin: "cassette", palette: "mint", accessory: "crown" })).toEqual({ on: true, skin: "cassette", palette: "mint", accessory: null });
    expect(parseCompanion({ on: true, skin: "test-dummy", accessory: "beanie" }).accessory).toBeNull();
    expect(parseCompanion({ on: true, skin: "pilcrow", accessory: "__proto__" }).accessory).toBeNull();
    expect(parseCompanion({ on: true, skin: "pilcrow", accessory: 3 }).accessory).toBeNull();
    for (const junk of ["junk", null, undefined, 3, [], [true]]) expect(parseCompanion(junk), String(junk)).toEqual(defaultCompanion());
  });
});

describe("pickCompanion (C6a, D2c)", () => {
  const off = { on: false, skin: "pilcrow", palette: "ink", accessory: null };
  it("picks the species, turned on, keeping a palette it also has and otherwise its default", () => {
    expect(pickCompanion(off, "pilcrow", "marker")).toEqual({ on: true, skin: "pilcrow", palette: "marker", accessory: null });
    expect(pickCompanion(off, "bookworm")).toEqual({ on: true, skin: "bookworm", palette: "default", accessory: null }); // no "ink"
    expect(pickCompanion({ ...off, palette: "default" }, "cassette")).toEqual({ on: true, skin: "cassette", palette: "default", accessory: null });
    expect(pickCompanion(off, "cassette", "chrome")).toEqual({ on: true, skin: "cassette", palette: "chrome", accessory: null });
    expect(pickCompanion(off, "cassette", "kraft")).toEqual({ on: true, skin: "cassette", palette: "default", accessory: null });
  });
  it("picks an accessory, turned on; another species keeps it if it has one by that id; null takes it off", () => {
    const worn = pickCompanion(off, "pilcrow", "ink", "beanie");
    expect(worn).toEqual({ on: true, skin: "pilcrow", palette: "ink", accessory: "beanie" });
    expect(pickCompanion(worn, "cassette")).toEqual({ on: true, skin: "cassette", palette: "default", accessory: "beanie" });
    expect(pickCompanion(worn, "test-dummy").accessory, "the dummy has none").toBeNull();
    expect(pickCompanion(worn, "pilcrow", "ink", null)).toEqual({ on: true, skin: "pilcrow", palette: "ink", accessory: null });
    expect(pickCompanion(off, "pilcrow", "ink", "crown").accessory).toBeNull();
  });
  it("an unknown species changes nothing", () => {
    expect(pickCompanion(off, "dragon", "default")).toBe(off);
  });
});
