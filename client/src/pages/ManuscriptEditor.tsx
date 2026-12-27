import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import TextAlign from "@tiptap/extension-text-align";
import { apiRequest } from "../lib/api";
import { LineOwnership, type Author } from "../lib/lineOwnership";
import Cover from "../components/Cover";
import type { StoryRoom } from "../types/room";
import "./editor.css";

const COLLAB_URL = import.meta.env.VITE_COLLAB_URL ?? "ws://localhost:1234";
const PAGE_WORDS = 250;

type Session = { token: string; documentName: string; canEdit: boolean };
type Note = { id: string; name: string; quote: string; text: string };
type Props = { roomId: string; title: string; book: StoryRoom["book"]; isOwner: boolean; me: Author; authors: Author[] };

export default function ManuscriptEditor(props: Props) {
  const [live, setLive] = useState<{ provider: HocuspocusProvider; canEdit: boolean } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let provider: HocuspocusProvider | undefined;
    const getSession = async () => {
      const result = await apiRequest<Session>(`/rooms/${props.roomId}/document-token`, { method: "POST" });
      if (!result.data) throw new Error("Could not open the manuscript.");
      return result.data;
    };
    getSession()
      .then((session) => {
        if (cancelled) return;
        provider = new HocuspocusProvider({
          url: COLLAB_URL,
          name: session.documentName,
          token: async () => (await getSession()).token
        });
        setLive({ provider, canEdit: session.canEdit });
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => { cancelled = true; provider?.destroy(); setLive(null); };
  }, [props.roomId]);

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!live) return <p className="ms-wait">Opening the manuscript…</p>;
  return <Canvas {...props} {...live} />;
}

