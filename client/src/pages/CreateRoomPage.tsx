import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../lib/api";
import type { Book } from "../types/book";
import type { StoryRoom } from "../types/room";

export default function CreateRoomPage() {
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[]>([]);
  const [name, setName] = useState("");
  const [bookId, setBookId] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      try {
        const result = await apiRequest<Book[]>("/books", { signal: controller.signal });
        const drafts = (result.data ?? []).filter((book) => book.status === "draft");
        setBooks(drafts);
        if (drafts.length > 0) setBookId(drafts[0]._id);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setError(err instanceof Error ? err.message : "Unable to load your books.");
        }
      } finally {
        if (!controller.signal.aborted) setLoadingBooks(false);
      }
    }

    void loadBooks();
    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const result = await apiRequest<StoryRoom>("/rooms", {
        method: "POST",
        body: JSON.stringify({ name, bookId, isPublic })
      });
      if (!result.data?._id) throw new Error("The room was created, but its details were not returned.");
      navigate(`/rooms/${result.data._id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create story room.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="brand" to="/library"><img className="brand-logo" src="/ourstory-mark.png" alt="" /><span>ourstory</span></Link>
        <Link className="button button-quiet" to="/profile">← Back to profile</Link>
      </header>

      <section className="form-page">
        <div className="auth-kicker">COLLABORATION WORKSPACE</div>
        <h1>Create a story <em>universe.</em></h1>
        <p className="page-description">Give your story a home. Invite the world in, or keep the circle close.</p>

        <form className="book-form-panel" onSubmit={handleSubmit}>
          <label htmlFor="room-name">Room name <span className="required">*</span></label>
          <input
            id="room-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={100}
            placeholder="E.g. The Midnight Story Team"
            required
          />

          <label htmlFor="room-book">Choose a draft book <span className="required">*</span></label>
          {loadingBooks ? (
            <div className="room-inline-loading"><span className="loader" />Loading your draft books...</div>
          ) : books.length > 0 ? (
            <select id="room-book" value={bookId} onChange={(event) => setBookId(event.target.value)} required>
              {books.map((book) => (
                <option key={book._id} value={book._id}>{book.title} · {book.genre}</option>
              ))}
            </select>
          ) : (
            <div className="room-no-books">
              <p>You need a draft book before creating a story room.</p>
              <Link className="text-link" to="/books/new">＋ Create a book first</Link>
            </div>
          )}

          <label className="public-room-toggle">
            <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
            <span><strong>Open story · Public room</strong><small>Every signed-in OurStory writer can discover this room and write together in the manuscript.</small></span>
          </label>

          <div className="room-note">
            <strong>How room access works</strong>
            <span>You're the room host. Public rooms are discoverable by all signed-in writers; private rooms stay invite-only. Everyone joining a public room can contribute to the shared manuscript.</span>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <Link className="button button-quiet" to="/profile">Cancel</Link>
            <button className="button button-primary" type="submit" disabled={saving || loadingBooks || books.length === 0 || !bookId}>
              {saving ? "Creating room..." : "Create story room"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
