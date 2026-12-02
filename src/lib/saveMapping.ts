/**
 * Saving a deck to a file, as the dev server does it. The rule is kept here, with no file
 * access, so it can be tested: a deck replaces the file in `public/decks/` that holds a deck
 * of the same name, and a deck with a new name is added as a new file and listed in the index.
 * It never overwrites a file of another name.
 */
/** Where the dev server accepts a mapping to save over the deck file with the same name. */
export const SAVE_DECK_MAPPING_PATH = "/__save-deck-mapping";

/**
 * Which file `incoming` is saved to, and whether that file is new. A deck replaces the file that
 * holds a deck of the same name. A name no file has becomes a new file, named after the deck, so
 * the deck appears in the "Open a deck" list. `files` are the mapping files in the decks folder.
 * Two files with the same name are never guessed between, and a deck with no name or no cards is
 * not added (the app downloads it instead).
 */
export function chooseDeckFile(
  files: readonly { file: string; text: string }[],
  incoming: string,
): { file: string; created: boolean } | { reason: string } {
  const next = mappingName(incoming);
  if (next === null) return { reason: "That is not a MAPPING file." };
  const same = files.filter((entry) => mappingName(entry.text) === next);
  if (same.length > 1) {
    return { reason: `More than one file in public/decks is named "${next}", so nothing was overwritten.` };
  }
  if (same.length === 1) return { file: same[0]!.file, created: false };
  if (next === "" || next.toLowerCase() === "untitled") {
    return { reason: "Give the deck a name to add it to the deck list." };
  }
  if (!deckHasCards(incoming)) return { reason: "A deck with no cards is not added to the deck list." };
  return { file: freeFileName(files.map((entry) => entry.file), next), created: true };
}

/** Whether a mapping file's text holds at least one card. */
function deckHasCards(text: string): boolean {
  try {
    const record = JSON.parse(text) as Record<string, unknown>;
    return ["main", "extra", "side"].some((key) => Array.isArray(record[key]) && (record[key] as unknown[]).length > 0);
  } catch {
    return false;
  }
}

/** A file name for a deck, such as "my-deck.mapping.json", that no file in the folder has yet. */
export function freeFileName(taken: readonly string[], deckName: string): string {
  const base =
    deckName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "deck";
  const used = new Set(taken.map((file) => file.toLowerCase()));
  let candidate = `${base}.mapping.json`;
  for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}.mapping.json`;
  return candidate;
}

/**
 * The text of `public/decks/index.json` for the mapping files in the folder: every readable deck,
 * sorted by file name, with the default kept while its file is still there, else the first deck.
 * It is the same list `npm run decks:index` writes.
 */
export function buildDeckIndex(
  files: readonly { file: string; text: string }[],
  previousDefault: string | null,
): string {
  const decks = files
    .filter((entry) => mappingName(entry.text) !== null)
    .map((entry) => ({ file: entry.file, name: mappingName(entry.text) || entry.file }))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  const kept = decks.some((deck) => deck.file === previousDefault) ? previousDefault : (decks[0]?.file ?? null);
  return `${JSON.stringify({ default: kept, decks }, null, 2)}\n`;
}

export type SaveDecision = { ok: true } | { ok: false; reason: string };

/** The deck name inside a mapping file's text, or null when it is not a mapping. */
export function mappingName(text: string): string | null {
  try {
    const value: unknown = JSON.parse(text);
    if (value === null || typeof value !== "object") return null;
    const record = value as Record<string, unknown>;
    if (typeof record.name !== "string" || !Array.isArray(record.main)) return null;
    return record.name.trim();
  } catch {
    return null;
  }
}

/**
 * Whether `incoming` may replace the file that currently holds `existing` (null when there
 * is no such file).
 */
export function decideSave(existing: string | null, incoming: string): SaveDecision {
  const next = mappingName(incoming);
  if (next === null) return { ok: false, reason: "That is not a MAPPING file." };
  if (existing === null) return { ok: false, reason: "There is no default mapping file to replace." };
  const current = mappingName(existing);
  if (current === null) return { ok: false, reason: "The default mapping file is not readable, so it was left alone." };
  if (current !== next) {
    return {
      ok: false,
      reason: `The default mapping is named "${current}" and this deck is named "${next}", so it was not overwritten.`,
    };
  }
  return { ok: true };
}
