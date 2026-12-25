const BREVO_CONVERSATIONS_ID = "6ad103d67e895492ba09e23e";
const BREVO_SCRIPT_SRC = "https://conversations-widget.brevo.com/brevo-conversations.js";

/**
 * Loads the Brevo support chat once. Call it from an effect, so it runs after
 * the page (and App Bridge, which must be the first script) has loaded.
 */
export function loadChatWidget() {
  if (window.BrevoConversations) return;
  window.BrevoConversationsID = BREVO_CONVERSATIONS_ID;
  window.BrevoConversations = function BrevoConversations(...args) {
    (window.BrevoConversations.q = window.BrevoConversations.q || []).push(args);
  };
  const script = document.createElement("script");
  script.async = true;
  script.src = BREVO_SCRIPT_SRC;
  document.head.appendChild(script);
}