function Canvas({ book, roomId, title, isOwner, me, authors, provider, canEdit }: Props & { provider: HocuspocusProvider; canEdit: boolean }) {
  const [synced, setSynced] = useState(provider.isSynced);
  const [status, setStatus] = useState("connecting");
  const [notice, setNotice] = useState("");
  const [focus, setFocus] = useState(false);
  const [target, setTarget] = useState(5000);

  useEffect(() => {
    const onSynced = () => setSynced(true);
    const onStatus = (e: { status: string }) => setStatus(e.status);
    provider.on("synced", onSynced);
    provider.on("status", onStatus);
    const onDenied = () => setNotice("Could not access the manuscript. Please refresh the page.");
    provider.on("authenticationFailed", onDenied);
    return () => { provider.off("synced", onSynced); provider.off("status", onStatus); provider.off("authenticationFailed", onDenied); };
  }, [provider]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const [tab, setTab] = useState<"book" | "goals" | "comments">("book");
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [publishing, setPublishing] = useState(false);
  const shared = provider.document.getArray<Note>("comments");

  useEffect(() => {
    const update = () => setNotes(shared.toArray());
    shared.observe(update);
    update();
    return () => shared.unobserve(update);
  }, [shared]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ undoRedo: false, trailingNode: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Collaboration.configure({ document: provider.document }),
      CollaborationCaret.configure({ provider, user: me }),
      LineOwnership.configure({
        me: me.id,
        editAll: isOwner,
        onBlocked: () => setNotice("This line belongs to another writer. Press Enter at the end of it to start your own line.")
      })
    ],
    editorProps: { attributes: { class: "ms-prose", spellcheck: "true", "aria-label": "Manuscript" } }
  }, [provider]);

  useEffect(() => {
    editor?.setEditable(canEdit && synced && status !== "disconnected");
  }, [editor, canEdit, synced, status]);

  const info = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      const chapters: { title: string; pos: number; level: number; words: number }[] = [];
      const counts: Record<string, number> = {};
      let words = 0;
      let chapter = -1;
      e.state.doc.forEach((node, pos) => {
        const count = node.textBetween(0, node.content.size, " ").split(/\s+/).filter(Boolean).length;
        words += count;
        if (node.attrs.authorId) counts[node.attrs.authorId] = (counts[node.attrs.authorId] ?? 0) + count;
        if (node.type.name === "heading") {
          chapters.push({ title: node.textContent || "Untitled", pos, level: node.attrs.level, words: 0 });
          if (node.attrs.level === 1) chapter = chapters.length - 1;
        }
        if (chapter >= 0) chapters[chapter].words += count;
      });
      const tops = chapters.filter((c) => c.level === 1);
      const at = tops.filter((c) => c.pos <= e.state.selection.from).length;
      return { chapters, counts, words, at, heading: tops[at - 1]?.title ?? title, characters: e.state.doc.textContent.length };
    }
  });

  if (!editor || !info) return null;

  const chain = () => editor.chain().focus();
  const tools: [string, string, () => void, boolean?][] = [
    ["↶", "Undo", () => chain().undo().run()],
    ["↷", "Redo", () => chain().redo().run()],
    ["Text", "Normal text", () => chain().setParagraph().run(), editor.isActive("paragraph")],
    ["Chapter", "Chapter title", () => chain().toggleHeading({ level: 1 }).run(), editor.isActive("heading", { level: 1 })],
    ["Scene", "Scene title", () => chain().toggleHeading({ level: 2 }).run(), editor.isActive("heading", { level: 2 })],
    ["B", "Bold", () => chain().toggleBold().run(), editor.isActive("bold")],
    ["I", "Italic", () => chain().toggleItalic().run(), editor.isActive("italic")],
    ["U", "Underline", () => chain().toggleUnderline().run(), editor.isActive("underline")],
    ["• List", "Bullet list", () => chain().toggleBulletList().run(), editor.isActive("bulletList")],
    ["❝", "Quote", () => chain().toggleBlockquote().run(), editor.isActive("blockquote")],
    ["Left", "Align left", () => chain().setTextAlign("left").run()],
    ["Center", "Align center", () => chain().setTextAlign("center").run()],
    ["Justify", "Justify", () => chain().setTextAlign("justify").run()]
  ];
  const color = new Map(authors.map((a) => [a.id, a]));
  const ownerCss = authors.map((a) =>
    `.ms-prose > [data-author="${a.id}"]{--owner:${a.color}}.ms-prose > [data-author="${a.id}"]::before{content:${JSON.stringify(a.id === me.id ? "You" : a.name.split(" ")[0])}}`
  ).join("");

  const publish = async () => {
    setPublishing(true);
    try {
      await apiRequest(`/rooms/${roomId}/publish`, { method: "POST", body: JSON.stringify({ content: editor.getJSON() }) });
      setNotice("Published. The library now has the latest version.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setPublishing(false);
    }
  };

  const addNote = () => {
    const { from, to } = editor.state.selection;
    if (!draft.trim()) return;
    shared.push([{ id: crypto.randomUUID(), name: me.name, quote: editor.state.doc.textBetween(from, to, " ").slice(0, 140), text: draft.trim() }]);
    setDraft("");
  };

  return (
    <main className="ms-shell">
      <header className="pw-top">
        <Link className="brand" to="/library"><span className="brand-mark">C</span><span>cowrite</span></Link>
        <div className="pw-faces">{authors.map((a) => <i key={a.id} title={a.name} style={{ borderColor: a.color }}>{a.name.slice(0, 2).toUpperCase()}</i>)}</div>
        <Link to="/library">Library</Link>
        <Link className="pw-outline" to={`/rooms/${roomId}`}>Share</Link>
        {isOwner && <button type="button" className="pw-publish" disabled={publishing || !synced} onClick={() => void publish()}>{publishing ? "Publishing…" : "Publish"}</button>}
      </header>

      <div className={`ms${focus ? " is-focus" : ""}`}>
        <style>{ownerCss}</style>
        <div className="ms-bar" role="toolbar" aria-label="Formatting">
          {tools.map(([label, name, run, active]) => (
            <button key={name} type="button" title={name} aria-label={name} className={active ? "on" : ""}
              disabled={!editor.isEditable} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
          ))}
          <button type="button" onClick={() => setFocus(!focus)}>{focus ? "Show panels" : "Focus"}</button>
        </div>

        <aside className="ms-side">
          <Link to="/profile">Profile</Link>
          <Link to="/library">Library</Link>
          <h2>{title}</h2>
          <small>{info.words.toLocaleString()} words, {Math.min(100, Math.round((info.words / target) * 100))}%</small>
          <progress value={info.words} max={target} />
          <h3>Chapters</h3>
          {info.chapters.map((c) => (
            <button key={c.pos} type="button" className={`ms-chapter l${c.level}`}
              onClick={() => (editor.view.nodeDOM(c.pos) as HTMLElement | null)?.scrollIntoView({ behavior: "smooth", block: "center" })}>
              <span>{c.level === 1 ? `${info.chapters.filter((x) => x.level === 1 && x.pos <= c.pos).length}. ` : ""}{c.title}</span>{c.level === 1 && <small>{c.words}</small>}
            </button>
          ))}
          <button type="button" className="ms-add" disabled={!editor.isEditable}
            onClick={() => chain().insertContentAt(editor.state.doc.content.size, { type: "heading", attrs: { level: 1 } }).focus("end").run()}>+ Add chapter</button>
        </aside>

        <div className="ms-desk"><div className="ms-sheet"><header><small>{info.at ? `Chapter ${info.at}` : "Manuscript"}</small><h1>{info.heading}</h1></header><EditorContent editor={editor} /></div></div>

        <aside className="ms-side">
          <div className="ms-tabs">
            <button type="button" className={tab === "book" ? "on" : ""} onClick={() => setTab("book")}>Book</button>
            <button type="button" className={tab === "goals" ? "on" : ""} onClick={() => setTab("goals")}>Goals</button>
            <button type="button" className={tab === "comments" ? "on" : ""} onClick={() => setTab("comments")}>Comments</button>
          </div>
          {tab === "book" ? (
            <div className="ms-book">
              <Cover title={title} author={authors[0].name} url={book.coverImageUrl} />
              <dl>
                <dt>Author</dt><dd>{authors[0].name}</dd>
                <dt>Genre</dt><dd>{book.genre}</dd>
                <dt>Target words</dt><dd>{target.toLocaleString()}</dd>
                <dt>Status</dt><dd>{book.status === "published" ? "Published" : "In progress"}</dd>
              </dl>
            </div>
          ) : tab === "goals" ? (
            <>
              <progress value={info.words} max={target} />
              <label>Word goal <input type="number" min={100} step={500} value={target} onChange={(e) => setTarget(Number(e.target.value) || 100)} /></label>
              <h2>Writers</h2>
              {[...color.values()].map((a) => (
                <p key={a.id} className="ms-writer"><i style={{ background: a.color }} />{a.name}<span>{info.counts[a.id] ?? 0} words</span></p>
              ))}
            </>
          ) : (
            <>
              {canEdit && (
                <>
                  <textarea rows={3} value={draft} placeholder="Select text, then write a comment" onChange={(e) => setDraft(e.target.value)} />
                  <button type="button" className="ms-add" onClick={addNote}>Add comment</button>
                </>
              )}
              {notes.map((n, i) => (
                <div className="ms-card" key={n.id}>
                  <strong>{n.name}</strong>
                  {n.quote && <blockquote>{n.quote}</blockquote>}
                  <p>{n.text}</p>
                  {canEdit && <button type="button" onClick={() => shared.delete(i)}>Resolve</button>}
                </div>
              ))}
            </>
          )}
        </aside>

        <footer className="ms-foot">
          <span>{info.words.toLocaleString()} words</span>
          <span>{info.characters.toLocaleString()} characters</span>
          <span>{Math.ceil(info.words / PAGE_WORDS)} pages</span>
          <span>{Math.min(100, Math.round((info.words / target) * 100))}% of goal</span>
          <span>{status === "connected" && synced ? "Saved live" : status}</span>
        </footer>
      </div>
      {notice && <div className="ms-toast" role="status">{notice}</div>}
    </main>
  );
}
