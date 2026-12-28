import Link from "next/link";
export function AdminBrand({ href = "/admin" }: { href?: string }) {
  return (
    <Link className="ad-brand" href={href} aria-label="PLAYBLOX Admin">
      <span className="ad-brand-mark" aria-hidden="true">
        <svg width="23" height="23" viewBox="0 0 36 36" fill="none">
          <path
            d="M9 9h10l8 8-8 10H9V9zm5 5v8l7-4-7-4z"
            fill="currentColor"
            fillRule="evenodd"
          />
        </svg>
      </span>
      <span>
        <strong>
          PLAY<span>BLOX</span>
        </strong>
        <small>Admin workspace</small>
      </span>
    </Link>
  );
}
