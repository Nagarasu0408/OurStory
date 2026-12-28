import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import RichBar from "./RichBar";
import { richKit } from "../lib/rich";
import { TEMPLATES } from "../lib/tools";
import { apiRequest } from "../lib/api";
import { LineOwnership, type Author } from "../lib/lineOwnership";
import Avatar from "../components/Avatar";
import Cover from "../components/Cover";
import type { StoryRoom } from "../types/room";
import "./editor.css";

const COLLAB_URL = import.meta.env.VITE_COLLAB_URL ?? "ws://localhost:1234";
const PAGE_WORDS = 250;

type Session = { token: string; documentName: string; canEdit: boolean };
type Note = { id: string; name: string; quote: string; text: string };
type Props = { roomId: string; title: string; book: StoryRoom["book"]; isOwner: boolean; me: Author; authors: Author[] };
type DailyRecord = { added: number; removed: number; mood: string; note: string; checkedInAt?: string };
type Activity = { id: string; label: string; date: string };
type Chapter = { title: string; pos: number; level: number; words: number };
type SelectionPoint = { top: number; left: number };

const EMPTY_DAY: DailyRecord = { added: 0, removed: 0, mood: "", note: "" };
const localRead = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
};
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const moveDate = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
const shortDate = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const safePercent = (value: number, total: number) => Math.max(0, Math.min(100, Math.round((value / Math.max(total, 1)) * 100)));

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
  const [target, setTarget] = useState(() => Number(window.localStorage.getItem(`ourstory-goal:${roomId}`)) || 50000);
  const [dailyTarget, setDailyTarget] = useState(() => Number(window.localStorage.getItem(`ourstory-daily-goal:${roomId}`)) || 1000);
  const [deadline, setDeadline] = useState(() => window.localStorage.getItem(`ourstory-deadline:${roomId}`) || "2027-01-22");
  const [collapsed, setCollapsed] = useState({ front: false, body: false, back: false });
  const [tab, setTab] = useState<"insights" | "comments" | "book">("insights");
  const [showSettings, setShowSettings] = useState(false);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [spellCheck, setSpellCheck] = useState(true);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [moodDraft, setMoodDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [dayRecords, setDayRecords] = useState<Record<string, DailyRecord>>(() => localRead(`ourstory-daily:${roomId}`, {}));
  const [activity, setActivity] = useState<Activity[]>(() => localRead(`ourstory-activity:${roomId}`, []));
  const selectedDayKey = dateKey(selectedDate);
  const selectedRecord = dayRecords[selectedDayKey] ?? EMPTY_DAY;
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [selectionPoint, setSelectionPoint] = useState<SelectionPoint | null>(null);
  const lastWords = useRef<number | null>(null);
  const [template, setTemplate] = useState(book.template ?? "blank");
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [publishing, setPublishing] = useState(false);
  const shared = provider.document.getArray<Note>("comments");

  useEffect(() => {
    const onSynced = () => setSynced(true);
    const onStatus = (e: { status: string }) => setStatus(e.status);
    const onDenied = () => setNotice("Could not access the manuscript. Please refresh the page.");
    provider.on("synced", onSynced);
    provider.on("status", onStatus);
    provider.on("authenticationFailed", onDenied);
    return () => { provider.off("synced", onSynced); provider.off("status", onStatus); provider.off("authenticationFailed", onDenied); };
  }, [provider]);

  useEffect(() => {
    setMoodDraft(dayRecords[selectedDayKey]?.mood ?? "");
    setNoteDraft(dayRecords[selectedDayKey]?.note ?? "");
  }, [selectedDayKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const update = () => setNotes(shared.toArray());
    shared.observe(update);
    update();
    return () => shared.unobserve(update);
  }, [shared]);

  const settings = provider.document.getMap<string>("settings");
  useEffect(() => {
    const update = () => setTemplate(settings.get("template") ?? book.template ?? "blank");
    settings.observe(update);
    update();
    return () => settings.unobserve(update);
  }, [settings, book.template]);

  const editor = useEditor({
    extensions: [
      ...richKit(true),
      Collaboration.configure({ document: provider.document }),
      CollaborationCaret.configure({
        provider,
        user: me,
        render: (user) => {
          const caret = document.createElement("span");
          caret.className = "collaboration-carets__caret";
          const tag = document.createElement("span");
          tag.className = "caret-tag";
          const face = document.createElement(user.avatar ? "img" : "i");
          if (user.avatar) (face as HTMLImageElement).src = user.avatar;
          else face.textContent = String(user.name).slice(0, 1).toUpperCase();
          tag.append(face, String(user.name));
          caret.append(tag);
          return caret;
        },
        selectionRender: () => ({ class: "collaboration-carets__selection" })
      }),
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

  useEffect(() => {
    editor?.view.dom.setAttribute("spellcheck", spellCheck ? "true" : "false");
  }, [editor, spellCheck]);

  const info = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      const chapters: Chapter[] = [];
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

  useEffect(() => {
    const start = TEMPLATES[book.template ?? "blank"];
    if (!editor || !synced || !isOwner || !start || settings.has("template") || !editor.isEmpty) return;
    settings.set("template", book.template ?? "blank");
    editor.commands.setContent({ type: "doc", content: start.content });
  }, [editor, synced, isOwner, settings, book.template]);

  useEffect(() => { window.localStorage.setItem(`ourstory-goal:${roomId}`, String(target)); }, [roomId, target]);
  useEffect(() => { window.localStorage.setItem(`ourstory-daily-goal:${roomId}`, String(dailyTarget)); }, [roomId, dailyTarget]);
  useEffect(() => { window.localStorage.setItem(`ourstory-deadline:${roomId}`, deadline); }, [roomId, deadline]);
  useEffect(() => { window.localStorage.setItem(`ourstory-daily:${roomId}`, JSON.stringify(dayRecords)); }, [roomId, dayRecords]);
  useEffect(() => { window.localStorage.setItem(`ourstory-activity:${roomId}`, JSON.stringify(activity.slice(0, 30))); }, [roomId, activity]);

  useEffect(() => {
    if (!info || !synced) return;
    if (lastWords.current === null) { lastWords.current = info.words; return; }
    const difference = info.words - lastWords.current;
    lastWords.current = info.words;
    if (!difference) return;
    const key = dateKey(new Date());
    setDayRecords((current) => {
      const previous = current[key] ?? EMPTY_DAY;
      return { ...current, [key]: { ...previous, added: previous.added + Math.max(0, difference), removed: previous.removed + Math.max(0, -difference) } };
    });
    setActivity((current) => [{ id: `${Date.now()}-${Math.random()}`, label: `${difference > 0 ? "Added" : "Removed"} ${Math.abs(difference).toLocaleString()} words`, date: new Date().toISOString() }, ...current].slice(0, 30));
  }, [info?.words, synced]);

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      const selection = editor.state.selection;
      if (selection.empty || !canEdit) { setSelectionPoint(null); return; }
      try {
        const start = editor.view.coordsAtPos(selection.from);
        const end = editor.view.coordsAtPos(selection.to);
        const left = Math.max(175, Math.min(window.innerWidth - 210, (start.left + end.right) / 2));
        const top = Math.max(10, Math.min(start.top, end.top) - 82);
        setSelectionPoint({ top, left });
      } catch { setSelectionPoint(null); }
    };
    editor.on("selectionUpdate", update);
    editor.on("transaction", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      editor.off("selectionUpdate", update);
      editor.off("transaction", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [editor, canEdit]);

  if (!editor || !info) return null;

  const chain = () => editor.chain().focus();
  const safeAuthors = authors?.length ? authors : [me];
  const primaryAuthor = safeAuthors[0] ?? me;
  const color = new Map(safeAuthors.map((a) => [a.id, a]));
  const ownerCss = safeAuthors.map((a) => {
    const face = a.avatar ? `content:"";background:url(${a.avatar}) center/cover` : `content:${JSON.stringify(a.name.slice(0, 1).toUpperCase())}`;
    return `.ms-prose > [data-author="${a.id}"]::before{${face}}`;
  }).join("");
  const goalPercent = safePercent(info.words, target);
  const dailyPercent = safePercent(selectedRecord.added, dailyTarget);
  const chartDates = [-2, -1, 0, 1, 2].map((offset) => moveDate(selectedDate, offset));
  const chartValues = chartDates.map((date) => dayRecords[dateKey(date)]?.added ?? 0);
  const chartMax = Math.max(dailyTarget, ...chartValues, 1);

  const addActivity = (label: string) => setActivity((current) => [{ id: `${Date.now()}-${Math.random()}`, label, date: new Date().toISOString() }, ...current].slice(0, 30));
  const applyTemplate = (key: string) => {
    const selected = TEMPLATES[key];
    if (!selected || !editor) return;
    settings.set("template", key);
    editor.commands.setContent({ type: "doc", content: selected.content });
    setTemplate(key);
    setNotice(`${selected.name} template applied`);
  };
  const addChapter = () => {
    if (!editor.isEditable) return;
    const end = editor.state.doc.content.size;
    chain().insertContentAt(end, [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Untitled chapter" }] }, { type: "paragraph" }]).focus("end").run();
    setNotice("New chapter added");
  };
  const goToHeading = (label: string) => {
    const match = info.chapters.find((chapter) => chapter.title.toLowerCase() === label.toLowerCase());
    if (!match) return setNotice(`${label} is not in this manuscript yet.`);
    editor.commands.setTextSelection(match.pos + 1);
    editor.commands.focus();
    (editor.view.nodeDOM(match.pos) as HTMLElement | null)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const publish = async () => {
    if (!editor || !synced) return;
    setPublishing(true);
    try {
      const result = await apiRequest(`/rooms/${roomId}/publish`, { method: "POST", body: JSON.stringify({ content: editor.getJSON() }) });
      if (!result.data) throw new Error(result.message || "Could not publish this manuscript.");
      setNotice("Manuscript published successfully");
      addActivity("Published manuscript");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Publishing failed");
    } finally { setPublishing(false); }
  };
  const addNote = () => {
    const text = draft.trim();
    if (!text) return setNotice("Write a comment first.");
    const selection = editor.state.selection;
    const quote = selection.empty ? "" : editor.state.doc.textBetween(selection.from, selection.to, " ");
    shared.push([{ id: `${Date.now()}-${me.id}`, name: me.name, quote, text }]);
    setDraft("");
    setNotice("Comment added");
  };
  const saveCheckIn = () => {
    const key = selectedDayKey;
    setDayRecords((current) => ({ ...current, [key]: { ...(current[key] ?? EMPTY_DAY), mood: moodDraft || selectedRecord.mood, note: noteDraft, checkedInAt: new Date().toISOString() } }));
    setNotice(`Check-in saved for ${shortDate(selectedDate)}`);
    addActivity(`Daily check-in saved · ${shortDate(selectedDate)}`);
  };
  const startSearch = () => {
    const query = window.prompt("Find text in this manuscript");
    if (!query?.trim()) return;
    const browserWindow = window as Window & { find?: (text: string) => boolean };
    const found = browserWindow.find?.(query.trim());
    if (!found) setNotice(`No visible match found for “${query.trim()}”.`);
  };
  const deleteSelection = () => {
    if (editor.state.selection.empty) return setNotice("Select some text first, then use Delete selection.");
    if (!window.confirm("Delete the selected manuscript text?")) return;
    chain().deleteSelection().run();
    setNotice("Selected text deleted");
  };
  const addInlineComment = () => {
    const quote = editor.state.selection.empty ? "" : editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, " ");
    setTab("comments");
    setDraft(quote ? `Regarding “${quote}”: ` : "");
    setNotice("Add your comment in the panel on the right.");
  };
  const onChapterDrop = (targetPos: number) => {
    if (dragFrom === null || dragFrom === targetPos || !editor.isEditable) { setDragFrom(null); return; }
    const topChapters = info.chapters.filter((chapter) => chapter.level === 1);
    const sourceIndex = topChapters.findIndex((chapter) => chapter.pos === dragFrom);
    if (sourceIndex < 0) { setDragFrom(null); return; }
    const sourceStart = topChapters[sourceIndex].pos;
    const sourceEnd = topChapters[sourceIndex + 1]?.pos ?? editor.state.doc.content.size;
    if (targetPos > sourceStart && targetPos < sourceEnd) { setDragFrom(null); return; }
    const slice = editor.state.doc.slice(sourceStart, sourceEnd);
    const adjustedTarget = targetPos > sourceStart ? targetPos - (sourceEnd - sourceStart) : targetPos;
    const transaction = editor.state.tr.delete(sourceStart, sourceEnd).insert(adjustedTarget, slice.content);
    editor.view.dispatch(transaction);
    setDragFrom(null);
    setNotice("Chapter order updated");
    addActivity("Reordered a chapter");
  };
  const updateSelection = (action: () => unknown) => { action(); setSelectionPoint(null); };

  const renderChapter = (chapter: Chapter, index: number) => (
    <button key={`${chapter.pos}-${chapter.title}`} type="button" draggable={editor.isEditable && chapter.level === 1}
      className={`ms-chapter l${chapter.level}${info.at === index + 1 ? " active" : ""}`}
      onClick={() => { editor.commands.setTextSelection(chapter.pos + 1); editor.commands.focus(); (editor.view.nodeDOM(chapter.pos) as HTMLElement | null)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
      onDragStart={(event) => { setDragFrom(chapter.pos); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(chapter.pos)); }}
      onDragOver={(event) => { if (dragFrom !== null) event.preventDefault(); }}
      onDrop={(event) => { event.preventDefault(); onChapterDrop(chapter.pos); }}
      onDragEnd={() => setDragFrom(null)}>
      <span className="chapter-index">{chapter.level === 1 ? `${info.chapters.filter((x) => x.level === 1 && x.pos <= chapter.pos).length}` : "·"}</span>
      <span className="chapter-name">{chapter.title}</span>
      <span className="chapter-words">{chapter.level === 1 ? chapter.words.toLocaleString() : ""}</span>
      <span className="chapter-grip" aria-hidden="true">⠿</span>
    </button>
  );

  return (
    <main className={`ms-shell tpl-${template}`}>
      <div className={`ms${focus ? " is-focus" : ""}`}>
        <style>{ownerCss}</style>

        <nav className="ms-left-rail" aria-label="Workspace navigation">
          <div className="rail-top">
            <Link className="rail-logo" to="/library" title="OurStory library"><img src="/ourstory-mark.png" alt="OurStory" /></Link>
            <button type="button" title="Manuscript" className="rail-icon selected" onClick={() => setTab("insights")}>▤</button>
            <Link className="rail-icon" to="/library" title="Library">▧</Link>
            <Link className="rail-icon" to="/profile" title="Profile">◉</Link>
            <button type="button" title="Writing tools" className="rail-icon" onClick={() => setShowMoreTools((value) => !value)}>✧</button>
            <button type="button" title="Quick add chapter" className="rail-add" onClick={addChapter} disabled={!editor.isEditable}>＋</button>
          </div>
          <div className="rail-bottom">
            <button type="button" className="rail-icon rail-notify" title="Comments and notifications" onClick={() => setTab("comments")}>♧{notes.length > 0 && <i>{notes.length}</i>}</button>
            <button type="button" className="rail-icon" title="Delete selected text" onClick={deleteSelection}>▤</button>
            <button type="button" className={`rail-icon ${isPinned ? "pinned" : ""}`} title="Pin this manuscript" onClick={() => { setIsPinned((value) => !value); setNotice(isPinned ? "Manuscript unpinned" : "Manuscript pinned"); }}>✦</button>
            <button type="button" className="rail-icon" title="Find in manuscript" onClick={startSearch}>⌕</button>
            <span className="rail-sync" title={synced && status === "connected" ? "Live sync connected" : "Syncing manuscript"}>{synced && status === "connected" ? "●" : "◌"}</span>
          </div>
        </nav>

        <aside className="ms-manuscript-sidebar" aria-label="Manuscript outline">
          <div className="manuscript-heading">
            <h2>Manuscript</h2>
            <button type="button" onClick={addChapter} disabled={!editor.isEditable}>Add <b>＋</b></button>
          </div>
          <div className="manuscript-scroll">
            <section className="ms-outline-section">
              <button className="outline-section-title" type="button" onClick={() => setCollapsed((current) => ({ ...current, front: !current.front }))}>
                <span className="outline-chevron">{collapsed.front ? "›" : "⌄"}</span><b>Front matter</b><small>edit</small>
              </button>
              {!collapsed.front && <div className="outline-items">
                <button type="button" className="outline-static" onClick={() => goToHeading("Copyright")}>Copyright</button>
                <button type="button" className="outline-static" onClick={() => goToHeading("Table of contents")}>Table of contents</button>
              </div>}
            </section>
            <section className="ms-outline-section">
              <button className="outline-section-title" type="button" onClick={() => setCollapsed((current) => ({ ...current, body: !current.body }))}>
                <span className="outline-chevron">{collapsed.body ? "›" : "⌄"}</span><b>Body matter</b><small>edit</small>
              </button>
              {!collapsed.body && <div className="outline-items">
                {info.chapters.filter((chapter) => chapter.level === 1).map((chapter, index) => renderChapter(chapter, index))}
                {!info.chapters.some((chapter) => chapter.level === 1) && <p className="outline-empty">Your chapters will appear here.</p>}
                <button type="button" className="outline-add-chapter" onClick={addChapter} disabled={!editor.isEditable}>＋ Add chapter</button>
              </div>}
            </section>
            <section className="ms-outline-section">
              <button className="outline-section-title" type="button" onClick={() => setCollapsed((current) => ({ ...current, back: !current.back }))}>
                <span className="outline-chevron">{collapsed.back ? "›" : "⌄"}</span><b>Back matter</b><small>edit</small>
              </button>
              {!collapsed.back && <div className="outline-items"><button type="button" className="outline-static" onClick={() => setTab("comments")}>Notes <span>{notes.length || ""}</span></button></div>}
            </section>
          </div>
          <div className="manuscript-footer">
            <div className="manuscript-word-progress"><span>{info.words.toLocaleString()} of {target.toLocaleString()} words</span><span>{goalPercent}%</span></div>
            <div className="manuscript-progress-track"><i style={{ width: `${goalPercent}%` }} /></div>
            <Link className="manuscript-brand" to="/library"><span>ourstory</span><img src="/ourstory-mark.png" alt="" /></Link>
          </div>
        </aside>

        <section className="ms-writing-area" aria-label="Writing canvas">
          <header className="ms-writing-header">
            <div className="writing-book-title"><span className="live-dot" />{title}</div>
            <div className="writing-header-actions">
              <span className={`save-state ${synced && status === "connected" ? "saved" : "saving"}`}>{synced && status === "connected" ? "Saved" : status}</span>
              <Link to={`/rooms/${roomId}`} className="writing-share">Share</Link>
              {isOwner && <button type="button" className="writing-publish" disabled={publishing || !synced} onClick={() => void publish()}>{publishing ? "Publishing…" : "Publish"}</button>}
            </div>
          </header>
          {showMoreTools && <div className="ms-expanded-tools"><div className="expanded-tools-title"><b>Editor tools</b><button type="button" onClick={() => setShowMoreTools(false)} aria-label="Close editor tools">×</button></div><RichBar editor={editor} onTemplate={applyTemplate} notify={setNotice} /></div>}
          <div className="ms-desk">
            <article className="ms-sheet">
              <header className="ms-chapter-heading">
                <span className="ms-chapter-number">{info.at || "1"}</span>
                <div className="chapter-heading-title">{info.heading}</div>
              </header>
              <EditorContent editor={editor} />
            </article>
          </div>
          <footer className="ms-status-footer">
            <span>{info.words.toLocaleString()} words</span><span>{info.characters.toLocaleString()} characters</span><span>{Math.ceil(info.words / PAGE_WORDS)} pages</span><span>{goalPercent}% of goal</span>
            <span className="status-live"><i />{synced && status === "connected" ? "All changes saved" : status}</span>
          </footer>
        </section>

        <aside className="ms-insights-panel" aria-label="Goals and insights">
          <header className="insights-header">
            <div><button type="button" className="insights-back" title="Back to goals" onClick={() => setTab("insights")}>‹</button><h2>{tab === "comments" ? "Comments" : tab === "book" ? "Book details" : "Goals and insights"}</h2></div>
            <button type="button" className={`insights-settings ${showSettings ? "active" : ""}`} onClick={() => setShowSettings((value) => !value)}>Settings</button>
          </header>
          {tab === "insights" && <>
            <div className="day-navigator">
              <button type="button" aria-label="Previous day" onClick={() => setSelectedDate((date) => moveDate(date, -1))}>‹</button>
              <span className="calendar-glyph">▦</span><b>{shortDate(selectedDate)}</b>
              <button type="button" aria-label="Next day" onClick={() => setSelectedDate((date) => moveDate(date, 1))}>›</button>
              <button type="button" className="jump-today" onClick={() => setSelectedDate(new Date())}>Jump to today</button>
            </div>
            <div className="daily-stats-row">
              <div className="daily-avatar"><Avatar name={me.name} src={me.avatar} size={34} /></div>
              <div className="daily-net"><strong>{selectedRecord.added - selectedRecord.removed >= 0 ? "+" : "−"}{Math.abs(selectedRecord.added - selectedRecord.removed).toLocaleString()}</strong><span>Word count</span></div>
              <div className="daily-delta"><strong><i>+{selectedRecord.added.toLocaleString()}</i> <em>−{selectedRecord.removed.toLocaleString()}</em></strong><span>Added/removed</span></div>
            </div>
            <div className="daily-chart" aria-label="Five day writing activity">
              {chartDates.map((date, index) => {
                const value = dayRecords[dateKey(date)]?.added ?? 0;
                const isSelected = dateKey(date) === selectedDayKey;
                return <button type="button" className={`chart-day ${isSelected ? "selected" : ""}`} key={dateKey(date)} onClick={() => setSelectedDate(date)} title={`${shortDate(date)}: ${value} words`}>
                  <span className="chart-bar-track"><i style={{ height: `${Math.max(6, (value / chartMax) * 100)}%` }} /></span><small>{shortDate(date)}</small>
                </button>;
              })}
            </div>
            <section className="checkin-card">
              <header><b><span className="checkin-info">i</span> Check in</b><button type="button" title="Check-in reminder" onClick={() => setNotice("Daily check-in reminder is enabled for this session.")}>♧</button></header>
              <label className="checkin-label">Rate your session:</label>
              <div className="mood-picker" role="group" aria-label="Rate your writing session">
                {[{ value: "sad", emoji: "☹", label: "Difficult" }, { value: "neutral", emoji: "😐", label: "Okay" }, { value: "happy", emoji: "☺", label: "Great" }].map((mood) => <button type="button" key={mood.value} aria-label={mood.label} aria-pressed={(moodDraft || selectedRecord.mood) === mood.value} className={(moodDraft || selectedRecord.mood) === mood.value ? "chosen" : ""} onClick={() => setMoodDraft(mood.value)}>{mood.emoji}</button>)}
              </div>
              <textarea rows={2} value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder="What did you work on today?" />
              <div className="checkin-actions"><span>{selectedRecord.checkedInAt ? "Saved check-in" : ""}</span><button type="button" onClick={saveCheckIn}>Save</button></div>
            </section>
            <div className="goal-cards">
              <GoalCard title="Manuscript goal" current={info.words} target={target} percent={goalPercent} deadline={deadline} onReminder={() => setNotice("Manuscript goal reminder updated.")} onOptions={() => setShowSettings((value) => !value)} />
              <GoalCard title="Daily writing goal" current={selectedRecord.added} target={dailyTarget} percent={dailyPercent} deadline="Daily" onReminder={() => setNotice("Daily writing reminder updated.")} onOptions={() => setShowSettings((value) => !value)} />
            </div>
          </>}

          {tab === "comments" && <div className="insights-comments">
            {canEdit && <div className="comment-composer"><textarea rows={3} value={draft} placeholder="Select text, then write a comment" onChange={(event) => setDraft(event.target.value)} /><button type="button" onClick={addNote}>Add comment</button></div>}
            {notes.length === 0 && <p className="empty-comments">No comments yet. Select a passage and use the comment tool to start a conversation.</p>}
            {notes.map((note, index) => <article className="insight-comment" key={note.id}><header><span className="comment-avatar">{note.name.slice(0, 1).toUpperCase()}</span><b>{note.name}</b><small>Comment</small></header>{note.quote && <blockquote>{note.quote}</blockquote>}<p>{note.text}</p>{canEdit && <button type="button" className="resolve-comment" onClick={() => shared.delete(index)}>Resolve</button>}</article>)}
          </div>}

          {tab === "book" && <div className="insights-book"><Cover title={title} author={primaryAuthor.name} url={book.coverImageUrl} /><dl><dt>Author</dt><dd>{primaryAuthor.name}</dd><dt>Genre</dt><dd>{book.genre}</dd><dt>Words</dt><dd>{info.words.toLocaleString()}</dd><dt>Status</dt><dd>{book.status === "published" ? "Published" : "In progress"}</dd></dl><h3>Writers</h3>{[...color.values()].map((author) => <p className="insights-writer" key={author.id}><Avatar name={author.name} src={author.avatar} size={25} />{author.name}<span>{(info.counts[author.id] ?? 0).toLocaleString()}</span></p>)}</div>}

          {showSettings && <div className="insights-settings-panel">
            <header><b>Writing goals & settings</b><button type="button" onClick={() => setShowSettings(false)}>×</button></header>
            <label>Manuscript word goal<input type="number" min={100} step={500} value={target} onChange={(event) => setTarget(Math.max(100, Number(event.target.value) || 100))} /></label>
            <label>Daily word goal<input type="number" min={50} step={50} value={dailyTarget} onChange={(event) => setDailyTarget(Math.max(50, Number(event.target.value) || 50))} /></label>
            <label>Target deadline<input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label>
            <button type="button" className="settings-done" onClick={() => setShowSettings(false)}>Done</button>
            <div className="settings-book-link"><button type="button" onClick={() => { setTab("book"); setShowSettings(false); }}>Open book details</button></div>
          </div>}
        </aside>

        <nav className="ms-right-rail" aria-label="Editor tools and collaboration">
          <div className="right-rail-top">
            <button type="button" title="Formatting tools" onClick={() => setShowMoreTools((value) => !value)} className={showMoreTools ? "active" : ""}>¶</button>
            <button type="button" title="Comments" onClick={() => setTab("comments")}>▤{notes.length > 0 && <i>{notes.length}</i>}</button>
            <button type="button" title="Find in manuscript" onClick={startSearch}>⌕</button>
            <button type="button" title={`Spellcheck ${spellCheck ? "on" : "off"}`} className={spellCheck ? "active" : ""} onClick={() => setSpellCheck((value) => !value)}>Aa</button>
            <button type="button" title="Version history" onClick={() => setShowHistory(true)}>◷</button>
            <button type="button" title="Insert scene break" onClick={() => chain().setHorizontalRule().run()}>⌁</button>
            <button type="button" title="Delete selected text" onClick={deleteSelection}>▤</button>
            <button type="button" title="Print manuscript" onClick={() => window.print()}>▣</button>
          </div>
          <div className="right-rail-bottom">
            {safeAuthors.slice(0, 2).map((author) => <button type="button" key={author.id} title={author.name} className="rail-avatar" onClick={() => setTab("book")}><Avatar name={author.name} src={author.avatar} size={25} /></button>)}
            <button type="button" title="Collaboration details" onClick={() => setTab("book")}>♟</button>
            <button type="button" title="Settings" onClick={() => setShowSettings((value) => !value)}>⚙</button>
          </div>
        </nav>
      </div>

      {selectionPoint && canEdit && <div className="selection-toolbar" style={{ top: selectionPoint.top, left: selectionPoint.left }} role="toolbar" aria-label="Text selection formatting">
        <div className="selection-toolbar-row">
          <button type="button" title="Paragraph / scene break" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().setParagraph().run())}>¶</button>
          <button type="button" title="Heading 1" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().setHeading({ level: 1 }).run())}>H1</button>
          <button type="button" title="Align left" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().setTextAlign("left").run())}>≡</button>
          <button type="button" title="Align center" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().setTextAlign("center").run())}>☷</button>
          <button type="button" title="Justify" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().setTextAlign("justify").run())}>▤</button>
          <button type="button" title="Blockquote" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().toggleBlockquote().run())}>❝</button>
          <button type="button" title="Code block" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().toggleCodeBlock().run())}>‹›</button>
        </div>
        <div className="selection-toolbar-row">
          <button type="button" title="Bold" onMouseDown={(event) => event.preventDefault()} onClick={() => chain().toggleBold().run()}><b>B</b></button>
          <button type="button" title="Italic" onMouseDown={(event) => event.preventDefault()} onClick={() => chain().toggleItalic().run()}><i>I</i></button>
          <button type="button" title="Underline" onMouseDown={(event) => event.preventDefault()} onClick={() => chain().toggleUnderline().run()}><u>U</u></button>
          <button type="button" title="Strikethrough" onMouseDown={(event) => event.preventDefault()} onClick={() => chain().toggleStrike().run()}><s>S</s></button>
          <button type="button" title="Clear formatting" onMouseDown={(event) => event.preventDefault()} onClick={() => updateSelection(() => chain().unsetAllMarks().run())}>Tₓ</button>
          <button type="button" title="Add or edit link" onMouseDown={(event) => event.preventDefault()} onClick={() => { const url = window.prompt("Link address (https://…)"); if (url === null) return; if (!url) chain().unsetLink().run(); else if (/^https?:\/\//i.test(url)) chain().setLink({ href: url }).run(); else setNotice("A link must start with http:// or https://"); }}>↗</button>
          <button type="button" title="Add inline comment" onMouseDown={(event) => event.preventDefault()} onClick={addInlineComment}>☷</button>
        </div>
      </div>}

      {showHistory && <div className="history-backdrop" role="presentation" onMouseDown={() => setShowHistory(false)}><section className="history-dialog" role="dialog" aria-modal="true" aria-label="Version history" onMouseDown={(event) => event.stopPropagation()}>
        <header><div><span>◷</span><h2>Recent activity</h2></div><button type="button" onClick={() => setShowHistory(false)}>×</button></header>
        <p className="history-caption">This device’s recent writing activity for this manuscript.</p>
        {activity.length === 0 ? <p className="empty-comments">No recent activity recorded yet.</p> : <div className="history-list">{activity.map((item) => <article key={item.id}><i /><div><b>{item.label}</b><small>{new Date(item.date).toLocaleString()}</small></div></article>)}</div>}
        <div className="history-status"><span className="live-dot" />{synced && status === "connected" ? "Live collaboration is connected" : `Connection: ${status}`}</div>
      </section></div>}

      {notice && <div className="ms-toast" role="status">{notice}</div>}
    </main>
  );
}

function GoalCard({ title, current, target, percent, deadline, onReminder, onOptions }: { title: string; current: number; target: number; percent: number; deadline: string; onReminder: () => void; onOptions: () => void }) {
  const [reminder, setReminder] = useState(true);
  return <section className="goal-card">
    <header><b>{title}</b><div><button type="button" title={reminder ? "Disable reminder" : "Enable reminder"} className={reminder ? "reminder-on" : ""} onClick={() => { setReminder((value) => !value); onReminder(); }}>♧</button><button type="button" title="Goal options" onClick={onOptions}>•••</button></div></header>
    <div className="goal-main">
      <div className="goal-ring" style={{ "--goal-progress": `${percent}%` } as CSSProperties}><span>{percent}%</span></div>
      <div className="goal-count"><strong>{current.toLocaleString()}</strong><small>Words</small></div>
      <div className="goal-target"><strong>{target.toLocaleString()}</strong><small>{deadline === "Daily" ? "Daily target" : `Due ${new Date(`${deadline}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}</small></div>
    </div>
  </section>;
}
