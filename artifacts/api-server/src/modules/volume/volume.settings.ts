import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";

export function registerVolumeCommands(bot: Bot) {
  bot.command("setvolume", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }

    const args = ctx.message?.text?.split(" ").slice(1) ?? [];
    const threshold = args[0];
    if (!threshold || isNaN(parseFloat(threshold))) {
      await ctx.reply("Usage: /setvolume <threshold_usd>\nExample: /setvolume 10000");
      return;
    }

    await db.insert(groupsTable)
      .values({ telegramId: ctx.chat.id, volumeAlertEnabled: true, volumeThreshold: threshold })
      .onConflictDoUpdate({
        target: groupsTable.telegramId,
        set: { volumeAlertEnabled: true, volumeThreshold: threshold },
      });

    await ctx.reply(`✅ Volume alerts enabled for 24h volume over $${parseFloat(threshold).toLocaleString()}`);
  });
}
