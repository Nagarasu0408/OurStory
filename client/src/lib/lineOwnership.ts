import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { Node } from "@tiptap/pm/model";
import { ySyncPluginKey } from "@tiptap/y-tiptap";

export type Author = { id: string; name: string; color: string; avatar: string };

const othersLines = (doc: Node, me: string) => {
  const lines: string[] = [];
  doc.forEach((node) => {
    if (node.attrs.authorId && node.attrs.authorId !== me) lines.push(JSON.stringify(node.toJSON()));
  });
  return JSON.stringify(lines);
};

export const LineOwnership = Extension.create<{ me: string; editAll: boolean; onBlocked: () => void }>({
  name: "lineOwnership",
  addOptions: () => ({ me: "", editAll: false, onBlocked: () => {} }),

  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule", "image", "table", "taskList", "shape"],
      attributes: {
        authorId: {
          default: null,
          keepOnSplit: false,
          parseHTML: () => null, // pasted text is claimed by whoever pastes it
          renderHTML: (attrs) => (attrs.authorId ? { "data-author": attrs.authorId } : {})
        }
      }
    }];
  },

  addProseMirrorPlugins() {
    const { me, editAll, onBlocked } = this.options;
    return [new Plugin({
      filterTransaction(tr, state) {
        if (editAll || !tr.docChanged || tr.getMeta(ySyncPluginKey)?.isChangeOrigin) return true;
        const allowed = othersLines(state.doc, me) === othersLines(tr.doc, me);
        if (!allowed) onBlocked();
        return allowed;
      },
      appendTransaction(transactions, _old, state) {
        const local = transactions.some((t) => t.docChanged && !t.getMeta(ySyncPluginKey)?.isChangeOrigin);
        if (!local) return null;
        const tr = state.tr;
        const { from } = state.selection;
        state.doc.forEach((node, pos) => {
          const touched = node.textContent || (from >= pos && from <= pos + node.nodeSize);
          if (!node.attrs.authorId && touched) tr.setNodeAttribute(pos, "authorId", me);
        });
        return tr.docChanged ? tr : null;
      }
    })];
  }
});
