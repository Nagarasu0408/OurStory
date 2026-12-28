import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import { richKit } from "../lib/rich";
import { apiRequest } from "../lib/api";
import Cover from "../components/Cover";
import { useAuth } from "../auth/AuthContext";
import "./library.css";

type Block = { type: string; attrs?: { level?: number }; text?: string; content?: Block[] };
type Item = {
  _id: string; words: number; version: number; reads: number; rating: number; content?: { content: Block[]; attrs?: { template?: string } };
  book: { _id: string; title: string; description: string; genre: string; coverImageUrl?: string; owner: { name: string } };
};
type Stats = {
  reads: number; rating: number; ratings: number; myRating: number;
  readingNow: { name: string; page: number }[];
  comments: { id: string; name: string; mine: boolean; page: number; text: string; isPrivate: boolean }[];
};

// Re-fetches every few seconds so a new publish reaches open readers.
function useLive<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stop = false;
    const load = () => apiRequest<T>(path)
      .then((r) => { if (!stop) { setData(r.data ?? null); setError(""); } })
      .catch((e: Error) => !stop && setError(e.message));
    void load();
    const timer = setInterval(load, 5000);
    return () => { stop = true; clearInterval(timer); };
  }, [path]);
  return { data, error };
}

function Shell({ children, extra, wide }: { children: React.ReactNode; extra?: React.ReactNode; wide?: boolean }) {
  const { user } = useAuth();
  return (
    <main className={`lib${wide ? " is-wide" : ""}`}>
      <nav>
        <Link className="brand" to="/library"><img className="brand-logo" src="/ourstory-mark.png" alt="" /><span>ourstory</span></Link>
        <Link className="on" to="/library">⌂ Home</Link>
        <Link to="/profile"><i className="lib-face">{user?.name.slice(0, 1).toUpperCase()}</i> Profile</Link>
        <Link to="/books/new">＋ New book</Link>
        <Link to="/rooms/new">◎ New room</Link>
        {extra}
      </nav>
      {children}
    </main>
  );
}

function Details({ item }: { item: Item }) {
  return (
    <dl>
      <dt>Title</dt><dd>{item.book.title}</dd>
      <dt>Author</dt><dd>{item.book.owner.name}</dd>
      <dt>Genre</dt><dd>{item.book.genre}</dd>
      <dt>Words</dt><dd>{item.words.toLocaleString()}</dd>
    </dl>
  );
}

export default function LibraryPage() {
  const { data, error } = useLive<Item[]>("/library");
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("All");
  const [picked, setPicked] = useState("");
  const books = data?.filter((i) => (genre === "All" || i.book.genre === genre) && `${i.book.title} ${i.book.owner.name}`.toLowerCase().includes(query.toLowerCase()));
  const selected = books?.find((i) => i._id === picked) ?? books?.[0];
  return (
    <Shell>
      <section className="lib-main">
        {selected && (
          <div className="hero" key={selected._id}>
            <Link className="book3d" to={`/library/${selected.book._id}`} aria-label={`Read ${selected.book.title}`}>
              <div className="book3d-page">{selected.book.description || "Open to start reading."}</div>
              <div className="book3d-front"><Cover title={selected.book.title} author={selected.book.owner.name} url={selected.book.coverImageUrl} /></div>
            </Link>
            <div className="hero-text">
              <h2>{selected.book.title}</h2>
              <p>{selected.book.description}</p>
              <Details item={selected} />
              <Link className="lib-gold" to={`/library/${selected.book._id}`}>Read book</Link>
            </div>
          </div>
        )}
        <header><h1>Library</h1><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title or author" /></header>
        <div className="lib-chips">
          {["All", ...new Set(data?.map((i) => i.book.genre))].map((g) => <button key={g} className={g === genre ? "on" : ""} onClick={() => setGenre(g)}>{g}</button>)}
        </div>
        {error && <p role="alert">{error}</p>}
        {books?.length === 0 && <p>{data?.length ? "No books match your search." : "No books have been published yet."}</p>}
        <div className="lib-shelf">
          {books?.map((i) => (
            <button key={i._id} className={`lib-card${i === selected ? " on" : ""}`} onClick={() => setPicked(i._id)}>
              <Cover title={i.book.title} author={i.book.owner.name} url={i.book.coverImageUrl} />
              <strong>{i.book.title}</strong>
              <span>{i.rating ? `★ ${i.rating.toFixed(1)}` : "Not rated"}, {i.reads} {i.reads === 1 ? "reader" : "readers"}</span>
            </button>
          ))}
        </div>
      </section>
    </Shell>
  );
}

