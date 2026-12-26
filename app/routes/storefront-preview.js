import bootScript from "../features/storefront-preview/boot.js?raw";
import { PREVIEW_BRIDGE_KEY, PREVIEW_PATH } from "../lib/storefront-preview.js";

const ASSET_PATH = `${PREVIEW_PATH}/assets/`;
const BOOT_OPTIONS = {
  bridgeKey: PREVIEW_BRIDGE_KEY,
  assetPath: ASSET_PATH,
  scripts: ["byor-strip.js", "diamond-filters.js", "diamond-structure-3d.js", "diamond-view.js"],
};

// Stand-in for the merchant theme: plain page scaffolding only. All builder styles come from dr-builder.css.
const THEME_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body { margin: 0; background: #fff; color: #121212; font: 16px/1.5 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  .page-width { max-width: var(--wsc-page-width, 1280px); margin: 0 auto; padding: 20px 15px; }
  .product__media img { display: block; width: 100%; height: auto; }
  .price { margin: 8px 0 16px; font-size: 18px; }
  @media (min-width: 750px) { .page-width { padding: 28px 50px; } }
  @media (max-width: 480px) { html { scrollbar-width: none; } }
`;

/**
 * Shell for the Customize live preview. It holds no store data: the boot script reads everything
 * from the same-origin Customize page that frames it.
 */
export const loader = () =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Storefront preview</title><style>${THEME_CSS}</style>
<link rel="stylesheet" href="${ASSET_PATH}dr-builder.css"></head>
<body><main id="MainContent"><div class="page-width"><div class="rte"></div></div></main>
<script>window.__WSC_PREVIEW_BOOT__ = ${JSON.stringify(BOOT_OPTIONS)};</script>
<script>${bootScript}</script></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "Content-Security-Policy":
          "frame-ancestors 'self' https://admin.shopify.com https://*.myshopify.com",
      },
    },
  );
