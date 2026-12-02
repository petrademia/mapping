import { SAVE_DECK_MAPPING_PATH } from "./saveMapping";

export type SaveResult =
  | { saved: true; path: string; created: boolean }
  | { saved: false; reason: string | null };

/**
 * Asks the dev server to write this deck into public/decks/: over the file that holds a deck of
 * the same name, or as a new file (listed in index.json) when no file has that name. Outside the
 * dev server (a built or hosted copy) there is nothing to ask, so the caller downloads the file.
 */
export async function saveOverDeckMapping(text: string): Promise<SaveResult> {
  if (!import.meta.env.DEV) return { saved: false, reason: null };
  try {
    const response = await fetch(SAVE_DECK_MAPPING_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: text,
    });
    const body: unknown = await response.json().catch(() => null);
    const record = (body ?? {}) as { saved?: unknown; created?: unknown; path?: unknown; reason?: unknown };
    if (response.ok && record.saved === true && typeof record.path === "string") {
      return { saved: true, path: record.path, created: record.created === true };
    }
    return { saved: false, reason: typeof record.reason === "string" ? record.reason : null };
  } catch {
    return { saved: false, reason: null };
  }
}
