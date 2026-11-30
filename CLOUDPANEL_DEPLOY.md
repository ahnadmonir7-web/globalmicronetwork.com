# CloudPanel Deployment Guide & Server Requirements — globalmicronetwork.com

Yes — deploying via **`git clone <your-github-repo-url>`** is the **best and cleanest** method on CloudPanel.
Why GitHub clone is better than manual ZIP upload:
- **Zero-downtime style updates:** Future updates only need `git pull origin main && bash deploy-cloudpanel.sh`.
- **Safe database & secrets:** `.gitignore` excludes `.env` and `data/`, so pulling new code never overwrites your live SQLite database (`data/globalmicronetwork.db`) or `SESSION_SECRET`.

---

## 1. Server & CloudPanel Requirements

| Requirement | Minimum / Recommended |
|---|---|
| **OS** | Ubuntu 22.04 / 24.04 LTS or Debian 12 (with CloudPanel v2 installed) |
| **Node.js** | **Node.js 22.12+ (Node 22 LTS)** — required for built-in `node:sqlite` and `node server.ts` |
| **Database** | **None required** (uses built-in SQLite in `data/globalmicronetwork.db`) |
| **RAM / CPU** | 1 vCPU / 1 GB RAM minimum (2 GB RAM recommended) |
| **Process Manager** | `pm2` (`npm install -g pm2`) |
| **App Port** | `3000` (proxied behind CloudPanel Nginx + Let's Encrypt HTTPS) |

---

## 2. Step-by-Step CloudPanel Deployment (Using `git clone`)

### Step 1: Create the Node.js Site in CloudPanel
1. Open CloudPanel Dashboard → **Sites** → **+ Add Site** → **Create a Node.js Site**.
2. Fill in:
   - **Domain Name:** `globalmicronetwork.com` (or your domain)
   - **Node.js Version:** **22 LTS**
   - **App Port:** `3000`
3. Note the **Site User** (e.g. `globalmicronetwork`) and home path (`/home/<site-user>/htdocs/globalmicronetwork.com`).

### Step 2: Install PM2 Once (as `root`)
Connect to your VPS via SSH as `root`:
```bash
npm install -g pm2
```

### Step 3: Clone from GitHub & Run `deploy-cloudpanel.sh`
Switch to your CloudPanel site user, clone your GitHub repo into `htdocs`, and run the included deployment script:

```bash
su - <your-site-user>
cd ~/htdocs/globalmicronetwork.com

# Clear any default CloudPanel placeholder files in this folder
rm -rf * .[!.]* 2>/dev/null || true

# Clone your repository from GitHub
git clone https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git .

# Deploy (creates .env + secret, installs dependencies, builds dist/, starts PM2)
bash deploy-cloudpanel.sh
```

> **Note:** `deploy-cloudpanel.sh` automatically copies `.env.example` to `.env`, generates a strong random `SESSION_SECRET`, builds the Vite frontend, starts PM2 via `ecosystem.config.cjs`, and checks `/api/health`.
> If you want to customize `APP_URL` or `ADMIN_PASSCODE`, edit `.env` (`nano .env`) and run `pm2 restart globalmicronetwork --update-env`.

### Step 4: Enable Auto-Start on VPS Reboot (as `root`)
Exit back to `root` (`exit`) and set up PM2 startup for your site user:
```bash
env PATH=$PATH:/usr/bin pm2 startup systemd -u <your-site-user> --hp /home/<your-site-user>
```

### Step 5: Enable SSL & Check Vhost in CloudPanel
1. Point your domain's **A record** to your VPS IP address.
2. In CloudPanel → **Sites** → **globalmicronetwork.com** → **SSL/TLS** → **Actions** → **New Let's Encrypt Certificate**.
3. Open the **Vhost** tab in CloudPanel and verify `client_max_body_size 10M;` and the proxy headers shown in `cloudpanel-vhost.conf` (`X-Forwarded-Proto $scheme;`, `X-Forwarded-Host $host;`) are present.

### Step 6: Create Your Private Admin Account
Open **`https://yourdomain.com/admin`** in your browser once.
- Create your administrator username, email, and strong password.
- Once created, first-time setup locks permanently and `/admin` only allows your administrator login.

---

## 3. Updating Your Site Later from GitHub

Whenever you push new changes to GitHub:
```bash
su - <your-site-user>
cd ~/htdocs/globalmicronetwork.com
git pull origin main
bash deploy-cloudpanel.sh
```

---

## 4. Common CloudPanel Troubleshooting

- **Node version below 22.12 (`node -v`):**
  In CloudPanel, make sure the site was created with **Node.js 22 LTS** (or install Node 22 via CloudPanel / NodeSource and update the site user's PATH).
- **Port 3000 already in use (`EADDRINUSE`):**
  If CloudPanel started a default Node process on port 3000, stop it from CloudPanel or pick another free port (e.g. `3001`) in both CloudPanel **App Port** and `.env` (`PORT=3001`), then run `pm2 restart globalmicronetwork --update-env`.
- **Upload blocked (`413 Request Entity Too Large`):**
  Add `client_max_body_size 10M;` inside the `server { ... }` block under CloudPanel → **Sites** → **Vhost**.
- **Check live logs:**
  ```bash
  pm2 logs globalmicronetwork
  ```
