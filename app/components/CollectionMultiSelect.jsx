/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";

const POPOVER_ID = "wsc-collection-multi-select";

/**
 * Dropdown with a checkbox per collection. The closed control shows the chosen
 * titles, or how many are chosen when the titles don't fit.
 */
export function CollectionMultiSelect({ label, placeholder, collections, selectedIds, disabled, onToggle }) {
  const boxRef = useRef(null);
  const titlesRef = useRef(null);
  const [fits, setFits] = useState(true);

  const chosen = collections.filter((col) => selectedIds.includes(col.id));
  const titles = chosen.map((col) => col.title).join(", ");

  useEffect(() => {
    const box = boxRef.current;
    const measure = () => setFits(titlesRef.current.offsetWidth <= box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [titles]);

  const text =
    chosen.length === 0
      ? placeholder
      : fits || chosen.length === 1
        ? titles
        : `${chosen.length} collections are chosen`;

  return (
    <>
      <s-clickable
        commandFor={POPOVER_ID}
        accessibilityLabel={`${label}: ${text}`}
        border="base"
        borderColor="strong"
        borderRadius="base"
        background="base"
        paddingBlock="small-400"
        paddingInline="small"
        disabled={disabled || undefined}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minHeight: "22px" }}>
          <div ref={boxRef} style={{ position: "relative", flex: 1, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
            <span ref={titlesRef} aria-hidden="true" style={{ position: "absolute", visibility: "hidden" }}>
              {titles}
            </span>
            {text}
          </div>
          <s-icon type="select" size="small" />
        </div>
      </s-clickable>
      <s-popover id={POPOVER_ID} minInlineSize="280px" maxBlockSize="320px">
        <s-box padding="base">
          <s-stack direction="block" gap="small">
            {collections.map((col) => (
              <s-checkbox
                key={col.id}
                label={`${col.title} (${col.productsCount} products)`}
                checked={selectedIds.includes(col.id) || undefined}
                onChange={(e) =>
                  onToggle(col.id, Boolean(e.currentTarget?.checked ?? e.target?.checked))
                }
              />
            ))}
          </s-stack>
        </s-box>
      </s-popover>
    </>
  );
}
