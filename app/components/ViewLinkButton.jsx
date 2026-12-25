/* eslint-disable react/prop-types */

/** Small icon button that opens a storefront page in a new tab. */
export function ViewLinkButton({ href, label }) {
  if (!href) return null;
  return (
    <s-button
      variant="tertiary"
      size="slim"
      href={href}
      target="_blank"
      aria-label={label}
      title={label}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </s-button>
  );
}
