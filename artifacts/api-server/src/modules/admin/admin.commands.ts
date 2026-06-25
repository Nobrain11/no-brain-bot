import { Bot } from "grammy";
import { db, groupsTable, auditLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isAdmin, isCreator } from "../../config/permissions";

export function registerAdminCommands(bot: Bot) {
  bot.command("settings", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));

    const flag = (v: boolean) => v ? "✅" : "❌";
    await ctx.reply(
      `⚙️ **Group Settings**\n\n` +
      `${flag(group?.welcomeEnabled ?? true)} Welcome messages\n` +
      `${flag(group?.captchaEnabled ?? false)} Captcha\n` +
      `${flag(group?.spamFilterEnabled ?? true)} Spam filter\n` +
      `${flag(group?.linkGuardEnabled ?? false)} Link guard\n` +
      `${flag(group?.raidEnabled ?? false)} Raids\n` +
      `${flag(group?.rankEnabled ?? true)} Rank/XP system\n` +
      `${flag(group?.mentionEnabled ?? true)} Mentions\n` +
      `${flag(group?.xFeedEnabled ?? false)} X/Twitter feed\n` +
      `${flag(group?.buyAlertEnabled ?? false)} Buy alerts\n\n` +
      `Use /toggle <feature> to enable/disable features.`,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("toggle", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }

    const feature = ctx.message?.text?.replace("/toggle", "").trim().toLowerCase();
    const featureMap: Record<string, keyof typeof groupsTable.$inferSelect> = {
      welcome: "welcomeEnabled",
      captcha: "captchaEnabled",
      spam: "spamFilterEnabled",
      links: "linkGuardEnabled",
      raid: "raidEnabled",
      rank: "rankEnabled",
      mention: "mentionEnabled",
      xfeed: "xFeedEnabled",
      buyalert: "buyAlertEnabled",
      volume: "volumeAlertEnabled",
    };

    if (!feature || !featureMap[feature]) {
      await ctx.reply(
        `Usage: /toggle <feature>\nFeatures: ${Object.keys(featureMap).join(", ")}`
      );
      return;
    }

    const col = featureMap[feature];
    let [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, ctx.chat.id));
    if (!group) {
      [group] = await db.insert(groupsTable).values({ telegramId: ctx.chat.id }).returning();
    }

    const current = group[col] as boolean;
    await db.update(groupsTable)
      .set({ [col]: !current })
      .where(eq(groupsTable.telegramId, ctx.chat.id));

    await db.insert(auditLogsTable).values({
      groupTelegramId: ctx.chat.id,
      actorTelegramId: ctx.from.id,
      actorUsername: ctx.from.username ?? null,
      action: "toggle_feature",
      target: feature,
      details: { from: current, to: !current },
    });

    await ctx.reply(`✅ **${feature}** is now **${!current ? "enabled" : "disabled"}**.`, { parse_mode: "Markdown" });
  });

  bot.command("auditlog", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const logs = await db.select().from(auditLogsTable)
      .where(eq(auditLogsTable.groupTelegramId, ctx.chat.id))
      .orderBy(auditLogsTable.createdAt)
      .limit(10);

    if (!logs.length) {
      await ctx.reply("No audit logs yet.");
      return;
    }

    const lines = logs.map((l) => `• **${l.action}** by @${l.actorUsername ?? l.actorTelegramId} → ${l.target ?? "—"}`);
    await ctx.reply(`📋 **Audit Log (last 10)**\n\n${lines.join("\n")}`, { parse_mode: "Markdown" });
  });
}
