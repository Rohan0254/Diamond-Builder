export const BYOR_STRIP_STYLES = Object.freeze([
  {
    id: "1",
    name: "Architectural 3-Column",
    badge: "Classic Luxury",
    heightLabel: "~72px height",
    description:
      "Balanced three-column step row with subtle dividers, active bottom rule, and inline review action.",
  },
  {
    id: "2",
    name: "Compact Pill Stepper",
    badge: "Space-Saver",
    heightLabel: "~56px height",
    description:
      "Sleek connected pill track paired with an estimated total chip and start-over action.",
  },
  {
    id: "3",
    name: "Live Slot Mini-Cart",
    badge: "High Conversion",
    heightLabel: "~84px height",
    description:
      "Dedicated preview cards for diamond and setting selections alongside a live Review Ring CTA.",
  },
  {
    id: "4",
    name: "Editorial Progress-Line",
    badge: "Minimalist",
    heightLabel: "~68px height",
    description:
      "Clean gallery typography accented with crisp 2px active progress underlines.",
  },
  {
    id: "5",
    name: "Switchable Flow",
    badge: "User-Flexible",
    heightLabel: "~68px height",
    description:
      "Let shoppers toggle dynamically between starting with a diamond or starting with a ring setting.",
  },
]);

export function normalizeStripStyle(value) {
  const clean = String(value ?? "1").trim();
  return BYOR_STRIP_STYLES.some((item) => item.id === clean) ? clean : "1";
}

export function resolveStripStyleInput(value) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const exactId = BYOR_STRIP_STYLES.find((item) => item.id === raw);
  if (exactId) return exactId.id;

  const lower = raw.toLowerCase();
  const matched = BYOR_STRIP_STYLES.find(
    (item) =>
      item.name.toLowerCase().includes(lower) ||
      item.badge.toLowerCase().includes(lower) ||
      lower.includes(`style ${item.id}`) ||
      lower === `s${item.id}`,
  );
  return matched ? matched.id : null;
}
