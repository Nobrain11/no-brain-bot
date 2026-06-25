# Railway Deployment Guide

Deploy the Telegram SuperBot to Railway so it runs 24/7, independently of Replit.

---

## 1. Create a Railway Project

1. Go to [railway.app](https://railway.app) and sign in
2. Click **New Project** → **Deploy from GitHub repo**
3. Connect your GitHub account and select this repository
4. Railway auto-detects the `Dockerfile` — no extra config needed

---

## 2. Provision a PostgreSQL Database

In your Railway project:

1. Click **+ New** → **Database** → **Add PostgreSQL**
2. Railway automatically injects `DATABASE_URL` into your service — nothing else needed

---

## 3. Set Environment Variables

In your Railway service → **Variables** tab, add:

| Variable | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | From @BotFather on Telegram |
| `TWITTER_BEARER_TOKEN` | From developer.twitter.com |
| `BLOCKCHAIN_API_KEY` | Your Moralis API key |
| `SESSION_SECRET` | Any long random string |
| `PORT` | `8080` (Railway sets this automatically) |

> **Note:** `DATABASE_URL` is already set automatically when you provision the PostgreSQL database above.

---

## 4. Deploy

Railway will:
1. Build the Docker image (installs deps, compiles TypeScript, bundles with esbuild)
2. Run DB migrations automatically via `pnpm --filter @workspace/db run push`
3. Start the bot with `node --enable-source-maps ./artifacts/api-server/dist/index.mjs`

Watch the deploy logs — you should see:
```
▶ Running DB migrations...
✅ DB migrations complete
▶ Starting Telegram SuperBot...
INFO: Server listening  port: 8080
INFO: Telegram bot started  username: "YourBot"
INFO: Scheduler started: X feed (2min), buy alerts (1min), volume (5min)
```

---

## 5. Health Check

Railway will ping `GET /api/health` every 30 seconds to confirm the bot is alive. If it fails 5 times in a row, Railway auto-restarts the service.

---

## Redeployment

Push to your GitHub `main` branch → Railway automatically rebuilds and redeploys with zero downtime.

---

## Environment Variables Reference

```env
# Required
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
DATABASE_URL=postgresql://...  # auto-set by Railway Postgres addon

# Optional — enables live features
TWITTER_BEARER_TOKEN=AAAA...   # X/Twitter API v2 Bearer Token
BLOCKCHAIN_API_KEY=your_key    # Moralis API key for buy alerts
SESSION_SECRET=random_string   # For session signing
```
