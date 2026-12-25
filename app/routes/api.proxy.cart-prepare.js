import { prepareDiamondCartItem } from "../data/cart-jit.js";
import { authenticate } from "../shopify.server.js";

// Reached through the Shopify app proxy (`/apps/diamond-builder/cart-prepare` on
// the storefront), never directly: Shopify signs each forwarded request, and the
// shop comes from that signature instead of the request body.

function json(payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function loader() {
  return json({ ok: false, error: "Method not allowed. Use POST." }, 405);
}

export async function action({ request }) {
  // Throws a 400 Response when the proxy signature is missing or invalid.
  const { admin, session } = await authenticate.public.appProxy(request);
  if (!admin || !session?.shop) {
    return json({ ok: false, error: "This store is not connected to WS Diamond Ring Builder." }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  try {
    const result = await prepareDiamondCartItem({
      shop: session.shop,
      admin,
      diamondId: body?.diamondId,
      ringProductId: body?.ringProductId,
      ringVariantId: body?.ringVariantId,
      bundleId: body?.bundleId,
    });
    return json(result, result.ok ? 200 : result.status || 400);
  } catch (error) {
    console.error("[api.proxy.cart-prepare] Failed:", error);
    return json({ ok: false, error: "Unable to prepare diamond for cart." }, 500);
  }
}
