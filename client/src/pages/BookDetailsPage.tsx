import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../lib/api";
import { BOOK_GENRES, type Book, type BookInput } from "../types/book";

export default function BookDetailsPage() {
  const { bookId } = useParams<{ bookId: string }>();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book | null>(null);
  const [form, setForm] = useState<BookInput | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadBook() {
      if (!bookId) {
        setError("Book ID is missing.");
        setLoading(false);
        return;
      }

      try {
        const result = await apiRequest<Book>(`/books/${bookId}`, {
          signal: controller.signal
        });
        if (!result.data) throw new Error("Book details were not returned.");

        setBook(result.data);
        setForm({
          title: result.data.title,
          description: result.data.description || "",
          genre: result.data.genre,
          coverImageUrl: result.data.coverImageUrl || ""
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load this book.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadBook();
    return () => controller.abort();
  }, [bookId]);

  function updateField<K extends keyof BookInput>(field: K, value: BookInput[K]) {
    setForm((current) => current ? { ...current, [field]: value } : current);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !bookId) return;

    setError("");
    setNotice("");
    setSaving(true);

    try {
      const result = await apiRequest<Book>(`/books/${bookId}`, {
        method: "PATCH",
        body: JSON.stringify(form)
      });
      if (!result.data) throw new Error("Updated book details were not returned.");
      setBook(result.data);
      setNotice("Book details saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save book details.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!bookId) return;
    const confirmed = window.confirm("Delete this draft permanently? This action cannot be undone.");
    if (!confirmed) return;

    setError("");
    setDeleting(true);
    try {
      await apiRequest<null>(`/books/${bookId}`, { method: "DELETE" });
      navigate("/profile", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete this draft.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <main className="center-screen"><div className="loader" />Loading book...</main>;
  }

  if (!book || !form) {
    return (
      <main className="dashboard-shell form-page">
        <p className="form-error">{error || "This book could not be found."}</p>
        <Link className="button button-quiet" to="/profile">Back to profile</Link>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="brand" to="/library"><img className="brand-logo" src="/ourstory-mark.png" alt="" /><span>ourstory</span></Link>
        <Link className="button button-quiet" to="/profile">← My books</Link>
      </header>

      <section className="form-page">
        <div className="book-details-heading">
          <div>
            <div className="auth-kicker">BOOK WORKSPACE</div>
            <h1>Book details</h1>
            <p className="page-description">Manage the information for this draft. The editor and collaborators will be added in upcoming steps.</p>
          </div>
          <span className="book-status">{book.status}</span>
        </div>

        {book.coverImageUrl && (
          <div className="cover-preview">
            <img src={book.coverImageUrl} alt={`${book.title} cover`} />
          </div>
        )}

        <form className="book-form-panel" onSubmit={handleSave}>
          <label htmlFor="detail-title">Book title <span className="required">*</span></label>
          <input
            id="detail-title"
            value={form.title}
            onChange={(event) => updateField("title", event.target.value)}
            minLength={2}
            maxLength={120}
            required
          />

          <label htmlFor="detail-genre">Genre</label>
          <select
            id="detail-genre"
            value={form.genre}
            onChange={(event) => updateField("genre", event.target.value as BookInput["genre"])}
          >
            {BOOK_GENRES.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
          </select>

          <label htmlFor="detail-description">Description</label>
          <textarea
            id="detail-description"
            rows={5}
            maxLength={2000}
            value={form.description}
            onChange={(event) => updateField("description", event.target.value)}
          />

          <label htmlFor="detail-cover">Cover image URL <span className="optional-label">Optional</span></label>
          <input
            id="detail-cover"
            type="url"
            value={form.coverImageUrl}
            onChange={(event) => updateField("coverImageUrl", event.target.value)}
            placeholder="https://example.com/book-cover.jpg"
          />

          {notice && <p className="form-success" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions form-actions-between">
            <button className="button button-danger" type="button" onClick={handleDelete} disabled={deleting || saving}>
              {deleting ? "Deleting..." : "Delete draft"}
            </button>
            <button className="button button-primary" type="submit" disabled={saving || deleting}>
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>

        <div className="book-meta">
          <span>Created {new Date(book.createdAt).toLocaleDateString()}</span>
          <span>Last updated {new Date(book.updatedAt).toLocaleDateString()}</span>
        </div>
      </section>
    </main>
  );
}
