# Telegram SuperBot

A feature-rich Telegram bot for crypto communities with raid coordination, XP ranking, moderation, buy alerts, X/Twitter feed watching, and more.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server + Telegram bot (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `TELEGRAM_BOT_TOKEN` — from @BotFather on Telegram
- Optional env: `TWITTER_BEARER_TOKEN` — for live X/Twitter feed (future)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Bot: grammY (Telegram Bot framework)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/src/bot.ts` — main bot entrypoint, registers all modules
- `artifacts/api-server/src/modules/` — feature modules (raid, rank, moderation, etc.)
- `artifacts/api-server/src/config/` — env, permissions, limits/ranks
- `lib/db/src/schema/` — DB tables: users, groups, raids, audit_logs, filter_rules
- `artifacts/api-server/src/index.ts` — starts Express server + bot

## Architecture decisions

- grammY is externalized from the esbuild bundle (not bundled) because it loads a native `platform.node` file dynamically that esbuild can't resolve.
- Bot and Express server run in the same Node.js process — bot uses long-polling.
- Group settings (feature flags, token info, etc.) are stored in the `groups` table, looked up by Telegram chat ID.
- XP is awarded per message; rank is recomputed on every XP update using the RANKS config array.
- Spam detection uses an in-memory timestamp map (resets on restart) — sufficient for most groups.

## Product

- **Raid module**: Admin starts a raid with a tweet URL; members `/joined` to earn XP. 60-min cooldown, 30-min duration.
- **XP/Rank**: Every message earns 1 XP. Ranks: Rookie → Member → Active → Veteran → Elite → Legend.
- **Moderation**: Ban, mute, spam filter (10 msg/min), link guard for non-admins, word/regex filters.
- **Welcome**: Custom welcome messages with `{name}` and `{group}` placeholders, optional captcha.
- **Token**: Register a contract address/symbol per group.
- **X Feed**: Configure Twitter handles to watch (requires TWITTER_BEARER_TOKEN to go live).
- **Buy Alerts**: Enable buy alerts with a minimum USD threshold.
- **Volume Alerts**: Trigger alerts when 24h volume exceeds a threshold.
- **Mentions**: Admin bulk-mentions non-opted-out members; users can /optout and /optin.
- **Admin**: `/settings`, `/toggle <feature>`, `/auditlog` for all admin actions.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- grammY must stay in the `external` array in `build.mjs` — bundling it breaks the native `platform.node` loader.
- After adding new schema files, always run `pnpm --filter @workspace/db run push` before restarting.
- X feed and buy alerts need external API keys (TWITTER_BEARER_TOKEN, etc.) for live data — commands are wired up but watchers are stubs until keys are provided.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
