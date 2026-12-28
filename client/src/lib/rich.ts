import { Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import Highlight from "@tiptap/extension-highlight";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { TaskItem, TaskList } from "@tiptap/extension-list";

const Shape = Node.create({
  name: "shape",
  group: "block",
  atom: true,
  addAttributes: () => ({ kind: { default: "box" }, label: { default: "" } }),
  parseHTML: () => [{ tag: "div[data-shape]", getAttrs: (el) => ({ kind: el.getAttribute("data-shape"), label: el.textContent }) }],
  renderHTML: ({ node, HTMLAttributes }) => {
    const { kind, label, ...rest } = HTMLAttributes;
    return ["div", mergeAttributes(rest, { "data-shape": node.attrs.kind }), ["span", node.attrs.label]];
  }
});

export const richKit = (collab: boolean) => [
  StarterKit.configure({ trailingNode: false, ...(collab ? { undoRedo: false as const } : {}) }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Image.configure({ allowBase64: true }),
  TableKit,
  Highlight.configure({ multicolor: true }),
  TextStyleKit,
  TaskList,
  TaskItem.configure({ nested: true }),
  Shape
];
