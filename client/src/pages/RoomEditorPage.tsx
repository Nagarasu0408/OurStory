import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { apiRequest } from "../lib/api";
import type { StoryRoom } from "../types/room";
import ManuscriptEditor from "./ManuscriptEditor";

const COLORS = ["#9b8afb", "#48b8a7", "#e6a45c", "#df7c9b", "#5d9bd8", "#8fbf5a"];

export default function RoomEditorPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const [room, setRoom] = useState<StoryRoom | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<StoryRoom>(`/rooms/${roomId}`)
      .then((result) => setRoom(result.data ?? null))
      .catch((err: Error) => setError(err.message));
  }, [roomId]);

  const authors = useMemo(() => {
    if (!room) return [];
    return [room.owner, ...room.members.map((m) => m.user)].map((u, i) => ({ id: u._id, name: u.name, color: COLORS[i % COLORS.length] }));
  }, [room]);
  const me = authors.find((a) => a.id === user?.id);

  if (error) return <main className="center-screen"><p className="form-error">{error}</p><Link to="/profile">Back to profile</Link></main>;
  if (!room || !me) return <main className="center-screen"><div className="loader" />Opening your book…</main>;

  return <ManuscriptEditor roomId={room._id} title={room.book.title} book={room.book} isOwner={room.owner._id === me.id} me={me} authors={authors} />;
}
