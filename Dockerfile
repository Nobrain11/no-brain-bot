FROM node:24-slim

RUN corepack enable && corepack prepare pnpm@10 --activate

WORKDIR /app

# ── Install dependencies (layer-cached until lockfile changes) ────────────────
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

COPY lib/db/package.json              ./lib/db/
COPY lib/api-zod/package.json         ./lib/api-zod/
COPY lib/api-spec/package.json        ./lib/api-spec/
COPY lib/api-client-react/package.json ./lib/api-client-react/
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY scripts/package.json             ./scripts/

# Install everything (devDeps included — drizzle-kit is needed for migrations)
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
COPY . .

# Build composite lib declarations then bundle the api-server
RUN pnpm run typecheck:libs
RUN pnpm --filter @workspace/api-server run build

RUN chmod +x ./scripts/railway-start.sh

# ── Runtime ───────────────────────────────────────────────────────────────────
ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

# Startup: runs DB migrations then launches the bot
CMD ["./scripts/railway-start.sh"]
