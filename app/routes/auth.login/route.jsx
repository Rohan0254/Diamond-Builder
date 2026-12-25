import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { login } from "../../shopify.server";

// Shopify's App Store rules don't allow asking merchants to type their shop
// domain. Requests that already carry `?shop=` (sent by Shopify or the auth
// library) are redirected to Shopify by `login`; anyone else is told where to
// open the app.
export const loader = async ({ request }) => {
  await login(request);
  return null;
};

export default function Auth() {
  return (
    <AppProvider embedded={false}>
      <s-page>
        <s-section heading="Open WS Diamond Ring Builder from Shopify">
          <s-paragraph>
            In your Shopify admin, go to Apps and select WS Diamond Ring Builder.
          </s-paragraph>
          <s-button variant="primary" href="https://admin.shopify.com">
            Open Shopify admin
          </s-button>
        </s-section>
      </s-page>
    </AppProvider>
  );
}
