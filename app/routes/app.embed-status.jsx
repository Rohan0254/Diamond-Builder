import { authenticateAdminOrDiagnose } from "../shopify.server";
import { checkThemeEmbedStatus } from "../data/store-setting.js";

/** Current app embed status, fetched by the Dashboard without reloading the rest of the page. */
export const loader = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "embed-status.loader");
  const embedStatus = await checkThemeEmbedStatus(auth.ok ? auth.context.admin : null);
  return Response.json({ embedStatus });
};
