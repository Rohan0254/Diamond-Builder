/* eslint-disable react/prop-types */
import { useLayoutEffect, useRef, useState } from "react";

/**
 * Compact (i) icon button with an instant hover/focus tooltip.
 * Uses `position: fixed` so it escapes overflow containers, and measures the
 * rendered rect in `useLayoutEffect` to cancel out any ancestor containing-block
 * offset (e.g. inside Shopify Polaris `<s-modal>`).
 */
export function InfoIconButton({ text }) {
  const [coords, setCoords] = useState(null);
  const btnRef = useRef(null);
  const tipRef = useRef(null);

  const show = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
    const placeBelow = rect.top < 110;
    const targetX = Math.min(Math.max(rect.left + rect.width / 2, 132), vw - 132);
    const targetY = placeBelow ? rect.bottom + 6 : rect.top - 6;
    setCoords({
      targetX,
      targetY,
      left: targetX,
      top: targetY,
      placeBelow,
      adjusted: false,
    });
  };

  const hide = () => setCoords(null);

  useLayoutEffect(() => {
    if (!coords || coords.adjusted) return;
    const btn = btnRef.current;
    const tip = tipRef.current;
    if (!btn || !tip) return;
    const bRect = btn.getBoundingClientRect();
    const tRect = tip.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;

    const desiredCenterX = bRect.left + bRect.width / 2;
    const halfW = tRect.width / 2;
    const clampedCenterX = Math.min(Math.max(desiredCenterX, halfW + 8), vw - halfW - 8);
    const actualCenterX = tRect.left + halfW;
    const dx = actualCenterX - clampedCenterX;

    const desiredTop = coords.placeBelow ? bRect.bottom + 6 : bRect.top - 6 - tRect.height;
    const dy = tRect.top - desiredTop;

    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      setCoords((prev) =>
        prev
          ? {
              ...prev,
              left: prev.left - dx,
              top: prev.top - dy,
              adjusted: true,
            }
          : null,
      );
    }
  }, [coords]);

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
          ref={tipRef}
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
