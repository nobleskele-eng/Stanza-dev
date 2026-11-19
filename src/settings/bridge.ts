// The settings window and the player talk through Tauri events (M3 L4). The player window owns the pet's setting: it
// alone saves it and sizes its window. The settings window only asks (`settings:*`) and shows what the player reports
// back (`companion:changed`), so the two can never disagree for long or both write at once. Until P1b the player
// reported the whole appearance (theme and companion) and the settings window could ask for Reset appearance; both
// went with the theme system (PLAN.md D20).
//
// Payloads are untrusted on both ends (another window, or anything that can emit): each side checks what it gets.
import { isTauri } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { parseCompanion, type CompanionSetting } from "../companion/setting";

/** The settings window's label (`LABEL` in src-tauri/src/settings_window.rs). */
export const SETTINGS_LABEL = "settings";
export const PLAYER_LABEL = "main";

export const EVENTS = {
  /** settings → player: use this companion setting. */
  companion: "settings:companion",
  /** settings → player: just opened; send me the setting. */
  hello: "settings:hello",
  /** player → settings: the setting now (sent on every change, and in answer to hello). */
  changed: "companion:changed",
} as const;

/** This window's label, or null outside Tauri. */
export function currentWindowLabel(): string | null {
  if (!isTauri()) return null;
  try {
    return getCurrentWindow().label;
  } catch {
    return null;
  }
}

/** Listens for `event`; the returned function stops listening, even if called before listening began. */
function on(event: string, handler: (payload: unknown) => void): () => void {
  let off: (() => void) | null = null;
  let stopped = false;
  listen<unknown>(event, (e) => handler(e.payload)).then(
    (unlisten) => (stopped ? unlisten() : (off = unlisten)),
    (err) => console.error("settings bridge: not listening", event, err),
  );
  return () => {
    stopped = true;
    off?.();
  };
}

const send = (target: string, event: string, payload?: unknown) =>
  emitTo(target, event, payload).catch((err) => console.error("settings bridge: not sent", event, err));

// --- The player's side ---

export interface PlayerSide {
  companion: () => CompanionSetting;
  setCompanion: (next: CompanionSetting) => void;
}

/** Answers the settings window. Outside Tauri, nothing. */
export function installPlayerBridge(player: PlayerSide): () => void {
  if (!isTauri()) return () => {};
  const offs = [
    on(EVENTS.companion, (payload) => player.setCompanion(parseCompanion(payload))),
    on(EVENTS.hello, () => void publishCompanion(player.companion())),
  ];
  return () => offs.forEach((off) => off());
}

/** Tells the settings window (if it's open) what the setting is now. */
export function publishCompanion(companion: CompanionSetting): Promise<void> {
  if (!isTauri()) return Promise.resolve();
  return send(SETTINGS_LABEL, EVENTS.changed, companion);
}

// --- The settings window's side ---

export const askCompanion = (next: CompanionSetting) => send(PLAYER_LABEL, EVENTS.companion, next);

/** Follows the player's setting: says hello once listening, then calls `onCompanion` with each report, checked. */
export function followPlayer(onCompanion: (companion: CompanionSetting) => void): () => void {
  if (!isTauri()) return () => {};
  let off: (() => void) | null = null;
  let stopped = false;
  listen<unknown>(EVENTS.changed, (e) => onCompanion(parseCompanion(e.payload))).then(
    (unlisten) => {
      if (stopped) return unlisten();
      off = unlisten;
      void send(PLAYER_LABEL, EVENTS.hello);
    },
    (err) => console.error("settings bridge: not listening", EVENTS.changed, err),
  );
  return () => {
    stopped = true;
    off?.();
  };
}
