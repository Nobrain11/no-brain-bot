#!/bin/sh
set -e

echo "▶ Running DB migrations..."
pnpm --filter @workspace/db run push
echo "✅ DB migrations complete"

echo "▶ Starting Telegram SuperBot..."
exec node --enable-source-maps ./artifacts/api-server/dist/index.mjs