const words = (n: Block): string => n.text ?? (n.content ?? []).map(words).join(" ");

// Around 250 words per page; a chapter title always starts a new page.
function paginate(blocks: Block[]) {
  const pages: Block[][] = [[]];
  let count = 0;
  for (const block of blocks) {
    const size = words(block).split(/\s+/).filter(Boolean).length;
    const chapter = block.type === "heading" && block.attrs?.level === 1;
    if (pages[pages.length - 1].length && (chapter || count + size > 250)) { pages.push([]); count = 0; }
    pages[pages.length - 1].push(block);
    count += size;
  }
  return pages;
}

type ReaderTheme = "midnight" | "paper" | "sepia";
type ReaderTypeface = "literary" | "modern";
type ReaderPreferences = { theme: ReaderTheme; typeface: ReaderTypeface; size: number; lineSpacing: string };

function readReaderPreferences(key: string): ReaderPreferences {
  const defaults: ReaderPreferences = { theme: "midnight", typeface: "literary", size: 21, lineSpacing: "1.75" };
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) || "{}");
    return {
      theme: ["midnight", "paper", "sepia"].includes(saved.theme) ? saved.theme : defaults.theme,
      typeface: saved.typeface === "modern" ? "modern" : defaults.typeface,
      size: Number.isInteger(saved.size) ? Math.min(27, Math.max(15, saved.size)) : defaults.size,
      lineSpacing: ["1.55", "1.75", "1.95"].includes(saved.lineSpacing) ? saved.lineSpacing : defaults.lineSpacing
    };
  } catch { return defaults; }
}

function readSavedNumber(key: string, fallback: number) {
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  } catch { return fallback; }
}

function readSavedList(key: string): number[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((n): n is number => Number.isInteger(n) && n > 0) : [];
  } catch { return []; }
}

export function ReaderRoute() {
  const { bookId } = useParams();
  return <ReaderPage key={bookId ?? "reader"} />;
}

