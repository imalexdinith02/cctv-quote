# DPCoreXLanka CCTV Quotation System

Node.js app for building CCTV quotations, admin product management, and customer/internal PDFs.

## Local run

```powershell
npm install
npm run seed
npm start
```

Open `http://localhost:3000` and sign in with your admin account.

## Environment variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default `3000`) |
| `SESSION_SECRET` | Random string for session cookies (required in production) |
| `NODE_ENV` | Set to `production` when hosted |

Copy `.env.example` to `.env` for local secrets (do not commit `.env`).

## Deploy notes

- The SQLite database lives in `data/cctv.db` and is **not** in Git. On first deploy, run `npm run seed` (or let the app seed on start — `server.js` loads seed automatically).
- Upload logo images via **Admin → Settings** after deploy, or add `1.jpg` / `2.jpg` under `public/assets/`.
- **Change default passwords** after first login if the database was freshly seeded.

## Hosting (Render — recommended)

1. Push this repo to GitHub (see below).
2. Go to [render.com](https://render.com) → **New → Web Service** → connect your repo.
3. Settings:
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Environment:** add `SESSION_SECRET` (long random string) and `NODE_ENV=production`
4. Add a **Persistent Disk** (mount path `/opt/render/project/src/data`) so quotations and products are not lost on restart.
5. Deploy. Use the URL Render gives you.

### Alternative: Railway

1. [railway.app](https://railway.app) → New Project → Deploy from GitHub.
2. Set `SESSION_SECRET` and `NODE_ENV=production`.
3. Attach a volume for the `data/` folder if available.

### VPS (DigitalOcean, etc.)

```bash
git clone https://github.com/YOUR_USERNAME/cctv-quote.git
cd cctv-quote
npm install
npm run seed
export SESSION_SECRET="your-secret"
export NODE_ENV=production
npm start
```

Use **PM2** or **systemd** to keep the process running, and put **nginx** in front for HTTPS.

---

**GitHub Pages cannot run this app** — it needs Node.js on a server, not static hosting alone.
