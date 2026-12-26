import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ASSET_DIR = path.join(process.cwd(), "extensions", "theme-extension", "assets");
const CONTENT_TYPES = {
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  png: "image/png",
  svg: "image/svg+xml",
};

/** Serves the theme-extension files (already public on Shopify's CDN) to the Customize live preview. */
export const loader = async ({ params, request }) => {
  const match = /^[a-z0-9-]+\.(css|js|png|svg)$/.exec(params.file || "");
  if (!match) return new Response("Not found", { status: 404 });

  const filePath = path.join(ASSET_DIR, match[0]);
  try {
    const { size, mtimeMs } = await stat(filePath);
    const headers = {
      "Content-Type": CONTENT_TYPES[match[1]],
      "Cache-Control": "no-cache",
      ETag: `"${size}-${Math.round(mtimeMs)}"`,
    };
    if (request.headers.get("If-None-Match")?.includes(headers.ETag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(await readFile(filePath), { headers });
  } catch (error) {
    if (error?.code === "ENOENT") return new Response("Not found", { status: 404 });
    throw error;
  }
};
