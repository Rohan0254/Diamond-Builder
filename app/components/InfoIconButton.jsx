/* eslint-disable react/prop-types */
import { useRef, useState } from "react";

/**
 * Compact (i) icon button with an instant hover/focus tooltip that escapes overflow containers.
 */
export function InfoIconButton({ text }) {
  const [coords, setCoords] = useState(null);
  const btnRef = useRef(null);

  const show = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const placeBelow = rect.top < 90;
    const centerX = Math.min(
      Math.max(rect.left + rect.width / 2, 132),
      (typeof window !== "undefined" ? window.innerWidth : 1024) - 132,
    );
    setCoords({
      left: centerX,
      top: placeBelow ? rect.bottom + 6 : rect.top - 6,
      placeBelow,
    });
  };

  const hide = () => setCoords(null);

  return (
    <span
      style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={text}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (coords) hide();
          else show();
        }}
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          border: "none",
          background: "transparent",
          color: coords ? "#1e293b" : "#64748b",
          cursor: "pointer",
          lineHeight: 1,
        }}
      >
        {/* Larger tap area around the 14px icon, without affecting layout. */}
        <span aria-hidden="true" style={{ position: "absolute", inset: "-8px" }} />
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      </button>
      {coords && (
        <span
          role="tooltip"
          style={{
            position: "fixed",
            left: `${coords.left}px`,
            top: `${coords.top}px`,
            transform: coords.placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
            background: "#111827",
            color: "#ffffff",
            fontSize: "11.5px",
            fontWeight: 500,
            lineHeight: 1.35,
            padding: "6px 9px",
            borderRadius: "6px",
            boxShadow: "0 4px 12px rgba(15, 23, 42, 0.22)",
            width: "max-content",
            maxWidth: "240px",
            whiteSpace: "normal",
            zIndex: 9999,
            pointerEvents: "none",
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}
