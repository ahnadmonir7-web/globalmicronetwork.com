# aaPanel Deployment Guide — globalmicronetwork.com

This project runs on **Node.js 22+** with built-in **SQLite (`node:sqlite`)** — no MySQL/PostgreSQL setup is needed in aaPanel.
Deploying via **`git clone`** from GitHub is recommended so future updates only take `git pull && bash deploy-aapanel.sh` without overwriting `.env` or `data/globalmicronetwork.db`.

---

## 1. aaPanel Requirements

| Component | Requirement |
|---|---|
| **OS / Panel** | Ubuntu 22.04/24.04 or Debian 12+ with **aaPanel** |
| **Web Server** | **Nginx** (install from aaPanel App Store) |
| **Node.js** | **Node.js 22 LTS (`>= 22.12.0`, recommended `22.18+`)** via aaPanel **Node.js Version Manager** |
| **Database** | None needed (built-in SQLite in `data/globalmicronetwork.db`) |
| **App Port** | `3000` (must be free; reverse-proxied by Nginx with HTTPS) |

---

## 2. Recommended Setup: `git clone` + `deploy-aapanel.sh` + Reverse Proxy

### Step 1: Install Nginx & Node.js 22 in aaPanel
1. Log in to **aaPanel** → **App Store**.
2. Install **Nginx**.
3. Search and install **Node.js Version Manager**, open it, and install **Node.js v22.x (LTS)** (make sure it is `22.12.0` or higher; `22.18+` is ideal).

### Step 2: Create the Website in aaPanel
1. Go to **Website** → **Add site**.
2. Fill in:
   - **Domain:** `globalmicronetwork.com` (and `www.globalmicronetwork.com` if used)
   - **Database:** `No Database`
   - **PHP Version:** `Pure static`
3. Note the site directory: `/www/wwwroot/globalmicronetwork.com`.

### Step 3: Clone from GitHub & Run `deploy-aapanel.sh` (via SSH)
Connect to your VPS via SSH (or aaPanel **Terminal**):
```bash
cd /www/wwwroot/globalmicronetwork.com

# Clear aaPanel default placeholder files (.htaccess, index.html, 404.html, .user.ini)
chattr -i .user.ini 2>/dev/null || true
rm -rf * .[!.]* 2>/dev/null || true

# Clone your GitHub repository into the site folder
git clone https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git .

# Run the automated aaPanel deployment script
bash deploy-aapanel.sh
```
What `deploy-aapanel.sh` does automatically:
- Finds Node.js 22+ (including `/www/server/nodejs/v22*/bin`).
- Installs `pm2` if missing.
- Creates `data/` and `.env` with a strong random `SESSION_SECRET`.
- Installs npm packages, builds `dist/`, starts/reloads PM2, and tests `http://127.0.0.1:3000/api/health`.

*(Optional)* Edit `.env` (`nano .env`) to set `APP_URL="https://yourdomain.com"` and `ADMIN_PASSCODE`, then restart:
```bash
pm2 restart globalmicronetwork --update-env
```
To keep PM2 running after VPS reboots, run once:
```bash
pm2 startup
pm2 save
```

### Step 4: Enable SSL & Add Reverse Proxy in aaPanel
1. Point your domain DNS **A record** to your VPS IP.
2. In aaPanel → **Website** → click your domain → **SSL** → **Let's Encrypt** → apply certificate and turn ON **Force HTTPS**.
3. Go to **Reverse Proxy** → **Add Reverse Proxy**:
   - **Proxy name:** `globalmicronetwork`
   - **Target URL:** `http://127.0.0.1:3000`
   - **Sent Domain:** `$host`
4. Open the proxy **Config** and make sure `X-Forwarded-Proto $scheme;`, `X-Forwarded-Host $host;`, and `client_max_body_size 10M;` are set (see `aapanel-nginx-proxy.conf`).

### Step 5: Create Your Private Admin Account
Open **`https://yourdomain.com/admin`** in your browser once:
- Create your administrator username, email, and strong password.
- Once created, first-time setup locks permanently and `/admin` only allows your admin login.

---

## 3. Alternative Method: aaPanel "Website → Node Project" GUI

If you prefer managing the Node process inside aaPanel's **Website → Node Project** tab instead of PM2:
1. First install **Node v22.18+** in **Node.js Version Manager**.
2. Clone the repo into `/www/wwwroot/<yourdomain>` and run:
   ```bash
   cp .env.example .env
   # Set a random SESSION_SECRET inside .env
   sed -i "s|change_this_to_a_long_random_secret_string|$(openssl rand -hex 32)|" .env
   mkdir -p data
   npm ci
   npm run build
   chown -R www:www /www/wwwroot/<yourdomain>
   ```
3. In aaPanel → **Website** → **Node Project** → **Add Node Project**:
   - **Path:** `/www/wwwroot/<yourdomain>`
   - **Run opt:** `start` *(uses `"start": "node server.ts"`)*
   - **Port:** `3000`
   - **Node version:** `v22.x` (`>= 22.18`)
   - **Run user:** `www`
   - **Domain:** add your domain, then enable **Mapping** and **SSL** in the project settings.

---

## 4. Updating Later from GitHub

Whenever you push updates to GitHub:
```bash
cd /www/wwwroot/globalmicronetwork.com
git pull origin main
bash deploy-aapanel.sh
```
Your `.env` and `data/globalmicronetwork.db` are ignored by Git, so live users, balances, and jobs stay safe.
