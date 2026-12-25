import { authenticateAdminOrDiagnose } from "../shopify.server";

/** The app's App Store page, or null while it isn't listed. */
export const loader = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "review-link.loader");
  if (!auth.ok) return Response.json({ url: null });
  try {
    const response = await auth.context.admin.graphql(`#graphql
      query AppStoreUrl {
        currentAppInstallation {
          app {
            appStoreAppUrl
          }
        }
      }`);
    const { data } = await response.json();
    return Response.json({ url: data?.currentAppInstallation?.app?.appStoreAppUrl || null });
  } catch (error) {
    console.error("Failed to read the App Store URL", error);
    return Response.json({ url: null });
  }
};
