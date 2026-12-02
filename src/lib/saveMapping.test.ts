import { describe, expect, it } from "vitest";
import mappingText from "../../public/decks/power-patron-ars-magna-artmage.mapping.json?raw";
import { deckFromMappingText } from "./defaultDeck";
import { createDocument, serializeMapping } from "./document";
import { buildDeckIndex, chooseDeckFile, decideSave, freeFileName, mappingName } from "./saveMapping";

const named = (name: string) => serializeMapping({ ...createDocument(name), name });
/** A deck with one card, which is what a new file needs to be worth listing. */
const withCard = (name: string) =>
  serializeMapping({
    ...createDocument(name),
    name,
    main: [{ card_id: 1, quantity: 1, taxonomy: { roles: [], opening_quality: { going_first: null, going_second: null } } }],
  });

describe("saving over the default mapping", () => {
  it("overwrites only when the deck has the same name as the one in the file", () => {
    expect(decideSave(named("Power Patron"), named("Power Patron"))).toEqual({ ok: true });
    // Surrounding spaces do not make a different name.
    expect(decideSave(named("Power Patron"), named("  Power Patron "))).toEqual({ ok: true });
  });

  it("refuses a deck with another name and says why", () => {
    const decision = decideSave(named("Power Patron"), named("Ritual"));
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.reason).toContain('"Power Patron"');
  });

  it("refuses when there is no file to replace, or either side is not a mapping", () => {
    expect(decideSave(null, named("Power Patron")).ok).toBe(false);
    expect(decideSave(named("Power Patron"), "not json").ok).toBe(false);
    expect(decideSave(named("Power Patron"), '{"name":"Power Patron"}').ok).toBe(false);
    expect(decideSave("<html></html>", named("Power Patron")).ok).toBe(false);
  });

  it("reads the name from a mapping file's text", () => {
    expect(mappingName(named("Power Patron"))).toBe("Power Patron");
    expect(mappingName("[]")).toBeNull();
    expect(mappingName("")).toBeNull();
  });
});

describe("choosing which deck file a saved deck replaces", () => {
  const files = [
    { file: "a.mapping.json", text: named("Power Patron") },
    { file: "b.mapping.json", text: named("Ritual") },
  ];

  it("picks the file that holds a deck of the same name", () => {
    expect(chooseDeckFile(files, named("Ritual"))).toEqual({ file: "b.mapping.json", created: false });
    expect(chooseDeckFile(files, named("  Power Patron "))).toEqual({ file: "a.mapping.json", created: false });
  });

  it("adds a deck with a new name as a new file named after it", () => {
    expect(chooseDeckFile(files, withCard("Elfnote Ars Magna"))).toEqual({
      file: "elfnote-ars-magna.mapping.json",
      created: true,
    });
    // A file that is not a mapping is still refused.
    expect("reason" in chooseDeckFile(files, "not json")).toBe(true);
    expect("reason" in chooseDeckFile([], "not json")).toBe(true);
  });

  it("does not add a deck with no name, the placeholder name, or no cards", () => {
    const blank = chooseDeckFile(files, withCard("  "));
    expect("reason" in blank && blank.reason).toContain("name");
    expect("reason" in chooseDeckFile(files, withCard("untitled"))).toBe(true);
    const empty = chooseDeckFile(files, named("Something new"));
    expect("reason" in empty && empty.reason).toContain("no cards");
  });

  it("does not guess between two files with the same name", () => {
    const twins = [...files, { file: "c.mapping.json", text: named("Ritual") }];
    const result = chooseDeckFile(twins, named("Ritual"));
    expect("reason" in result && result.reason).toContain("More than one");
  });

  it("ignores a file in the folder that is not readable", () => {
    const withBroken = [...files, { file: "broken.mapping.json", text: "<html>" }];
    expect(chooseDeckFile(withBroken, named("Ritual"))).toEqual({ file: "b.mapping.json", created: false });
  });
});

describe("naming a new deck file", () => {
  it("uses the deck's name in lower case with hyphens", () => {
    expect(freeFileName([], "Power Patron: Light & Darkness (50)")).toBe("power-patron-light-darkness-50.mapping.json");
    expect(freeFileName([], "!!!")).toBe("deck.mapping.json");
  });

  it("never takes a name a file already has, whatever its case", () => {
    expect(freeFileName(["ritual.mapping.json"], "Ritual")).toBe("ritual-2.mapping.json");
    expect(freeFileName(["ritual.mapping.json", "Ritual-2.mapping.json"], "Ritual")).toBe("ritual-3.mapping.json");
  });

  it("is a bare file name the deck list accepts", () => {
    const file = freeFileName([], "../../etc/passwd");
    expect(file).toMatch(/^[A-Za-z0-9._-]+\.mapping\.json$/);
    expect(file).not.toContain("/");
  });
});

describe("the deck list written after a new deck is added", () => {
  const files = [
    { file: "b.mapping.json", text: named("Ritual") },
    { file: "a.mapping.json", text: named("Power Patron") },
    { file: "broken.mapping.json", text: "<html>" },
  ];

  it("lists every readable deck by file name and keeps the default", () => {
    const index = JSON.parse(buildDeckIndex(files, "b.mapping.json"));
    expect(index.default).toBe("b.mapping.json");
    expect(index.decks).toEqual([
      { file: "a.mapping.json", name: "Power Patron" },
      { file: "b.mapping.json", name: "Ritual" },
    ]);
  });

  it("falls back to the first deck when the default file is gone, and ends with a newline", () => {
    const text = buildDeckIndex(files, "gone.mapping.json");
    expect(JSON.parse(text).default).toBe("a.mapping.json");
    expect(text.endsWith("\n")).toBe(true);
  });
});

describe("the default deck's mapping file", () => {
  it("is a readable deck with cards and its models", () => {
    const doc = deckFromMappingText(mappingText);
    expect(doc).not.toBeNull();
    expect(doc!.main.length).toBeGreaterThan(0);
    expect(doc!.hand_condition_sets.length).toBeGreaterThan(0);
    expect(doc!.groups.length).toBeGreaterThan(0);
  });

  it("is saved in the app's own format, so saving it back changes nothing", () => {
    const doc = deckFromMappingText(mappingText)!;
    expect(serializeMapping(doc).trim()).toBe(mappingText.replace(/\r\n/g, "\n").trim());
  });

  it("is not read from a page that is not a mapping", () => {
    expect(deckFromMappingText("<!doctype html><html></html>")).toBeNull();
    expect(deckFromMappingText("{}")).toBeNull();
    expect(deckFromMappingText(serializeMapping(createDocument("empty")))).toBeNull();
  });
});
