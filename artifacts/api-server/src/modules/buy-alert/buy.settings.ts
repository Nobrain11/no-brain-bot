import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";

export function registerBuyAlertCommands(bot: Bot) {
  bot.command("setbuyalert", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }

    const args = ctx.message?.text?.split(" ").slice(1) ?? [];
    const minAmount = args[0];

    if (!minAmount || isNaN(parseFloat(minAmount))) {
      await ctx.reply("Usage: /setbuyalert <min_amount_usd>\nExample: /setbuyalert 100");
      return;
    }

    await db.insert(groupsTable)
      .values({ telegramId: ctx.chat.id, buyAlertEnabled: true, buyAlertMinAmount: minAmount })
      .onConflictDoUpdate({
        target: groupsTable.telegramId,
        set: { buyAlertEnabled: true, buyAlertMinAmount: minAmount },
      });

    await ctx.reply(`✅ Buy alerts enabled for purchases over $${minAmount}`);
  });
}

export function formatBuyAlert(data: {
  symbol: string;
  amountUsd: number;
  amountToken: number;
  buyerAddress: string;
  txHash: string;
  logoUrl?: string;
}): string {
  const emoji = data.amountUsd > 1000 ? "🐳" : data.amountUsd > 500 ? "🦈" : "🐟";
  return (
    `${emoji} **New Buy Alert!**\n\n` +
    `💰 Amount: **$${data.amountUsd.toFixed(2)}**\n` +
    `🪙 Tokens: **${data.amountToken.toLocaleString()} ${data.symbol}**\n` +
    `👛 Buyer: \`${data.buyerAddress.slice(0, 6)}...${data.buyerAddress.slice(-4)}\`\n` +
    `🔗 Tx: \`${data.txHash.slice(0, 10)}...\``
  );
}
