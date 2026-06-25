import { Bot } from "grammy";
import { isAdmin } from "../../config/permissions";
import { banUser, muteUser } from "./punish";
import { db, auditLogsTable } from "@workspace/db";

export function registerModCommands(bot: Bot) {
  bot.command("ban", async (ctx) => {
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const reply = ctx.message?.reply_to_message;
    if (!reply?.from) {
      await ctx.reply("Reply to a message to ban that user.");
      return;
    }
    await banUser(ctx, reply.from.id);
    await db.insert(auditLogsTable).values({
      groupTelegramId: ctx.chat.id,
      actorTelegramId: ctx.from?.id ?? null,
      actorUsername: ctx.from?.username ?? null,
      action: "ban",
      target: String(reply.from.id),
      details: { username: reply.from.username },
    });
    await ctx.reply(`🔨 User @${reply.from.username ?? reply.from.id} has been banned.`);
  });

  bot.command("mute", async (ctx) => {
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const reply = ctx.message?.reply_to_message;
    if (!reply?.from) {
      await ctx.reply("Reply to a message to mute that user.");
      return;
    }
    await muteUser(ctx, 300);
    await db.insert(auditLogsTable).values({
      groupTelegramId: ctx.chat.id,
      actorTelegramId: ctx.from?.id ?? null,
      actorUsername: ctx.from?.username ?? null,
      action: "mute",
      target: String(reply.from.id),
      details: { username: reply.from.username },
    });
    await ctx.reply(`🔇 User @${reply.from.username ?? reply.from.id} has been muted for 5 minutes.`);
  });

  bot.command("unban", async (ctx) => {
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const reply = ctx.message?.reply_to_message;
    if (!reply?.from) {
      await ctx.reply("Reply to a message to unban that user.");
      return;
    }
    try {
      await ctx.unbanChatMember(reply.from.id);
      await ctx.reply(`✅ User @${reply.from.username ?? reply.from.id} has been unbanned.`);
    } catch {
      await ctx.reply("Failed to unban user.");
    }
  });
}
