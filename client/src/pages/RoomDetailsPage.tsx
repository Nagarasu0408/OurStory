import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { apiRequest } from "../lib/api";
import type { StoryRoom } from "../types/room";

export default function RoomDetailsPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const [room, setRoom] = useState<StoryRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [busyMember, setBusyMember] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const isOwner = Boolean(room && user && room.owner._id === user.id);

  const loadRoom = useCallback(async () => {
    if (!roomId) return;
    setError("");
    try {
      const result = await apiRequest<StoryRoom>(`/rooms/${roomId}`);
      if (!result.data) throw new Error("Room details were not returned.");
      setRoom(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load this room.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roomId) return;
    setError("");
    setNotice("");
    setInviting(true);

    try {
      const result = await apiRequest<StoryRoom>(`/rooms/${roomId}/members`, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      if (result.data) setRoom(result.data);
      setEmail("");
      setNotice(result.message || "Member added successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add this member.");
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId: string, role: "writer" | "viewer") {
    if (!roomId) return;
    setBusyMember(memberId);
    setError("");
    setNotice("");

    try {
      const result = await apiRequest<StoryRoom>(`/rooms/${roomId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role })
      });
      if (result.data) setRoom(result.data);
      setNotice("Member role updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update member role.");
    } finally {
      setBusyMember("");
    }
  }

  async function handleRemove(memberId: string, memberName: string) {
    if (!roomId || !window.confirm(`Remove ${memberName} from this story room?`)) return;
    setBusyMember(memberId);
    setError("");
    setNotice("");

    try {
      await apiRequest<null>(`/rooms/${roomId}/members/${memberId}`, { method: "DELETE" });
      setRoom((current) => current
        ? { ...current, members: current.members.filter((member) => member.user._id !== memberId) }
        : current
      );
      setNotice(`${memberName} was removed from the room.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove member.");
    } finally {
      setBusyMember("");
    }
  }

  async function handleLeave() {
    if (!roomId || !user || !window.confirm("Leave this story room?")) return;
    setBusyMember(user.id);
    setError("");

    try {
      await apiRequest<null>(`/rooms/${roomId}/members/${user.id}`, { method: "DELETE" });
      window.location.assign("/profile");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to leave the room.");
      setBusyMember("");
    }
  }

  async function copyRoomCode() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access is unavailable. Copy the room code manually.");
    }
  }

  if (loading) {
    return <main className="center-screen"><div className="loader" />Loading story room...</main>;
  }

  if (!room) {
    return (
      <main className="dashboard-shell form-page">
        <p className="form-error">{error || "This room could not be found."}</p>
        <Link className="button button-quiet" to="/profile">Back to profile</Link>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="brand" to="/library"><img className="brand-logo" src="/ourstory-mark.png" alt="" /><span>ourstory</span></Link>
        <Link className="button button-quiet" to="/profile">← Back to profile</Link>
      </header>

      <section className="room-page">
        <div className="auth-kicker">STORY ROOM</div>
        <div className="room-heading">
          <div>
            <h1>{room.name}</h1>
            <p className="page-description">A shared workspace for the book <strong>{room.book.title}</strong>.</p>
          </div>
          <span className="room-member-count">{room.members.length + 1} people</span>
        </div>

        <div className="room-editor-launch">
          <div>
            <strong>Ready to write together?</strong>
            <span>Open the shared manuscript and add your own writing blocks.</span>
          </div>
          <Link className="button button-primary" to={`/rooms/${room._id}/editor`}>Open book editor ↗</Link>
        </div>

        <section className="room-code-panel">
          <div>
            <span className="room-panel-label">ROOM INVITE CODE</span>
            <strong className="room-code">{room.roomCode}</strong>
            <p>Share this code with another registered OurStory user so they can join this room.</p>
          </div>
          <button className="button button-primary" type="button" onClick={copyRoomCode}>
            {copied ? "Copied!" : "Copy code"}
          </button>
        </section>

        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}

        {isOwner && (
          <section className="room-panel">
            <div className="room-section-title">
              <div><h2>Invite a collaborator</h2><p>Add an existing OurStory user by their account email.</p></div>
            </div>
            <form className="room-invite-form" onSubmit={handleInvite}>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="writer@example.com"
                aria-label="Collaborator email"
                required
              />
              <button className="button button-primary" type="submit" disabled={inviting}>
                {inviting ? "Adding..." : "Add writer"}
              </button>
            </form>
            <p className="field-hint">The user must already have a OurStory account. Email notifications will be added later.</p>
          </section>
        )}

        <section className="room-panel">
          <div className="room-section-title">
            <div><h2>Room members</h2><p>Manage who can participate in this book.</p></div>
          </div>

          <div className="room-member-list">
            <div className="room-member-row">
              <div className="member-avatar">{room.owner.name.slice(0, 1).toUpperCase()}</div>
              <div className="member-identity"><strong>{room.owner.name}</strong><span>{room.owner.email}</span></div>
              <span className="member-role owner-role">Owner</span>
            </div>

            {room.members.map((member) => (
              <div className="room-member-row" key={member.user._id}>
                <div className="member-avatar">{member.user.name.slice(0, 1).toUpperCase()}</div>
                <div className="member-identity"><strong>{member.user.name}</strong><span>{member.user.email}</span></div>
                {isOwner ? (
                  <div className="member-controls">
                    <select
                      aria-label={`Role for ${member.user.name}`}
                      value={member.role}
                      disabled={busyMember === member.user._id}
                      onChange={(event) => void handleRoleChange(member.user._id, event.target.value as "writer" | "viewer")}
                    >
                      <option value="writer">Writer</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      className="member-remove"
                      type="button"
                      disabled={busyMember === member.user._id}
                      onClick={() => void handleRemove(member.user._id, member.user.name)}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className={`member-role ${member.role === "writer" ? "writer-role" : "viewer-role"}`}>
                    {member.role}
                  </span>
                )}
              </div>
            ))}
          </div>

          {!isOwner && (
            <div className="room-leave-row">
              <button className="button button-danger" type="button" onClick={() => void handleLeave()} disabled={busyMember === user?.id}>
                Leave room
              </button>
            </div>
          )}
        </section>

        <section className="room-editor-placeholder">
          <div className="feature-icon">✍</div>
          <div><h2>Shared book editor</h2><p>The collaborative writing editor will be connected in Step 5.</p></div>
          <span className="feature-tag">Coming next</span>
        </section>
      </section>
    </main>
  );
}
