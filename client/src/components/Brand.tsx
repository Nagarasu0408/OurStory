import { Link } from "react-router-dom";

type BrandProps = { to?: string; className?: string; label?: string };

export default function Brand({ to = "/library", className = "", label = "OurStory home" }: BrandProps) {
  return (
    <Link className={`brand ${className}`.trim()} to={to} aria-label={label}>
      <img className="brand-image" src="/ourstory-mark.png" alt="" aria-hidden="true" />
      <span className="brand-wordmark"><span>Our</span><span>Story</span></span>
    </Link>
  );
}
