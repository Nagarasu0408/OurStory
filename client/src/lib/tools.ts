// Arithmetic only (+ - * / and brackets), parsed by hand so no code is ever executed.
export function calculate(input: string): number | null {
  const tokens = input.replace(/[×x]/g, "*").replace(/÷/g, "/").match(/\d+(\.\d+)?|\S/g) ?? [];
  let i = 0;
  const value = (): number => {
    const t = tokens[i++];
    if (t === "-") return -value();
    if (t === "(") { const v = sum(); return tokens[i++] === ")" ? v : NaN; }
    return t && /^\d/.test(t) ? Number(t) : NaN;
  };
  const product = () => { let v = value(); while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * value() : v / value(); return v; };
  const sum = (): number => { let v = product(); while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product(); return v; };
  const result = sum();
  return i === tokens.length && Number.isFinite(result) ? Math.round(result * 1e6) / 1e6 : null;
}

// Shrinks a picture before it is stored. "square" crops the middle, for profile pictures.
export async function shrinkImage(file: File, max = 900, square = false): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const w = square ? Math.min(bitmap.width, bitmap.height) : bitmap.width;
  const h = square ? w : bitmap.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}
const p = (text = "", textAlign = "left") => ({ type: "paragraph", attrs: { textAlign }, content: text ? [{ type: "text", text }] : [] });
const h = (level: number, text: string) => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const shape = (kind: string, label: string) => ({ type: "shape", attrs: { kind, label } });
const cell = (...content: object[]) => ({ type: "tableCell", content });
const panels = (a: string, b: string) => ({ type: "tableRow", content: [a, b].map((t) => cell(p(t), p("Picture: "), p("Dialogue: "))) });
const list = (...items: string[]) => ({ type: "bulletList", content: items.map((t) => ({ type: "listItem", content: [p(t)] })) });

export const TEMPLATES: Record<string, { name: string; about: string; content: object[] }> = {
  blank: { name: "Blank", about: "A clean page", content: [p()] },
  poem: { name: "Poem", about: "Centred verses", content: [h(1, "Title of the Poem"), p("by Poet Name", "center"), p("First line of the first verse,", "center"), p("second line that answers it,", "center"), p("third line that turns,", "center"), p("fourth line that rests.", "center"), p("* * *", "center"), p("Begin the second verse here.", "center")] },
  comic: { name: "Comic story", about: "Panels and speech bubbles", content: [h(1, "Issue #1: Title"), p("Setting: where and when", "center"), { type: "table", content: [panels("Panel 1", "Panel 2"), panels("Panel 3", "Panel 4")] }, shape("bubble", "Where are we?"), shape("burst", "BOOM!"), p("To be continued…", "right")] },
  novel: { name: "Novel", about: "Chapters and scenes", content: [h(1, "Chapter One"), h(2, "The Beginning"), p("Open with a person, a place and a problem."), p("Let the second paragraph raise the stakes."), p("* * *", "center"), h(2, "The Turn"), p("Something changes here.")] },
  professional: { name: "Professional writing", about: "Reports and articles", content: [h(1, "Document Title"), p("Author name | Date"), h(2, "Summary"), p("State the main point in two or three sentences."), h(2, "Background"), p("Explain what the reader needs to know."), h(2, "Key points"), list("First point", "Second point", "Third point"), h(2, "Conclusion"), p("Say what should happen next.")] },
  kids: { name: "Kids story", about: "Big text and pictures", content: [h(1, "The Little Star"), shape("circle", "Add a picture"), p("Once upon a time, a little star wanted to see the Earth.", "center"), shape("bubble", "Hello, friends!"), p("So down she floated, soft and bright.", "center"), p("The End", "center")] }
};
