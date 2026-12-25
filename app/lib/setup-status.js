/**
 * What the Dashboard shows on top: a "Live" label once setup is complete,
 * otherwise a message with the next thing to do.
 */
export function getSetupStatus({ embedStatus, hasCollection, builderEnabled }) {
  const theme = embedStatus?.themeName ? `"${embedStatus.themeName}"` : "your live theme";
  if (!embedStatus?.checked) {
    return {
      label: "Status unknown",
      tone: "warning",
      heading: "We couldn't check your theme",
      message: "Click Check Status to try again.",
    };
  }
  if (!embedStatus.enabled) {
    return {
      label: "Not live",
      tone: "warning",
      heading: hasCollection
        ? "Diamond Ring Builder is not showing on your storefront"
        : "Step 1 of 2: Turn on the app embed",
      message: `The app embed is off in ${theme}. Click Open Theme App Embeds, turn on Diamond Ring Builder, then save.`,
    };
  }
  if (!hasCollection) {
    return {
      label: "Not live",
      tone: "info",
      heading: "Step 2 of 2: Select your ring collection",
      message: "Choose a primary ring collection below, then save.",
    };
  }
  if (!builderEnabled) {
    return {
      label: "Paused",
      paused: true,
      tone: "warning",
      heading: "Storefront builder is paused",
      message: "Shoppers can't see the ring builder until you turn it on.",
    };
  }
  return { label: "Live", live: true };
}
