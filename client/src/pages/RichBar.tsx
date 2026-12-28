import { useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { calculate, shrinkImage, TEMPLATES } from "../lib/tools";

type Props = { editor: Editor; onTemplate: (key: string) => void; notify: (message: string) => void };

export default function RichBar({ editor, onTemplate, notify }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [picker, setPicker] = useState(false);
  const run = () => editor.chain().focus();
  const button = (label: string, title: string, action: () => unknown) => (
    <button key={title} type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={() => void action()}>{label}</button>
  );
  const select = (title: string, options: [string, string][], apply: (v: string) => unknown) => (
    <select aria-label={title} value="" onChange={(e) => void apply(e.target.value)}>
      <option value="" disabled>{title}</option>
      {options.map(([label, v]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );

  const addImage = async (picked?: File) => {
    if (!picked) return;
    try { run().setImage({ src: await shrinkImage(picked), alt: picked.name }).run(); }
    catch { notify("That image could not be read."); }
  };
  const addLink = () => {
    const url = window.prompt("Link address (https://…). Leave empty to remove the link.");
    if (url === null) return;
    if (!url) return run().unsetLink().run();
    if (!/^https?:\/\//i.test(url)) return notify("A link must start with http:// or https://");
    return editor.state.selection.empty
      ? run().insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run()
      : run().setLink({ href: url }).run();
  };
  const addShape = (kind: string) => run().insertContent({ type: "shape", attrs: { kind, label: window.prompt("Text inside the shape") ?? "" } }).run();
  const calc = () => {
    const { from, to } = editor.state.selection;
    const result = calculate(editor.state.doc.textBetween(from, to));
    if (result === null) return notify("Select a sum such as (12 + 8) * 3, then press Calculate.");
    return run().insertContentAt(to, ` = ${result}`).run();
  };
  // Adds up the numbers above the cursor in the same table column.
  const sumColumn = () => {
    const { $from } = editor.state.selection;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name !== "table") continue;
      const table = $from.node(d), rowIndex = $from.index(d), column = $from.index(d + 1);
      let total = 0;
      for (let r = 0; r < rowIndex; r++) total += Number(table.child(r).maybeChild(column)?.textContent.replace(/,/g, "")) || 0;
      return run().insertContent(String(total)).run();
    }
    return notify("Click in the table cell where the total should go.");
  };
  const exportWord = () => {
    const url = URL.createObjectURL(new Blob([`<html><meta charset="utf-8"><body>${editor.getHTML()}</body></html>`], { type: "application/msword" }));
    Object.assign(document.createElement("a"), { href: url, download: "manuscript.doc" }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <fieldset className="rich" disabled={!editor.isEditable}>
      {button("Templates", "Choose a template", () => setPicker(true))}
      {button("↶", "Undo", () => run().undo().run())}
      {button("↷", "Redo", () => run().redo().run())}
      {select("Style", [["Normal", "0"], ["Chapter title", "1"], ["Scene title", "2"], ["Subheading", "3"]], (v) =>
        v === "0" ? run().setParagraph().run() : run().setHeading({ level: Number(v) as 1 | 2 | 3 }).run())}
      {select("Font", [["Serif", "Georgia, serif"], ["Sans", "Arial, sans-serif"], ["Script", "'Courier New', monospace"], ["Comic", "'Comic Sans MS', 'Comic Neue', cursive"]], (v) => run().setFontFamily(v).run())}
      {select("Size", ["12", "14", "18", "24", "32", "48"].map((n) => [n, `${n}px`]), (v) => run().setFontSize(v).run())}
      {select("Spacing", [["Single", "1.2"], ["1.5", "1.5"], ["Double", "2"]], (v) => run().setLineHeight(v).run())}
      {button("B", "Bold", () => run().toggleBold().run())}
      {button("I", "Italic", () => run().toggleItalic().run())}
      {button("U", "Underline", () => run().toggleUnderline().run())}
      {button("S̶", "Strikethrough", () => run().toggleStrike().run())}
      <input type="color" title="Text colour" defaultValue="#f2c66d" onChange={(e) => run().setColor(e.target.value).run()} />
      {button("🖍", "Highlight", () => run().toggleHighlight({ color: "#7a5c14" }).run())}
      {button("Tx", "Clear formatting", () => run().unsetAllMarks().run())}
      {select("Align", [["Left", "left"], ["Center", "center"], ["Right", "right"], ["Justify", "justify"]], (v) => run().setTextAlign(v).run())}
      {button("• List", "Bullet list", () => run().toggleBulletList().run())}
      {button("1. List", "Numbered list", () => run().toggleOrderedList().run())}
      {button("☑", "Checklist", () => run().toggleTaskList().run())}
      {button("❝", "Quote", () => run().toggleBlockquote().run())}
      {button("―", "Divider", () => run().setHorizontalRule().run())}
      {button("🔗", "Link", addLink)}
      {button("🖼 Image", "Upload image", () => file.current?.click())}
      {select("Shape", [["Box", "box"], ["Circle", "circle"], ["Speech bubble", "bubble"], ["Burst", "burst"], ["Arrow", "arrow"]], addShape)}
      {button("▦ Table", "Insert table", () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
      {select("Edit table", [["Add row", "addRowAfter"], ["Add column", "addColumnAfter"], ["Delete row", "deleteRow"], ["Delete column", "deleteColumn"], ["Delete table", "deleteTable"]], (v) =>
        run()[v as "addRowAfter"]().run())}
      {button("= Calc", "Calculate selected sum", calc)}
      {button("Σ Sum", "Sum table column", sumColumn)}
      {button("⬇ Word", "Download for Word", exportWord)}
      {button("🖨 PDF", "Print or save as PDF", () => window.print())}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void addImage(e.target.files?.[0]); e.target.value = ""; }} />
      {picker && (
        <div className="tpl" role="dialog" aria-label="Templates">
          <h3>Choose a template</h3>
          {Object.entries(TEMPLATES).map(([key, t]) => (
            <button key={key} type="button" onClick={() => { onTemplate(key); setPicker(false); }}><b>{t.name}</b><span>{t.about}</span></button>
          ))}
          <button type="button" onClick={() => setPicker(false)}>Close</button>
        </div>
      )}
    </fieldset>
  );
}