export function ReaderPage() {
  const { bookId } = useParams();
  const { data, error } = useLive<Item>(`/library/${bookId}`);
  const pageKey = `ourstory:reader-page:${bookId}`;
  const bookmarkKey = `ourstory:reader-bookmarks:${bookId}`;
  const preferenceKey = `ourstory:reader-preferences:${bookId}`;
  const savedPreferences = readReaderPreferences(preferenceKey);
  const [page, setPage] = useState(() => readSavedNumber(pageKey, 1));
  const [stats, setStats] = useState<Stats | null>(null);
  const [text, setText] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [problem, setProblem] = useState("");
  const pages = paginate(data?.content?.content ?? []);
  const current = Math.min(page, pages.length);

  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [size, setSize] = useState(savedPreferences.size);
  const [theme, setTheme] = useState<ReaderTheme>(savedPreferences.theme);
  const [typeface, setTypeface] = useState<ReaderTypeface>(savedPreferences.typeface);
  const [lineSpacing, setLineSpacing] = useState(savedPreferences.lineSpacing);
  const [bookmarks, setBookmarks] = useState<number[]>(() => readSavedList(bookmarkKey));
  const [speaking, setSpeaking] = useState(false);
  const [popup, setPopup] = useState<Stats["comments"][number] | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    setPage(readSavedNumber(pageKey, 1));
    setBookmarks(readSavedList(bookmarkKey));
  }, [bookId, pageKey, bookmarkKey]);
  useEffect(() => {
    if (!data) return;
    try { window.localStorage.setItem(pageKey, String(current)); } catch { /* storage may be disabled */ }
  }, [data, pageKey, current]);
  useEffect(() => {
    try { window.localStorage.setItem(bookmarkKey, JSON.stringify(bookmarks)); } catch { /* storage may be disabled */ }
  }, [bookmarkKey, bookmarks]);
  useEffect(() => {
    try { window.localStorage.setItem(preferenceKey, JSON.stringify({ theme, typeface, size, lineSpacing })); } catch { /* storage may be disabled */ }
  }, [preferenceKey, theme, typeface, size, lineSpacing]);

  // Float a newly arrived comment from another reader for a few seconds.
  useEffect(() => {
    if (!stats) return;
    const fresh = seen.current && stats.comments.find((c) => !c.mine && !seen.current!.has(c.id));
    seen.current = new Set(stats.comments.map((c) => c.id));
    if (fresh) setPopup(fresh);
  }, [stats]);
  useEffect(() => {
    if (!popup) return;
    const timer = setTimeout(() => setPopup(null), 6000);
    return () => clearTimeout(timer);
  }, [popup]);

  const editor = useEditor({
    extensions: richKit(false),
    editable: false,
    editorProps: { attributes: { class: "lib-prose" } }
  });
  useEffect(() => {
    if (editor && data?.content) editor.commands.setContent({ type: "doc", content: pages[current - 1] ?? [] });
  }, [editor, data?.version, data?.book._id, current]);

  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const turning = useRef(false);

  // The old page is copied so it can lift away (next) or stay underneath (previous).
  const turn = (step: number) => {
    const el = sheet.current;
    const target = current + step;
    const from = el?.style.transform || "rotateY(0deg)";
    if (el) el.style.transform = "";
    if (!el || turning.current || target < 1 || target > pages.length) return;
    const copy = el.cloneNode(true) as HTMLDivElement;
    copy.classList.add("lib-copy", step > 0 ? "over" : "under");
    el.parentElement!.appendChild(copy);
    copy.scrollTop = el.scrollTop;
    turning.current = true;
    setPage(target);
    el.scrollTop = 0;
    const time = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
    const away = { transform: "rotateY(-105deg)", filter: "brightness(.7)" };
    const flat = { transform: step > 0 ? from : "rotateY(0deg)", filter: "brightness(1)" };
    const motion = (step > 0 ? copy : el).animate(step > 0 ? [flat, away] : [away, flat], { duration: time, easing: "ease-in-out" });
    motion.onfinish = motion.oncancel = () => { copy.remove(); turning.current = false; };
  };

  const release = (x: number) => {
    if (!drag.current) return;
    const moved = x - drag.current.x;
    drag.current = null;
    if (Math.abs(moved) > 70) turn(moved < 0 ? 1 : -1);
    else if (sheet.current) sheet.current.style.transform = "";
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
      if (event.key === "ArrowRight") { event.preventDefault(); turn(1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); turn(-1); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [current]);
  useEffect(() => () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const send = useCallback(async (path: string, method: string, body?: object) => {
    const result = await apiRequest<Stats>(`/library/${bookId}${path}`, { method, body: body && JSON.stringify(body) });
    setProblem("");
    return result.data;
  }, [bookId]);
  const ping = useCallback(
    () => send("/ping", "POST", { page: current }).then((d) => setStats(d ?? null)).catch((e: Error) => setProblem(e.message)),
    [send, current]
  );
  useEffect(() => {
    if (!data) return;
    void ping();
    const timer = setInterval(ping, 4000);
    return () => clearInterval(timer);
  }, [ping, data]);

  const act = (path: string, method: string, body?: object) =>
    send(path, method, body).then(ping).catch((e: Error) => setProblem(e.message));
  const here = stats?.comments.filter((c) => c.page === current) ?? [];
  const marked = [...new Set(stats?.comments.map((c) => c.page))].filter((p) => p <= pages.length).sort((a, b) => a - b);
  const others = stats?.readingNow.filter((r) => r.page === current).length ?? 0;
  const chapters = pages.flatMap((blocks, i) =>
    blocks.filter((b) => b.type === "heading" && b.attrs?.level === 1).map((b) => ({ title: words(b), page: i + 1 })));
  const progress = data ? Math.round((current / Math.max(pages.length, 1)) * 100) : 0;
  const chapter = [...chapters].reverse().find((c) => c.page <= current);
  const isBookmarked = bookmarks.includes(current);
  const currentPageText = (pages[current - 1] ?? []).map(words).join(" ").trim();

  function toggleBookmark() {
    setBookmarks((saved) => saved.includes(current) ? saved.filter((n) => n !== current) : [...saved, current].sort((a, b) => a - b));
  }

  function toggleListen() {
    if (!("speechSynthesis" in window)) {
      setProblem("Read aloud is not available in this browser.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (!currentPageText) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentPageText);
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  return (
    <Shell wide={wide} extra={
      <>
        <h3>{data?.book.title}</h3>
        <small>{progress}% read</small>
        <progress value={progress} max={100} />
        <h3>Chapters</h3>
        {chapters.map((c, i) => <button key={i} className={c.page === current ? "on" : ""} onClick={() => setPage(c.page)}>{i + 1}. {c.title}</button>)}
        <h3>Saved pages</h3>
        {bookmarks.length ? bookmarks.map((p) => <button key={p} className={p === current ? "on" : ""} onClick={() => setPage(p)}>Page {p}</button>) : <small>No bookmarks yet.</small>}
      </>
    }>
      <article className={`lib-read tpl-${data?.content?.attrs?.template ?? "blank"} theme-${theme} type-${typeface}`}>
        {(error || problem) && <p role="alert" className="reader-alert">{error || problem}</p>}
        {!data && !error && <p className="reader-loading">Opening your book…</p>}
        <div className="reader-studio-head">
          <div>
            <span className="reader-studio-kicker">OURSTORY · READING STUDIO</span>
            <p>Make this reading session yours.</p>
          </div>
          <div className="reader-studio-tools">
            <label>Theme
              <select aria-label="Reading theme" value={theme} onChange={(e) => setTheme(e.target.value as ReaderTheme)}>
                <option value="midnight">Midnight</option>
                <option value="paper">Paper</option>
                <option value="sepia">Sepia</option>
              </select>
            </label>
            <label>Typeface
              <select aria-label="Reading typeface" value={typeface} onChange={(e) => setTypeface(e.target.value as ReaderTypeface)}>
                <option value="literary">Literary</option>
                <option value="modern">Modern</option>
              </select>
            </label>
            <label>Spacing
              <select aria-label="Line spacing" value={lineSpacing} onChange={(e) => setLineSpacing(e.target.value)}>
                <option value="1.55">Compact</option>
                <option value="1.75">Relaxed</option>
                <option value="1.95">Open</option>
              </select>
            </label>
            <button onClick={toggleBookmark} className={isBookmarked ? "reader-tool-on" : ""}>{isBookmarked ? "★ Saved" : "☆ Bookmark"}</button>
            <button onClick={toggleListen}>{speaking ? "■ Stop audio" : "▷ Listen"}</button>
            <button onClick={() => setWide(!wide)}>{wide ? "Exit focus" : "Focus mode"}</button>
          </div>
        </div>
        <header className="reader-page-heading">
          <div><small>{data?.book.title}</small><h1>{chapter?.title ?? data?.book.title}</h1></div>
          <div className="reader-page-tools">
            <button aria-label="Smaller text" onClick={() => setSize(Math.max(15, size - 2))}>A−</button>
            <span>{size}px</span>
            <button aria-label="Larger text" onClick={() => setSize(Math.min(27, size + 2))}>A+</button>
          </div>
        </header>
        <div className="reader-progress-row">
          <progress value={progress} max={100} />
          <span>{progress}% · Page {current} of {pages.length}</span>
        </div>
        <div className="lib-book">
          <div
            ref={sheet}
            className="lib-sheet"
            style={{ fontSize: size, "--reader-line-height": lineSpacing } as React.CSSProperties}
            onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const dx = e.clientX - drag.current.x;
              if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - drag.current.y)) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              if (dx < 0 && current < pages.length) e.currentTarget.style.transform = `rotateY(${Math.max(dx / 8, -35)}deg)`;
            }}
            onPointerUp={(e) => release(e.clientX)}
            onPointerCancel={() => { drag.current = null; if (sheet.current) sheet.current.style.transform = ""; }}
          >
            <small>{data?.book.title}</small>
            <EditorContent editor={editor} />
          </div>
        </div>
        <div className="lib-turn">
          <button disabled={current <= 1} onClick={() => turn(-1)}>← Previous</button>
          <span>Use ← and → keys to turn pages</span>
          <button disabled={current >= pages.length} onClick={() => turn(1)}>Next →</button>
        </div>
        {marked.length > 0 && (
          <div className="lib-marks">Pages with comments:
            {marked.map((p) => <button key={p} className={p === current ? "on" : ""} onClick={() => setPage(p)}>{p}</button>)}
          </div>
        )}
      </article>

      <aside className="lib-side reader-side-panel">
        <span className="reader-panel-kicker">YOUR SESSION</span>
        <h3>Reading now</h3>
        {data && <Cover title={data.book.title} author={data.book.owner.name} url={data.book.coverImageUrl} />}
        <div className="reader-presence-stats">
          <div><b>{stats?.reads ?? 0}</b><span>Readers</span></div>
          <div><b>{stats?.readingNow.length ?? 0}</b><span>Online</span></div>
          <div><b>{others}</b><span>On this page</span></div>
        </div>
        <div className="reader-rating-block">
          <h3>Rate this story</h3>
          <div className="lib-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} aria-label={`Rate ${n} out of 5`} className={n <= (stats?.myRating ?? 0) ? "on" : ""} onClick={() => act("/rate", "POST", { stars: n })}>★</button>
            ))}
          </div>
          <p>{stats?.ratings ? `${stats.rating.toFixed(1)} average · ${stats.ratings} ${stats.ratings === 1 ? "rating" : "ratings"}` : "Be the first to rate this story."}</p>
        </div>
        <h3>Book details</h3>
        {data && <Details item={data} />}
        <div className="reader-notes-cta">
          <b>Notes & discussion</b>
          <p>Leave a public comment or keep a private note on this page.</p>
          <button className="lib-gold" onClick={() => setOpen(true)}>Open notes ({here.length})</button>
        </div>
      </aside>

      {popup && !open && (
        <button className="lib-pop" onClick={() => { setPage(popup.page); setOpen(true); setPopup(null); }}>
          <b>{popup.name}</b> on page {popup.page}<span>{popup.text}</span>
        </button>
      )}
      {open && (
        <section className="lib-float" aria-label="Comments and private notes">
          <header><h3>Notes on page {current}</h3><button onClick={() => setOpen(false)}>Close</button></header>
          <div className="lib-list">
            {here.length === 0 && <p>No notes on this page yet. Add the first one.</p>}
            {here.map((c) => (
              <div key={c.id} className="lib-note">
                <b>{c.mine ? "You" : c.name}</b>{c.isPrivate && <em> private note</em>}
                <p>{c.text}</p>
                {c.mine && <button onClick={() => act(`/comments/${c.id}`, "DELETE")}>Delete</button>}
              </div>
            ))}
          </div>
          <textarea rows={2} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Write a thought about this page…" />
          <label><input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} /> Private note (only you can see it)</label>
          <button className="lib-gold" disabled={!text.trim()} onClick={() => act("/comments", "POST", { page: current, text, isPrivate }).then(() => setText(""))}>Save note</button>
        </section>
      )}
      {!open && <button className="lib-fab" onClick={() => setOpen(true)}>Notes ({here.length})</button>}
    </Shell>
  );
}
