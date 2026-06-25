import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";

export function registerXFeedCommands(bot: Bot) {
  bot.command("addxfeed", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }

    const handle = ctx.message?.text?.replace("/addxfeed", "").trim().replace("@", "");
    if (!handle) {
      await ctx.reply("Usage: /addxfeed <twitter_handle>\nExample: /addxfeed elonmusk");
      return;
    }

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    const current = group?.xFeedAccounts ?? [];

    if (current.includes(handle)) {
      await ctx.reply(`Already watching @${handle}`);
      return;
    }

    const updated = [...current, handle];
    await db.insert(groupsTable)
      .values({ telegramId: ctx.chat.id, xFeedEnabled: true, xFeedAccounts: updated })
      .onConflictDoUpdate({
        target: groupsTable.telegramId,
        set: { xFeedEnabled: true, xFeedAccounts: updated },
      });

    await ctx.reply(`✅ Now watching **@${handle}** on X/Twitter — new tweets will be posted here automatically.`, { parse_mode: "Markdown" });
  });

  bot.command("removexfeed", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const handle = ctx.message?.text?.replace("/removexfeed", "").trim().replace("@", "");
    if (!handle) {
      await ctx.reply("Usage: /removexfeed <twitter_handle>");
      return;
    }
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    const updated = (group?.xFeedAccounts ?? []).filter((h) => h !== handle);
    await db.update(groupsTable).set({ xFeedAccounts: updated }).where(eq(groupsTable.telegramId, ctx.chat.id));
    await ctx.reply(`✅ Removed @${handle} from X feed.`);
  });

  bot.command("xfeeds", async (ctx) => {
    if (!ctx.chat) return;
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    const accounts = group?.xFeedAccounts ?? [];
    if (!accounts.length) {
      await ctx.reply("No X accounts being watched. Add one with /addxfeed <handle>");
      return;
    }
    await ctx.reply(`📡 **Watching these X accounts:**\n\n${accounts.map((a) => `• @${a}`).join("\n")}`, { parse_mode: "Markdown" });
  });
}
