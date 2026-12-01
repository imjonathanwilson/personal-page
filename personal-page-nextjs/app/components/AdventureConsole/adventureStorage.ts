// localStorage slots for Lanternfall. Keys carry the world id and version so a save from another
// version is never offered. Every access is guarded: storage can throw (private mode, blocked data).

const WORLD_ID = "lanternfall";
const WORLD_VERSION = 1;
const prefix = `${WORLD_ID}:v${WORLD_VERSION}`;

export type SaveSlot = "autosave" | "save";

const slotKey = (slot: SaveSlot) => `${prefix}:${slot}`;

export function readSlot(slot: SaveSlot): string | null {
  try {
    return window.localStorage.getItem(slotKey(slot));
  } catch {
    return null;
  }
}

export function writeSlot(slot: SaveSlot, data: string): boolean {
  try {
    window.localStorage.setItem(slotKey(slot), data);
    return true;
  } catch {
    return false;
  }
}

export function clearSlot(slot: SaveSlot): void {
  try {
    window.localStorage.removeItem(slotKey(slot));
  } catch {
    // nothing to clear when storage is unavailable
  }
}
