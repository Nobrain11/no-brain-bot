import { Bot } from "grammy";
import { db, usersTable, groupsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";
import { LIMITS } from "../../config/limits";

export function registerMentionCommands(bot: Bot) {
  bot.command("mention", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Only admins can use /mention.");
      return;
    }

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    if (!group?.mentionEnabled) {
      await ctx.reply("Mention feature is disabled for this group.");
      return;
    }

    const message = ctx.message?.text?.replace("/mention", "").trim();
    if (!message) {
      await ctx.reply("Usage: /mention <message>");
      return;
    }

    const users = await db.select().from(usersTable)
      .where(eq(usersTable.mentionOptOut, false))
      .limit(LIMITS.MENTION_MAX_PER_MESSAGE * 4);

    if (!users.length) {
      await ctx.reply("No users to mention.");
      return;
    }

    const batches: typeof users[] = [];
    for (let i = 0; i < users.length; i += LIMITS.MENTION_MAX_PER_MESSAGE) {
      batches.push(users.slice(i, i + LIMITS.MENTION_MAX_PER_MESSAGE));
    }

    for (const batch of batches.slice(0, 4)) {
      const mentions = batch
        .filter((u) => u.username)
        .map((u) => `@${u.username}`)
        .join(" ");
      if (mentions) {
        await ctx.reply(`📣 ${message}\n\n${mentions}`);
      }
    }
  });

  bot.command("optout", async (ctx) => {
    if (!ctx.from) return;
    await db.update(usersTable)
      .set({ mentionOptOut: true })
      .where(eq(usersTable.telegramId, ctx.from.id));
    await ctx.reply("✅ You have opted out of mentions.");
  });

  bot.command("optin", async (ctx) => {
    if (!ctx.from) return;
    await db.update(usersTable)
      .set({ mentionOptOut: false })
      .where(eq(usersTable.telegramId, ctx.from.id));
    await ctx.reply("✅ You have opted in to mentions.");
  });
}
