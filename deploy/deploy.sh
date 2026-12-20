#!/usr/bin/env bash
# Build and (re)start Diamond Builder on the VPS. Run as root from the checkout,
# after the code is updated (see /usr/local/bin/deploy-diamond-builder.sh).
#
# Optional stdin: KEY=value lines for SHOPIFY_API_SECRET and DATABASE_URL
# (sent by .github/workflows/deploy-vps.yml from GitHub secrets). Non-empty
# values are saved to /etc/diamond-builder.secrets.env (root-only).
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE=diamond-builder
SECRETS_FILE=/etc/diamond-builder.secrets.env
ALLOWED_SECRETS="SHOPIFY_API_SECRET DATABASE_URL"
cd "$APP_DIR"

# --- 1. Secrets from stdin (only allowed keys, only non-empty values) ---------
if [ ! -t 0 ]; then
  umask 077
  touch "$SECRETS_FILE"
  while IFS= read -r line || [ -n "$line" ]; do
    key="${line%%=*}"
    value="${line#*=}"
    [ -n "$value" ] || continue
    case " $ALLOWED_SECRETS " in *" $key "*) ;; *) continue ;; esac
    tmp="$(mktemp)"
    grep -v -E "^${key}=" "$SECRETS_FILE" > "$tmp" || true
    printf '%s=%s\n' "$key" "$value" >> "$tmp"
    mv "$tmp" "$SECRETS_FILE"
    echo "Updated secret: $key"
  done
  chmod 600 "$SECRETS_FILE"
fi

# --- 2. Load env in the same order as the service ----------------------------
# Parse KEY=value lines like systemd does (no shell evaluation, so values with
# &, ?, $ or spaces around "=" are safe), stripping one pair of quotes.
load_env() {
  [ -f "$1" ] || return 0
  local line k v
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*(.*)$ ]] || continue
    k="${BASH_REMATCH[1]}"
    v="${BASH_REMATCH[2]}"
    if [[ "$v" =~ ^\"(.*)\"$ || "$v" =~ ^\'(.*)\'$ ]]; then v="${BASH_REMATCH[1]}"; fi
    export "$k=$v"
  done < "$1"
}
load_env /etc/diamond-builder.env
load_env "$APP_DIR/deploy/production.env"
load_env "$SECRETS_FILE"

missing=""
for key in DATABASE_URL SHOPIFY_API_KEY SHOPIFY_API_SECRET SHOPIFY_APP_URL PORT; do
  [ -n "${!key:-}" ] || missing="$missing $key"
done
case "${DATABASE_URL:-}" in mongodb://*|mongodb+srv://*) ;; *) missing="$missing DATABASE_URL(not-a-mongodb-url)" ;; esac
case "${SHOPIFY_API_SECRET:-}" in REPLACE*|PASTE*) missing="$missing SHOPIFY_API_SECRET(placeholder)" ;; esac
if [ -n "$missing" ]; then
  echo "!! Missing or invalid settings:$missing"
  echo "   Add them as GitHub Actions secrets (SHOPIFY_API_SECRET, DATABASE_URL) and re-run."
  exit 1
fi

# --- 3. Build -----------------------------------------------------------------
npm ci --no-audit --no-fund --loglevel=error
npx prisma generate
npx prisma db push --skip-generate
npm run build

# --- 4. Install service and restart --------------------------------------------
sed "s#__APP_DIR__#${APP_DIR}#g" "$APP_DIR/deploy/diamond-builder.service" \
  > "/etc/systemd/system/${SERVICE}.service"
systemctl daemon-reload
systemctl enable --quiet "$SERVICE"
systemctl restart "$SERVICE"

# --- 5. Wait for the app to answer on its port ---------------------------------
for i in $(seq 1 24); do
  sleep 5
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${PORT}/" || true)"
  if [[ "$code" =~ ^[234] ]]; then
    echo "== deploy done: app is up on port ${PORT} (HTTP ${code}) =="
    exit 0
  fi
  echo "waiting for app on port ${PORT}... (${i}, HTTP ${code})"
done

echo "!! App did not start. Last log lines:"
journalctl -u "$SERVICE" -n 40 --no-pager | sed -E 's#(mongodb(\+srv)?://)[^ ]+#\1***#g'
exit 1
