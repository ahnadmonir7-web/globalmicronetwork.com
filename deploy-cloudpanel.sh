#!/usr/bin/env bash
set -euo pipefail

# CloudPanel Automated Deploy & Update Script for globalmicronetwork.com
# Run as your CloudPanel site user inside your site's htdocs directory:
#   bash deploy-cloudpanel.sh

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo "==> [1/6] Checking Node.js version..."
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js is not installed. Select Node.js 22 LTS in CloudPanel first."
  exit 1
fi

NODE_VER="$(node -p "process.versions.node")"
NODE_MAJOR="${NODE_VER%%.*}"
NODE_REST="${NODE_VER#*.}"
NODE_MINOR="${NODE_REST%%.*}"

if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 12 ]; }; then
  echo "ERROR: Node.js v22.12.0+ is required (found v${NODE_VER})."
  echo "Fix: Choose Node.js 22 LTS when creating the site in CloudPanel."
  exit 1
fi
echo "    Using Node.js v${NODE_VER}"

echo "==> [2/6] Checking PM2..."
if ! command -v pm2 >/dev/null 2>&1; then
  echo "ERROR: PM2 is not installed."
  echo "Fix (run once as root): npm install -g pm2"
  exit 1
fi

echo "==> [3/6] Preparing .env and persistent data directory..."
mkdir -p data

if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
  else
    cat > .env <<'ENVEOF'
PORT=3000
NODE_ENV=production
SESSION_SECRET=""
ADMIN_PASSCODE=
DATABASE_PATH=data/globalmicronetwork.db
APP_URL="https://globalmicronetwork.com"
ENVEOF
  fi

  GENERATED_SECRET="$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")"
  node -e '
    const fs = require("node:fs");
    const secret = process.argv[1];
    let txt = fs.readFileSync(".env", "utf8");
    txt = txt.replace(/SESSION_SECRET=.*/g, `SESSION_SECRET="${secret}"`);
    fs.writeFileSync(".env", txt, { mode: 0o600 });
  ' "$GENERATED_SECRET"
  echo "    Created .env with a generated SESSION_SECRET."
else
  echo "    Existing .env found (keeping current configuration)."
fi

echo "==> [4/6] Installing dependencies..."
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo "==> [5/6] Building production frontend..."
npm run build

echo "==> [6/6] Starting / reloading PM2 service..."
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

PORT_VAL="$(node -e '
  const fs = require("node:fs");
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  const m = env.match(/^PORT\s*=\s*["'\'']?(\d+)/m);
  console.log(m ? m[1] : "3000");
')"

echo "==> Verifying server health on http://127.0.0.1:${PORT_VAL}/api/health ..."
for i in $(seq 1 20); do
  if curl -sf "http://127.0.0.1:${PORT_VAL}/api/health" >/dev/null 2>&1; then
    echo "SUCCESS: $(curl -s "http://127.0.0.1:${PORT_VAL}/api/health")"
    echo "Next: Open https://your-domain.com/admin once to create your administrator account."
    exit 0
  fi
  sleep 0.5
done

echo "WARNING: Server did not respond to /api/health yet. Inspect logs with: pm2 logs globalmicronetwork"
exit 1
