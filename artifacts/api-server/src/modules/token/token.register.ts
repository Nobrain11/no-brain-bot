import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";

export function registerTokenCommands(bot: Bot) {
  bot.command("settoken", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Only admins can set the token.");
      return;
    }

    const args = ctx.message?.text?.split(" ").slice(1) ?? [];
    const address = args[0];
    const symbol = args[1];
    const name = args.slice(2).join(" ");

    if (!address || !symbol) {
      await ctx.reply("Usage: /settoken <contract_address> <symbol> [name]\nExample: /settoken 0xabc123 MYTOKEN My Token");
      return;
    }

    await db.insert(groupsTable)
      .values({ telegramId: ctx.chat.id, tokenAddress: address, tokenSymbol: symbol, tokenName: name || symbol })
      .onConflictDoUpdate({
        target: groupsTable.telegramId,
        set: { tokenAddress: address, tokenSymbol: symbol, tokenName: name || symbol },
      });

    await ctx.reply(
      `✅ **Token registered!**\n\n` +
      `📛 Name: ${name || symbol}\n` +
      `🔤 Symbol: ${symbol}\n` +
      `📍 Address: \`${address}\``,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("token", async (ctx) => {
    if (!ctx.chat) return;
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    if (!group?.tokenAddress) {
      await ctx.reply("No token registered for this group. Admins can use /settoken.");
      return;
    }
    await ctx.reply(
      `🪙 **Token Info**\n\n` +
      `📛 Name: ${group.tokenName ?? group.tokenSymbol}\n` +
      `🔤 Symbol: ${group.tokenSymbol}\n` +
      `📍 Contract: \`${group.tokenAddress}\``,
      { parse_mode: "Markdown" }
    );
  });
}
