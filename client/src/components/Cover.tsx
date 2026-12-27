import "./cover.css";

export default function Cover({ title, author, url }: { title: string; author: string; url?: string }) {
  if (url) return <img className="cover" src={url} alt={`Cover of ${title}`} />;
  const hue = Array.from(title).reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
  return (
    <div className="cover" style={{ background: `linear-gradient(160deg, hsl(${hue} 45% 32%), hsl(${hue} 50% 12%))` }}>
      <b>{title}</b>
      <span>{author}</span>
    </div>
  );
}
