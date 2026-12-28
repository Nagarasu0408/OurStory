import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../lib/api";
import { TEMPLATES } from "../lib/tools";
import { BOOK_GENRES, type Book, type BookInput } from "../types/book";

export default function CreateBookPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<BookInput>({
    title: "",
    description: "",
    genre: "Fiction",
    coverImageUrl: ""
  });
  const [template, setTemplate] = useState("blank");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField<K extends keyof BookInput>(field: K, value: BookInput[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const result = await apiRequest<Book>("/books", {
        method: "POST",
        body: JSON.stringify({ ...form, template })
      });

      if (!result.data?._id) {
        throw new Error("The book was created, but its details were not returned.");
      }

      navigate(`/books/${result.data._id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create the book.");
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
        <div className="auth-kicker">NEW PROJECT</div>
        <h1>Create a new book.</h1>
        <p className="page-description">Start with the details. You can keep this book as a draft while you build your story.</p>

        <form className="book-form-panel" onSubmit={handleSubmit}>
          <label>Choose a template</label>
          <div className="pick">
            {Object.entries(TEMPLATES).map(([key, t]) => (
              <button key={key} type="button" aria-pressed={template === key} className={`pick-card pick-${key}`} onClick={() => setTemplate(key)}>
                <i aria-hidden="true" /><b>{t.name}</b><span>{t.about}</span>
              </button>
            ))}
          </div>

          <label htmlFor="book-title">Book title <span className="required">*</span></label>
          <input
            id="book-title"
            value={form.title}
            onChange={(event) => updateField("title", event.target.value)}
            minLength={2}
            maxLength={120}
            placeholder="Give your story a name"
            required
          />

          <label htmlFor="book-genre">Genre</label>
          <select
            id="book-genre"
            value={form.genre}
            onChange={(event) => updateField("genre", event.target.value as BookInput["genre"])}
          >
            {BOOK_GENRES.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
          </select>

          <label htmlFor="book-description">Description</label>
          <textarea
            id="book-description"
            value={form.description}
            onChange={(event) => updateField("description", event.target.value)}
            maxLength={2000}
            rows={5}
            placeholder="What is this book about?"
          />
          <div className="field-hint">{form.description.length}/2000 characters</div>

          <label htmlFor="cover-url">Cover image URL <span className="optional-label">Optional</span></label>
          <input
            id="cover-url"
            type="url"
            value={form.coverImageUrl}
            onChange={(event) => updateField("coverImageUrl", event.target.value)}
            placeholder="https://example.com/book-cover.jpg"
          />
          <div className="field-hint">Use an HTTPS image URL for now. Direct image uploads will be added with cloud storage.</div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <Link className="button button-quiet" to="/profile">Cancel</Link>
            <button className="button button-primary" type="submit" disabled={saving}>
              {saving ? "Creating draft..." : "Create book draft"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
