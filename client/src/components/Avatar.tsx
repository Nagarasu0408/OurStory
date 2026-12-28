export default function Avatar({ name, src, size = 32 }: { name: string; src?: string; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  return src
    ? <img className="avatar" style={style} src={src} alt={name} title={name} />
    : <span className="avatar" style={style} title={name}>{name.slice(0, 1).toUpperCase()}</span>;
}
