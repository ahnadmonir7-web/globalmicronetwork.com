#!/usr/bin/env bash
set -euo pipefail

# aaPanel Automated Deploy & Update Script for globalmicronetwork.com
# Run inside your aaPanel site directory (e.g. /www/wwwroot/yourdomain.com):
#   bash deploy-aapanel.sh

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo "==> [1/6] Locating Node.js 22+ (including aaPanel Node Version Manager paths)..."

pick_node22_bin() {
  # Check current PATH first
  if command -v node >/dev/null 2>&1; then
    local cur_ver cur_maj cur_min
    cur_ver="$(node -p "process.versions.node" 2>/dev/null || echo "0.0.0")"
    cur_maj="${cur_ver%%.*}"
    cur_min="${cur_ver#*.}"; cur_min="${cur_min%%.*}"
    if [ "$cur_maj" -gt 22 ] || { [ "$cur_maj" -eq 22 ] && [ "$cur_min" -ge 12 ]; }; then
      dirname "$(command -v node)"
      return 0
    fi
  fi

  # Auto-detect aaPanel Node.js Version Manager installation (/www/server/nodejs/v22.x.x/bin)
  local candidate
  for candidate in $(ls -1d /www/server/nodejs/v22*/bin /www/server/nodejs/v23*/bin /www/server/nodejs/v24*/bin 2>/dev/null | sort -rV); do
    if [ -x "${candidate}/node" ]; then
      local ver maj min
      ver="$("${candidate}/node" -p "process.versions.node" 2>/dev/null || echo "0.0.0")"
      maj="${ver%%.*}"
      min="${ver#*.}"; min="${min%%.*}"
      if [ "$maj" -gt 22 ] || { [ "$maj" -eq 22 ] && [ "$min" -ge 12 ]; }; then
        echo "$candidate"
        return 0
      fi
    fi
  done

  return 1
}

NODE_BIN_DIR="$(pick_node22_bin || true)"
if [ -z "$NODE_BIN_DIR" ]; then
  echo "ERROR: Node.js v22.12.0+ was not found."
  echo "Fix in aaPanel: App Store -> Node.js Version Manager -> Install Node v22 LTS."
  exit 1
fi

export PATH="${NODE_BIN_DIR}:${PATH}"
export NODE_BINARY="${NODE_BIN_DIR}/node"

NODE_VER="$("$NODE_BINARY" -p "process.versions.node")"
NODE_MAJOR="${NODE_VER%%.*}"
NODE_REST="${NODE_VER#*.}"
NODE_MINOR="${NODE_REST%%.*}"

if [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 18 ]; then
  export NODE_STRIP_TYPES="1"
else
  export NODE_STRIP_TYPES="0"
fi
echo "    Using Node.js v${NODE_VER} (${NODE_BINARY})"

echo "==> [2/6] Checking PM2..."
if ! command -v pm2 >/dev/null 2>&1; then
  if [ "$(id -u)" -eq 0 ]; then
    echo "    PM2 not found. Installing PM2 globally..."
    npm install -g pm2
  else
    echo "ERROR: PM2 is not installed. Run as root: npm install -g pm2 (or install PM2 Manager in aaPanel)."
    exit 1
  fi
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

  GENERATED_SECRET="$("$NODE_BINARY" -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")"
  "$NODE_BINARY" -e '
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

# Ensure aaPanel web user owns runtime files if deploying as root
if [ "$(id -u)" -eq 0 ] && id -u www >/dev/null 2>&1; then
  chown -R www:www "$APP_DIR/data" "$APP_DIR/dist" "$APP_DIR/.env"
fi

echo "==> [6/6] Starting / reloading PM2 service..."
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

PORT_VAL="$("$NODE_BINARY" -e '
  const fs = require("node:fs");
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  const m = env.match(/^PORT\s*=\s*["'\'']?(\d+)/m);
  console.log(m ? m[1] : "3000");
')"

echo "==> Verifying server health on http://127.0.0.1:${PORT_VAL}/api/health ..."
for i in $(seq 1 20); do
  if curl -sf "http://127.0.0.1:${PORT_VAL}/api/health" >/dev/null 2>&1; then
    echo "SUCCESS: $(curl -s "http://127.0.0.1:${PORT_VAL}/api/health")"
    echo "Next: In aaPanel, point your domain Reverse Proxy to http://127.0.0.1:${PORT_VAL} and enable SSL."
    echo "Then open https://your-domain.com/admin once to create your administrator account."
    exit 0
  fi
  sleep 0.5
done

echo "WARNING: Server did not respond to /api/health yet. Inspect logs with: pm2 logs globalmicronetwork"
exit 1
