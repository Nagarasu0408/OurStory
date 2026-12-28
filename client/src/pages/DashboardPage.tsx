import ProfileEditor from "../components/ProfileEditor";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { apiRequest } from "../lib/api";
import type { Book } from "../types/book";
import type { StoryRoom } from "../types/room";

function BookCard({ book }: { book: Book }) {
  return (
    <Link className="book-card" to={`/books/${book._id}`}>
      <div className="book-cover">
        {book.coverImageUrl ? (
          <img src={book.coverImageUrl} alt="" />
        ) : (
          <div className="book-cover-placeholder"><span>OurStory</span><strong>{book.title.slice(0, 1).toUpperCase()}</strong></div>
        )}
      </div>
      <div className="book-card-content">
        <div className="book-card-topline"><span className="book-genre">{book.genre}</span><span className="book-status">{book.status}</span></div>
        <h3>{book.title}</h3>
        <p>{book.description || "No description added yet."}</p>
        <span className="book-updated">Updated {new Date(book.updatedAt).toLocaleDateString()}</span>
      </div>
    </Link>
  );
}

function RoomCard({ room }: { room: StoryRoom }) {
  return (
    <Link className="room-card" to={`/rooms/${room._id}`}>
      <div className="room-card-icon">✍</div>
      <div className="room-card-content">
        <div className="room-card-topline"><span>{room.book?.genre || "General writing"}</span><span>{(room.members?.length ?? 0) + 1} people</span></div>
        <h3>{room.name || "Untitled room"}</h3>
        <p>Book: {room.book?.title || "No book details yet"}</p>
        <span className="book-updated">Room code: {room.roomCode}</span>
      </div>
      <span className="room-card-arrow">↗</span>
    </Link>
  );
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[]>([]);
  const [rooms, setRooms] = useState<StoryRoom[]>([]);
  const [publicRooms, setPublicRooms] = useState<StoryRoom[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [bookError, setBookError] = useState("");
  const [roomError, setRoomError] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState("");
  const [joinError, setJoinError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const loadBooks = useCallback(async () => {
    setBookError("");
    setLoadingBooks(true);
    try {
      const result = await apiRequest<Book[]>("/books");
      setBooks(result.data ?? []);
    } catch (err) {
      setBookError(err instanceof Error ? err.message : "Unable to load your books.");
    } finally {
      setLoadingBooks(false);
    }
  }, []);

  const loadRooms = useCallback(async () => {
    setRoomError("");
    setLoadingRooms(true);
    try {
      const result = await apiRequest<StoryRoom[]>("/rooms");
      setRooms(result.data ?? []);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Unable to load your rooms.");
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    void loadBooks();
    void loadRooms();
    apiRequest<StoryRoom[]>("/rooms/public").then((result) => setPublicRooms(result.data ?? [])).catch(() => setPublicRooms([]));
  }, [loadBooks, loadRooms]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleJoinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoinError("");
    setJoinMessage("");
    setJoining(true);
    try {
      const result = await apiRequest<{ roomId: string }>("/rooms/join", {
        method: "POST",
        body: JSON.stringify({ roomCode })
      });
      const targetRoomId = result.data?.roomId;
      if (!targetRoomId) throw new Error(result.message || "Room was joined but no room ID was returned.");
      navigate(`/rooms/${targetRoomId}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : "Unable to join this room.");
    } finally {
      setJoining(false);
    }
  }

  const drafts = books.filter((book) => book.status === "draft").length;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="brand" to="/library"><img className="brand-logo" src="/ourstory-mark.png" alt="" /><span>ourstory</span></Link>
        <div className="profile-actions">
          <Link className="button button-quiet" to="/library">Home</Link>
          <div className="user-avatar">{user?.name.slice(0, 1).toUpperCase()}</div>
          <span className="user-name">{user?.name}</span>
          <button className="button button-quiet" onClick={handleLogout} disabled={loggingOut}>{loggingOut ? "Signing out..." : "Log out"}</button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-welcome dashboard-welcome-books">
          <div>
            <h1>{user?.name}</h1>
            <p>{user?.bio || "Tell other writers about yourself."}</p>
            <ProfileEditor />
          </div>
          <Link className="button button-primary create-book-button" to="/books/new">＋ Create a book</Link>
        </div>

        <div className="stats-grid">
          <article className="stat-card"><span>Total books</span><strong>{books.length}</strong></article>
          <article className="stat-card"><span>Drafts</span><strong>{drafts}</strong></article>
          <article className="stat-card"><span>Story rooms</span><strong>{rooms.length}</strong></article>
        </div>

        <section className="books-section">
          <div className="section-heading">
            <div><h2>My books</h2><p>Your personal book projects and drafts.</p></div>
            <Link to="/books/new" className="text-link">＋ New book</Link>
          </div>

          {bookError && <p className="form-error" role="alert">{bookError}</p>}
          {loadingBooks ? (
            <div className="empty-state"><div className="loader" />Loading your books...</div>
          ) : books.length > 0 ? (
            <div className="books-grid">{books.map((book) => <BookCard key={book._id} book={book} />)}</div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">✍</div>
              <h3>Your bookshelf is waiting.</h3>
              <p>Create your first book draft and keep all your story ideas in one place.</p>
              <Link className="button button-primary" to="/books/new">Create your first book</Link>
            </div>
          )}
        </section>

        <section className="rooms-dashboard-section">
          <div className="section-heading">
            <div><h2>Story rooms</h2><p>Collaborate with other writers on a shared book.</p></div>
            <Link to="/rooms/new" className="text-link">＋ Create room</Link>
          </div>

          <form className="join-room-form" onSubmit={handleJoinRoom}>
            <div><strong>Have a room code?</strong><span>Enter an invite code to join another writer's room.</span></div>
            <input
              aria-label="Story room code"
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, "").slice(0, 8))}
              placeholder="8-character code"
              minLength={8}
              maxLength={8}
              required
            />
            <button className="button button-primary" type="submit" disabled={joining || roomCode.length !== 8}>
              {joining ? "Joining..." : "Join room"}
            </button>
          </form>
          {joinError && <p className="form-error" role="alert">{joinError}</p>}
          {joinMessage && <p className="form-success" role="status">{joinMessage}</p>}
          {roomError && <p className="form-error" role="alert">{roomError}</p>}

          {loadingRooms ? (
            <div className="empty-state compact-empty"><div className="loader" />Loading your rooms...</div>
          ) : rooms.length > 0 ? (
            <div className="rooms-grid">{rooms.map((room) => <RoomCard key={room._id} room={room} />)}</div>
          ) : (
            <div className="empty-state compact-empty">
              <div className="empty-state-icon">⌂</div>
              <h3>No story rooms yet.</h3>
              <p>Create a room for one of your books or join a room using an invite code.</p>
              <Link className="button button-primary" to="/rooms/new">Create your first room</Link>
            </div>
          )}
        </section>

        <section className="rooms-dashboard-section public-discovery">
          <div className="section-heading"><div><span className="cinema-eyebrow">THE OPEN STORYVERSE</span><h2>Public story rooms</h2><p>Meet other writers. Join a shared manuscript. Add your voice to the story.</p></div><span className="live-pill">● OPEN TO ALL MEMBERS</span></div>
          {publicRooms.length ? <div className="rooms-grid">{publicRooms.map((room) => <RoomCard key={room._id} room={room} />)}</div> : <div className="public-empty"><span>✦</span><h3>The next great story starts here.</h3><p>No public rooms yet. Create one and let every OurStory member write with you.</p><Link className="button button-primary" to="/rooms/new">＋ Start a public story</Link></div>}
        </section>

        <div className="dashboard-lower-grid">
          <section className="dashboard-info-card">
            <div className="feature-icon">◷</div>
            <h2>Recent activity</h2>
            <p>Your book and collaboration activity timeline will appear here as you work on projects.</p>
            <span className="feature-tag">Activity tracking planned</span>
          </section>
          <section className="dashboard-info-card">
            <div className="feature-icon">◎</div>
            <h2>Author profile</h2>
            <p>{user?.name} · {user?.email}</p>
            <span className="feature-tag">Personal account</span>
          </section>
        </div>
      </section>
    </main>
  );
}
