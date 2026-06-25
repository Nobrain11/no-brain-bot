import { Bot } from "grammy";
import { db, raidsTable, raidParticipantsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";
import { addXp, getOrCreateUser } from "../rank/xp.service";
import { LIMITS } from "../../config/limits";
import { logger } from "../../lib/logger";

const raidCooldowns: Map<number, number> = new Map();

export function registerRaidCommands(bot: Bot) {
  bot.command("raid", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Only admins can start a raid.");
      return;
    }

    const groupId = ctx.chat.id;
    const lastRaid = raidCooldowns.get(groupId) ?? 0;
    const cooldownMs = LIMITS.RAID_COOLDOWN_MINUTES * 60 * 1000;
    if (Date.now() - lastRaid < cooldownMs) {
      const remaining = Math.ceil((cooldownMs - (Date.now() - lastRaid)) / 60000);
      await ctx.reply(`⏳ Raid cooldown active. Wait ${remaining} more minute(s).`);
      return;
    }

    const args = ctx.message?.text?.split(" ").slice(1) ?? [];
    const targetUrl = args[0];
    if (!targetUrl || !targetUrl.startsWith("http")) {
      await ctx.reply("Usage: /raid <tweet_url>\nExample: /raid https://x.com/user/status/123");
      return;
    }

    const endsAt = new Date(Date.now() + LIMITS.RAID_DURATION_MINUTES * 60 * 1000);
    const [raid] = await db.insert(raidsTable).values({
      groupTelegramId: groupId,
      targetUrl,
      targetType: "tweet",
      rewardXp: LIMITS.RAID_REWARD_XP,
      isActive: true,
      endsAt,
    }).returning();

    raidCooldowns.set(groupId, Date.now());
    logger.info({ raidId: raid.id, groupId, targetUrl }, "Raid started");

    await ctx.reply(
      `⚔️ **RAID STARTED!**\n\n` +
      `🎯 Target: ${targetUrl}\n\n` +
      `👇 **How to participate:**\n` +
      `1. Like, retweet & comment on the post\n` +
      `2. Reply here with /joined to claim your XP\n\n` +
      `⏱ Raid ends in ${LIMITS.RAID_DURATION_MINUTES} minutes\n` +
      `🎁 Reward: **${LIMITS.RAID_REWARD_XP} XP** per participant`,
      { parse_mode: "Markdown" }
    );

    setTimeout(async () => {
      await db.update(raidsTable).set({ isActive: false }).where(eq(raidsTable.id, raid.id));
      const participants = await db.select().from(raidParticipantsTable).where(eq(raidParticipantsTable.raidId, raid.id));
      try {
        await ctx.api.sendMessage(
          groupId,
          `⚔️ **Raid ended!**\n\n✅ ${participants.length} participants earned ${LIMITS.RAID_REWARD_XP} XP each!`,
          { parse_mode: "Markdown" }
        );
      } catch (e) {
        logger.warn({ error: e }, "Failed to send raid end message");
      }
    }, LIMITS.RAID_DURATION_MINUTES * 60 * 1000);
  });

  bot.command("joined", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    await getOrCreateUser(ctx.from.id, ctx.from.username, ctx.from.first_name, ctx.from.last_name);

    const [activeRaid] = await db.select().from(raidsTable)
      .where(and(eq(raidsTable.groupTelegramId, ctx.chat.id), eq(raidsTable.isActive, true)));

    if (!activeRaid) {
      await ctx.reply("No active raid right now. Wait for an admin to start one.");
      return;
    }

    const [existing] = await db.select().from(raidParticipantsTable)
      .where(and(
        eq(raidParticipantsTable.raidId, activeRaid.id),
        eq(raidParticipantsTable.userTelegramId, ctx.from.id)
      ));

    if (existing) {
      await ctx.reply("✅ You already joined this raid!");
      return;
    }

    await db.insert(raidParticipantsTable).values({
      raidId: activeRaid.id,
      userTelegramId: ctx.from.id,
      verified: true,
      xpAwarded: true,
    });

    await db.update(usersTable)
      .set({ raidCount: db.$count(raidParticipantsTable, eq(raidParticipantsTable.userTelegramId, ctx.from.id)) })
      .where(eq(usersTable.telegramId, ctx.from.id));

    const { newXp, newRank, rankUp } = await addXp(ctx.from.id, activeRaid.rewardXp);
    const name = ctx.from.first_name ?? ctx.from.username ?? "You";

    let reply = `⚔️ **${name}** joined the raid! +${activeRaid.rewardXp} XP (Total: ${newXp} XP)`;
    if (rankUp) reply += `\n🎉 Rank up! You are now **${newRank}**!`;

    await ctx.reply(reply, { parse_mode: "Markdown" });
  });
}
