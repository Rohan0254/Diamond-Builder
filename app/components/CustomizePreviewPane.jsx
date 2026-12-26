/* eslint-disable react/prop-types -- internal admin preview component */
import { useEffect, useRef, useState } from "react";
import {
  PREVIEW_BRIDGE_KEY,
  PREVIEW_PATH,
  SAMPLE_STONES,
  buildPreviewConfig,
  getPreviewSurfaceUrl,
} from "../lib/storefront-preview.js";

const SURFACES = [
  { id: "listing", label: "Listing" },
  { id: "detail", label: "Detail" },
  { id: "review", label: "Review" },
];
const VIEWPORTS = [
  { id: "desktop", label: "Desktop", width: 1280 },
  { id: "mobile", label: "Mobile", width: 375 },
];
const PREVIEW_HEIGHT = 620;
const RELOAD_DELAY_MS = 300;
const STRUCTURE_KEYS = ["enable3DViewer", "diamondStructureView", "diamond3dStyle", "diamond2dStyle"];

function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="wsc-ed-seg">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`wsc-ed-seg-btn ${value === option.id ? "is-active" : ""}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Live preview: an iframe running the real theme-extension scripts and stylesheet with the unsaved
 * draft, so it cannot drift from the storefront. See app/features/storefront-preview/boot.js.
 */
export default function CustomizePreviewPane({
  draft,
  storefront,
  storefrontHost,
  previewSurface,
  onPreviewSurfaceChange,
  viewport,
  onViewportChange,
}) {
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const bridgeRef = useRef(null);
  const appliedDraftRef = useRef(draft);
  const [canvasWidth, setCanvasWidth] = useState(0);

  const draftKey = JSON.stringify(draft);
  const latestRef = useRef(null);
  latestRef.current = { draft, storefront };

  const openSurface = (surface) => {
    const { config } = bridgeRef.current;
    const url = getPreviewSurfaceUrl(surface, config.setting.pages, config.setting.enabledCategories);
    // Every surface starts as a fresh shopper.
    Object.assign(bridgeRef.current, { store: {}, tab: "", position: null });
    frameRef.current?.contentWindow?.location.replace(url);
  };

  useEffect(() => {
    const bridge = {
      config: buildPreviewConfig({ ...latestRef.current.storefront, draft: latestRef.current.draft }),
      sampleStones: SAMPLE_STONES,
      store: {},
      tab: "",
      position: null,
      firstStone: null,
    };
    bridgeRef.current = bridge;
    window[PREVIEW_BRIDGE_KEY] = bridge;
    return () => {
      delete window[PREVIEW_BRIDGE_KEY];
    };
  }, []);

  useEffect(() => {
    openSurface(previewSurface);
  }, [previewSurface]);

  useEffect(() => {
    if (JSON.stringify(appliedDraftRef.current) === draftKey) return undefined;
    const timer = setTimeout(() => {
      const next = latestRef.current.draft;
      const previous = appliedDraftRef.current;
      appliedDraftRef.current = next;
      const bridge = bridgeRef.current;
      bridge.config = buildPreviewConfig({ ...latestRef.current.storefront, draft: next });
      // Show the viewer being edited instead of the default photo.
      if (STRUCTURE_KEYS.some((key) => previous[key] !== next[key])) bridge.tab = "structure";
      frameRef.current?.contentWindow?.location.reload();
    }, RELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draftKey]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setCanvasWidth(entry.contentRect.width));
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, []);

  // Browsers without the Navigation API can still follow a link out of the preview; bring them back.
  const returnToPreview = () => {
    const path = frameRef.current?.contentWindow?.location.pathname;
    if (path && path !== PREVIEW_PATH && path !== "blank") openSurface(previewSurface);
  };

  // Render at true device width so the storefront's own media queries apply, then scale to fit.
  const deviceWidth = VIEWPORTS.find((v) => v.id === viewport)?.width ?? VIEWPORTS[0].width;
  const scale = canvasWidth ? Math.min(1, canvasWidth / deviceWidth) : 1;

  return (
    <div className="wsc-ed-preview-card">
      <div className="wsc-ed-preview-toolbar">
        <SegmentedControl options={SURFACES} value={previewSurface} onChange={onPreviewSurfaceChange} />
        <SegmentedControl options={VIEWPORTS} value={viewport} onChange={onViewportChange} />
      </div>

      <div className="wsc-ed-preview-mat">
        <div className={`wsc-ed-browser ${viewport === "mobile" ? "is-mobile" : ""}`}>
          <div className="wsc-ed-browser-bar">
            <span className="wsc-ed-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="wsc-ed-url">{storefrontHost}</span>
          </div>
          <div ref={canvasRef} className="wsc-ed-canvas" style={{ height: `${PREVIEW_HEIGHT}px` }}>
            <iframe
              ref={frameRef}
              title="Live storefront preview"
              onLoad={returnToPreview}
              style={{
                display: "block",
                border: 0,
                width: `${Math.max(deviceWidth, canvasWidth)}px`,
                height: `${PREVIEW_HEIGHT / scale}px`,
                transform: `scale(${scale})`,
                transformOrigin: "0 0",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
