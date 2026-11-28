# Deploying globalmicronetwork.com from GitHub to Any VPS

This application is a full-stack TypeScript platform (React + Vite frontend, Hono API backend, and SQLite storage) that runs natively on **Node.js 22+** with **zero external database server required**, making it ready to deploy from GitHub onto any Ubuntu, Debian, or Docker VPS.

---

## 1. Server Requirements

- **OS:** Ubuntu 22.04 / 24.04 or Debian 12+ (or any Linux VPS with Docker)
- **Runtime:** **Node.js 22.12+** (required for built-in `node:sqlite` and native TypeScript execution via `node server.ts`)
- **Reverse Proxy (recommended):** Nginx or Caddy for HTTPS (`443` -> `127.0.0.1:3000`)
- **Process Manager:** PM2 or `systemd`

---

## 2. Quick Deployment via Node.js + PM2 (Ubuntu / Debian VPS)

### Step 1: Install Node.js 22, Git, and PM2
```bash
sudo apt update && sudo apt install -y curl git nginx certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v   # Should be v22.x or higher
```

### Step 2: Clone Your Repository from GitHub
```bash
sudo mkdir -p /var/www/globalmicronetwork
sudo chown -R $USER:$USER /var/www/globalmicronetwork
git clone https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git /var/www/globalmicronetwork
cd /var/www/globalmicronetwork
```

### Step 3: Install Dependencies & Build Frontend
```bash
npm ci
npm run build
```

### Step 4: Configure Environment Variables (`.env`)
```bash
cp .env.example .env
openssl rand -hex 32
```
Edit `.env` (`nano .env`) and set strong secrets:
```env
PORT=3000
NODE_ENV=production
SESSION_SECRET="<paste-the-64-char-hex-from-openssl-above>"
DATABASE_PATH=data/globalmicronetwork.db
APP_URL="https://globalmicronetwork.com"
# Optional: Leave blank if you prefer username + password admin login only
ADMIN_PASSCODE=
```

### Step 5: Start with PM2 (Auto-Restart on Reboot)
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```
Verify the API & server are running:
```bash
curl http://127.0.0.1:3000/api/health
# Expected: {"status":"ok","db":"ok","runtime":"web-standard"}
```

---

## 3. Configure Domain & Free SSL with Nginx + Let's Encrypt

Create `/etc/nginx/sites-available/globalmicronetwork`:
```nginx
server {
    listen 80;
    server_name globalmicronetwork.com www.globalmicronetwork.com;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
Enable the site and obtain SSL:
```bash
sudo ln -s /etc/nginx/sites-available/globalmicronetwork /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d globalmicronetwork.com -d www.globalmicronetwork.com
```

---

## 4. Alternative: Deploy via Docker on Any VPS

If your VPS uses Docker (or Coolify / Dokploy / Portainer):
```bash
git clone https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git
cd <YOUR_REPO_NAME>
docker build -t globalmicronetwork .

docker run -d \
  --name globalmicronetwork \
  --restart unless-stopped \
  -p 3000:3000 \
  -e SESSION_SECRET="$(openssl rand -hex 32)" \
  -v $(pwd)/data:/app/data \
  globalmicronetwork
```
> Always mount `/app/data` as a persistent volume so your SQLite database survives container rebuilds.

---

## 5. Private Administrator Setup & Security (`/admin`)

- **Public Users:** Normal visitors and members see the public marketplace (`/`), registration, and member sign-in. **No Admin button or Admin link is exposed publicly.**
- **Private Admin URL:** Open **`https://yourdomain.com/admin`** in your browser.
  1. **First-Run Setup:** The first time `/admin` is opened (before any admin exists), you will see the **One-Time Administrator Setup** form to create the sole admin account.
  2. **Permanent Lock:** As soon as your admin account is created, first-run setup locks permanently. Going forward, `/admin` shows **only the Admin Login screen**, and only accounts with `role === 'admin'` can sign in there.
  3. **Password Rotation:** You can update your admin password anytime inside **Account & Security** (`Profile` icon in the top bar).

---

## 6. Updating Your VPS from GitHub

Whenever you push new updates to GitHub:
```bash
cd /var/www/globalmicronetwork
git pull origin main
npm ci
npm run build
pm2 restart globalmicronetwork
```

---

## 7. Database Backups

Your entire database lives inside `data/globalmicronetwork.db`. Back it up safely with:
```bash
cp data/globalmicronetwork.db data/backup-$(date +%F).db
```
