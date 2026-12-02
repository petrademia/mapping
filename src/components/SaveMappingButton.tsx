import { serializeMapping, type MappingDocument } from "../lib/document";
import { download, slug } from "../lib/download";
import { saveOverDeckMapping } from "../lib/saveMappingClient";
import { Icon } from "./IconButton";

interface Props {
  doc: MappingDocument;
  onStatus: (message: string) => void;
  /** Called after the deck was written to public/decks, so the deck list can be read again. */
  onSaved?: () => void;
}

/**
 * Saves the deck with its models. On the dev server this writes into public/decks/: over the file
 * that holds a deck with the same name, or as a new file that joins the "Open a deck" list. A deck
 * that cannot be written there (no name, no cards, or no dev server) is downloaded instead.
 */
export function SaveMappingButton({ doc, onStatus, onSaved }: Props) {
  return (
    <button
      type="button"
      className="primary"
      onClick={() => {
        const text = serializeMapping(doc);
        void saveOverDeckMapping(text).then((result) => {
          if (result.saved) {
            onStatus(result.created ? `Added to the deck list: ${result.path}` : `Saved over ${result.path}`);
            onSaved?.();
            return;
          }
          download(`${slug(doc.name)}.mapping.json`, text);
          onStatus(result.reason ? `Downloaded the mapping. ${result.reason}` : "Downloaded the mapping.");
        });
      }}
    >
      <Icon name="save" />
      Save mapping
    </button>
  );
}
