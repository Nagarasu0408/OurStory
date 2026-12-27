import * as Y from "yjs";

export const FIELD = "default";

const blocksOf = (doc) => doc.getXmlFragment(FIELD).toArray();
const authorOf = (node) => node.getAttribute?.("authorId") || null;
const othersLines = (doc, userId) =>
  blocksOf(doc)
    .filter((n) => authorOf(n) && authorOf(n) !== userId)
    .map((n) => n.toString());

// Rejects an incoming change that edits, deletes, reorders or forges another writer's line.
export function assertOwnLinesOnly(document, update, userId) {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(document));
  const before = othersLines(copy, userId);
  Y.applyUpdate(copy, update);
  const after = othersLines(copy, userId);
  const unowned = blocksOf(copy).some((n) => !authorOf(n) && n.toString().replace(/<[^>]*>/g, "").trim());
  const pending = copy.store.pendingStructs || copy.store.pendingDs;
  copy.destroy();

  if (pending || unowned || JSON.stringify(before) !== JSON.stringify(after)) {
    throw new Error("That line belongs to another writer.");
  }
}
