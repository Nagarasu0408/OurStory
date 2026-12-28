import { useState, type FormEvent } from "react";
import { useAuth, type User } from "../auth/AuthContext";
import { apiRequest } from "../lib/api";
import { shrinkImage } from "../lib/tools";
import Avatar from "./Avatar";

export default function ProfileEditor() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatar, setAvatar] = useState(user?.avatar ?? "");
  const [message, setMessage] = useState("");

  const pick = async (file?: File) => {
    if (!file) return;
    try { setAvatar(await shrinkImage(file, 128, true)); setMessage(""); }
    catch { setMessage("That image could not be read."); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = await apiRequest<User>("/auth/me", { method: "PATCH", body: JSON.stringify({ name, bio, avatar }) });
      if (result.user) updateUser(result.user);
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the profile.");
    }
  };

  return (
    <form className="profile-edit" onSubmit={save}>
      <Avatar name={name || "?"} src={avatar} size={112} />
      <div>
        <label>Profile picture<input type="file" accept="image/*" onChange={(e) => void pick(e.target.files?.[0])} /></label>
        {avatar && <button type="button" className="button button-quiet" onClick={() => setAvatar("")}>Remove picture</button>}
        <label>Display name<input value={name} minLength={2} maxLength={50} required onChange={(e) => setName(e.target.value)} /></label>
        <label>About you<textarea value={bio} rows={3} maxLength={300} onChange={(e) => setBio(e.target.value)} /></label>
        <button className="button button-primary" type="submit">Save profile</button>
        <span role="status">{message}</span>
      </div>
    </form>
  );
}
