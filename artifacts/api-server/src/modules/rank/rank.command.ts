import { Bot } from "grammy";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrCreateUser, getLeaderboard } from "./xp.service";
import { RANKS } from "../../config/limits";

export function registerRankCommands(bot: Bot) {
  bot.command("rank", async (ctx) => {
    if (!ctx.from) return;
    const user = await getOrCreateUser(ctx.from.id, ctx.from.username, ctx.from.first_name, ctx.from.last_name);
    const nextRank = RANKS.find((r) => r.minXp > user.xp);
    const xpToNext = nextRank ? nextRank.minXp - user.xp : 0;

    const name = user.firstName ?? user.username ?? "User";
    const progress = nextRank
      ? `\n📈 ${xpToNext} XP to reach **${nextRank.name}**`
      : "\n🏆 You've reached the highest rank!";

    await ctx.reply(
      `⭐ **${name}'s Rank**\n\n` +
      `🎖 Rank: **${user.rank}**\n` +
      `✨ XP: **${user.xp}**\n` +
      `💬 Messages: **${user.messageCount}**\n` +
      `⚔️ Raids: **${user.raidCount}**` +
      progress,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("leaderboard", async (ctx) => {
    const top = await getLeaderboard(10);
    if (!top.length) {
      await ctx.reply("No users ranked yet.");
      return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    const lines = top.map((u, i) => {
      const medal = medals[i] ?? `${i + 1}.`;
      const name = u.firstName ?? u.username ?? `User ${u.telegramId}`;
      return `${medal} **${name}** — ${u.xp} XP (${u.rank})`;
    });

    await ctx.reply(`🏆 **Leaderboard**\n\n${lines.join("\n")}`, { parse_mode: "Markdown" });
  });
}
