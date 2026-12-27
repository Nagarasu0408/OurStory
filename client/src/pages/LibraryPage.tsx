import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { apiRequest } from "../lib/api";
import Cover from "../components/Cover";
import { useAuth } from "../auth/AuthContext";
import "./library.css";

type Block = { type: string; attrs?: { level?: number }; text?: string; content?: Block[] };
type Item = {
  _id: string; words: number; version: number; reads: number; rating: number; content?: { content: Block[] };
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
        <Link className="brand" to="/library"><span className="brand-mark">C</span><span>cowrite</span></Link>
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

export function ReaderPage() {
  const { bookId } = useParams();
  const { data, error } = useLive<Item>(`/library/${bookId}`);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState<Stats | null>(null);
  const [text, setText] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [problem, setProblem] = useState("");
  const pages = paginate(data?.content?.content ?? []);
  const current = Math.min(page, pages.length);

  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [size, setSize] = useState(21);
  const [popup, setPopup] = useState<Stats["comments"][number] | null>(null);
  const seen = useRef<Set<string> | null>(null);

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
    extensions: [StarterKit, TextAlign.configure({ types: ["heading", "paragraph"] })],
    editable: false,
    editorProps: { attributes: { class: "lib-prose" } }
  });
  useEffect(() => {
    if (editor && data?.content) editor.commands.setContent({ type: "doc", content: pages[current - 1] });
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
    void ping();
    const timer = setInterval(ping, 4000);
    return () => clearInterval(timer);
  }, [ping]);

  const act = (path: string, method: string, body?: object) =>
    send(path, method, body).then(ping).catch((e: Error) => setProblem(e.message));
  const here = stats?.comments.filter((c) => c.page === current) ?? [];
  const marked = [...new Set(stats?.comments.map((c) => c.page))].filter((p) => p <= pages.length).sort((a, b) => a - b);
  const others = stats?.readingNow.filter((r) => r.page === current).length ?? 0;

  const chapters = pages.flatMap((blocks, i) =>
    blocks.filter((b) => b.type === "heading" && b.attrs?.level === 1).map((b) => ({ title: words(b), page: i + 1 })));
  const progress = Math.round((current / pages.length) * 100);
  const chapter = [...chapters].reverse().find((c) => c.page <= current);

  return (
    <Shell wide={wide} extra={
      <>
        <h3>{data?.book.title}</h3>
        <small>{progress}% read</small>
        <progress value={progress} max={100} />
        <h3>Chapters</h3>
        {chapters.map((c, i) => <button key={i} className={c === chapter ? "on" : ""} onClick={() => setPage(c.page)}>{i + 1}. {c.title}</button>)}
      </>
    }>
      <article className="lib-read">
        {(error || problem) && <p role="alert">{error || problem}</p>}
        <header>
          <div><small>{data?.book.title}</small><h1>{chapter?.title ?? data?.book.title}</h1></div>
          <button onClick={() => setWide(!wide)}>{wide ? "Show panels" : "Full screen"}</button>
          <button aria-label="Smaller text" onClick={() => setSize(Math.max(15, size - 2))}>A−</button>
          <button aria-label="Larger text" onClick={() => setSize(Math.min(27, size + 2))}>A+</button>
        </header>
        <div className="lib-book">
          <div
            ref={sheet}
            className="lib-sheet"
            style={{ fontSize: size }}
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
          <button disabled={current <= 1} onClick={() => turn(-1)}>Previous</button>
          <span>Page {current} of {pages.length}</span>
          <button disabled={current >= pages.length} onClick={() => turn(1)}>Next</button>
        </div>
        {marked.length > 0 && (
          <div className="lib-marks">Pages with comments:
            {marked.map((p) => <button key={p} className={p === current ? "on" : ""} onClick={() => setPage(p)}>{p}</button>)}
          </div>
        )}
      </article>

      <aside className="lib-side">
        <h3>Book preview</h3>
        {data && <Cover title={data.book.title} author={data.book.owner.name} url={data.book.coverImageUrl} />}
        <p><b>{stats?.reads ?? 0}</b> readers, <b>{stats?.readingNow.length ?? 0}</b> reading now, <b>{others}</b> on this page</p>
        <div className="lib-stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} aria-label={`Rate ${n} out of 5`} className={n <= (stats?.myRating ?? 0) ? "on" : ""} onClick={() => act("/rate", "POST", { stars: n })}>★</button>
          ))}
        </div>
        <p>{stats?.ratings ? `${stats.rating.toFixed(1)} average from ${stats.ratings} ${stats.ratings === 1 ? "rating" : "ratings"}` : "No ratings yet."}</p>
        <h3>Book details</h3>
        {data && <Details item={data} />}
      </aside>

      {popup && !open && (
        <button className="lib-pop" onClick={() => { setPage(popup.page); setOpen(true); setPopup(null); }}>
          <b>{popup.name}</b> on page {popup.page}<span>{popup.text}</span>
        </button>
      )}
      {open && (
        <section className="lib-float" aria-label="Comments">
          <header><h3>Comments on page {current}</h3><button onClick={() => setOpen(false)}>Close</button></header>
          <div className="lib-list">
            {here.length === 0 && <p>No comments on this page yet. Be the first.</p>}
            {here.map((c) => (
              <div key={c.id} className="lib-note">
                <b>{c.mine ? "You" : c.name}</b>{c.isPrivate && <em> private note</em>}
                <p>{c.text}</p>
                {c.mine && <button onClick={() => act(`/comments/${c.id}`, "DELETE")}>Delete</button>}
              </div>
            ))}
          </div>
          <textarea rows={2} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Write a comment about this page" />
          <label><input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} /> Private note (only you can see it)</label>
          <button className="lib-gold" disabled={!text.trim()} onClick={() => act("/comments", "POST", { page: current, text, isPrivate }).then(() => setText(""))}>Post</button>
        </section>
      )}
      {!open && <button className="lib-fab" onClick={() => setOpen(true)}>Comments ({here.length})</button>}
    </Shell>
  );
}
