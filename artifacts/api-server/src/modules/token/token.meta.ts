import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getTokenVolume } from "../../services/blockchain.service";

export function registerTokenMetaCommands(bot: Bot) {
  bot.command("price", async (ctx) => {
    if (!ctx.chat) return;
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    if (!group?.tokenAddress || !group.tokenSymbol) {
      await ctx.reply("No token registered. Admins can use /settoken <address> <symbol>.");
      return;
    }

    const msg = await ctx.reply("⏳ Fetching price...");
    const vol = await getTokenVolume(group.tokenAddress);

    if (!vol) {
      await ctx.api.editMessageText(ctx.chat.id, msg.message_id, "❌ Could not fetch token data. Check the contract address.");
      return;
    }

    const change = vol.priceChange24h;
    const arrow = change >= 0 ? "🟢" : "🔴";
    const changeStr = change >= 0 ? `+${change.toFixed(2)}%` : `${change.toFixed(2)}%`;

    await ctx.api.editMessageText(
      ctx.chat.id,
      msg.message_id,
      `💲 **${group.tokenSymbol} Price**\n\n` +
      `${arrow} Price: **$${vol.priceUsd.toFixed(6)}** (${changeStr})\n` +
      `📊 24h Volume: **$${vol.volume24h.toLocaleString()}**\n` +
      `💧 Liquidity: **$${vol.liquidity.toLocaleString()}**\n` +
      `🏦 Market Cap: **$${vol.marketCap.toLocaleString()}**`,
      { parse_mode: "Markdown" }
    );
  });
}
