import cron from "node-cron";
import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { fetchRecentTweets } from "./twitter.service";
import { getTokenVolume, getRecentTrades } from "./blockchain.service";
import { formatBuyAlert } from "../modules/buy-alert/buy.settings";
import { logger } from "../lib/logger";

const seenTweetIds = new Map<string, string>();
const lastTradeTs = new Map<number, number>();
const lastVolumeAlert = new Map<number, number>();

export function startScheduler(bot: Bot) {
  if (!process.env.TWITTER_BEARER_TOKEN && !process.env.BLOCKCHAIN_API_KEY) {
    logger.info("No external API keys found — scheduler not started");
    return;
  }

  cron.schedule("*/2 * * * *", async () => {
    await runXFeedCheck(bot);
  });

  cron.schedule("*/1 * * * *", async () => {
    await runBuyAlertCheck(bot);
  });

  cron.schedule("*/5 * * * *", async () => {
    await runVolumeAlertCheck(bot);
  });

  logger.info("Scheduler started: X feed (2min), buy alerts (1min), volume (5min)");
}

async function runXFeedCheck(bot: Bot) {
  if (!process.env.TWITTER_BEARER_TOKEN) return;
  try {
    const groups = await db.select().from(groupsTable)
      .where(eq(groupsTable.xFeedEnabled, true));

    for (const group of groups) {
      for (const handle of group.xFeedAccounts ?? []) {
        const cacheKey = `${group.telegramId}:${handle}`;
        const sinceId = seenTweetIds.get(cacheKey);

        const tweets = await fetchRecentTweets(handle, sinceId);
        if (!tweets.length) continue;

        const newest = tweets[0];
        seenTweetIds.set(cacheKey, newest.id);

        if (!sinceId) continue;

        for (const tweet of tweets) {
          const msg =
            `📡 **New tweet from @${tweet.authorUsername}**\n\n` +
            `${tweet.text}\n\n` +
            `🔗 ${tweet.url}`;
          try {
            await bot.api.sendMessage(group.telegramId, msg, { parse_mode: "Markdown" });
          } catch (e) {
            logger.warn({ groupId: group.telegramId, error: e }, "Failed to send tweet alert");
          }
        }
      }
    }
  } catch (e) {
    logger.error({ error: e }, "X feed check error");
  }
}

async function runBuyAlertCheck(bot: Bot) {
  if (!process.env.BLOCKCHAIN_API_KEY) return;
  try {
    const groups = await db.select().from(groupsTable)
      .where(eq(groupsTable.buyAlertEnabled, true));

    for (const group of groups) {
      if (!group.tokenAddress || !group.tokenSymbol) continue;

      const minAmount = parseFloat(group.buyAlertMinAmount ?? "0");
      const lastTs = lastTradeTs.get(group.id) ?? 0;

      const trades = await getRecentTrades(group.tokenAddress);
      const newBuys = trades.filter(
        (t) => t.type === "buy" && t.amountUsd >= minAmount && t.timestamp > lastTs
      );

      if (newBuys.length) {
        lastTradeTs.set(group.id, Math.max(...newBuys.map((t) => t.timestamp)));
      }

      for (const buy of newBuys) {
        const msg = formatBuyAlert({
          symbol: group.tokenSymbol,
          amountUsd: buy.amountUsd,
          amountToken: buy.amountToken,
          buyerAddress: buy.walletAddress,
          txHash: buy.txHash,
        });
        try {
          await bot.api.sendMessage(group.telegramId, msg, { parse_mode: "Markdown" });
        } catch (e) {
          logger.warn({ groupId: group.telegramId, error: e }, "Failed to send buy alert");
        }
      }
    }
  } catch (e) {
    logger.error({ error: e }, "Buy alert check error");
  }
}

async function runVolumeAlertCheck(bot: Bot) {
  try {
    const groups = await db.select().from(groupsTable)
      .where(eq(groupsTable.volumeAlertEnabled, true));

    for (const group of groups) {
      if (!group.tokenAddress || !group.tokenSymbol) continue;

      const threshold = parseFloat(group.volumeThreshold ?? "0");
      const cooldownMs = 60 * 60 * 1000;
      const lastAlert = lastVolumeAlert.get(group.id) ?? 0;
      if (Date.now() - lastAlert < cooldownMs) continue;

      const vol = await getTokenVolume(group.tokenAddress);
      if (!vol || vol.volume24h < threshold) continue;

      lastVolumeAlert.set(group.id, Date.now());

      const change = vol.priceChange24h;
      const changeStr = change >= 0 ? `+${change.toFixed(2)}%` : `${change.toFixed(2)}%`;
      const msg =
        `📊 **Volume Alert: ${group.tokenSymbol}**\n\n` +
        `💹 24h Volume: **$${vol.volume24h.toLocaleString()}**\n` +
        `💲 Price: **$${vol.priceUsd.toFixed(6)}** (${changeStr})\n` +
        `💧 Liquidity: **$${vol.liquidity.toLocaleString()}**\n` +
        `🏦 Market Cap: **$${vol.marketCap.toLocaleString()}**`;

      try {
        await bot.api.sendMessage(group.telegramId, msg, { parse_mode: "Markdown" });
      } catch (e) {
        logger.warn({ groupId: group.telegramId, error: e }, "Failed to send volume alert");
      }
    }
  } catch (e) {
    logger.error({ error: e }, "Volume alert check error");
  }
}
