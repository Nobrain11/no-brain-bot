import { Bot, GrammyError, HttpError } from "grammy";
import { env } from "./config/env";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./lib/logger";

import { getOrCreateUser, addXp } from "./modules/rank/xp.service";
import { registerRankCommands } from "./modules/rank/rank.command";
import { registerWelcomeHandler, registerWelcomeCommands } from "./modules/welcome/welcome.handler";
import { registerModCommands } from "./modules/moderation/mod.commands";
import { registerRaidCommands } from "./modules/raid/raid.commands";
import { registerTokenCommands } from "./modules/token/token.register";
import { registerTokenMetaCommands } from "./modules/token/token.meta";
import { registerMentionCommands } from "./modules/mention/mention.command";
import { registerFilterCommands, checkFilters } from "./modules/filters/filter.commands";
import { registerAdminCommands } from "./modules/admin/admin.commands";
import { registerBuyAlertCommands } from "./modules/buy-alert/buy.settings";
import { registerXFeedCommands } from "./modules/x-feed/feed.settings";
import { registerVolumeCommands } from "./modules/volume/volume.settings";
import { isSpam } from "./modules/moderation/spam.filter";
import { containsLink } from "./modules/moderation/link.guard";
import { deleteMessage, muteUser } from "./modules/moderation/punish";
import { LIMITS } from "./config/limits";

export function createBot() {
  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

  bot.command("start", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    await ctx.reply(
      `👋 **Welcome to Telegram SuperBot!**\n\n` +
      `I'm a powerful group management bot for crypto communities.\n\n` +
      `**Add me to your group** to get started!\n\n` +
      `📋 **Features:**\n` +
      `⚔️ Raid coordination\n` +
      `🏆 XP & ranking system\n` +
      `🛡️ Moderation & spam filter\n` +
      `📡 X/Twitter feed\n` +
      `💰 Buy alerts\n` +
      `📊 Volume tracking\n` +
      `👋 Custom welcome messages\n` +
      `🔤 Word filters\n` +
      `📣 Group mentions\n\n` +
      `Type /help in your group to see all commands.`,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      `📋 **SuperBot Commands**\n\n` +
      `**🏆 Rank & XP**\n` +
      `/rank — Check your rank and XP\n` +
      `/leaderboard — Top 10 members\n\n` +
      `**⚔️ Raids**\n` +
      `/raid <url> — Start a raid (admin)\n` +
      `/joined — Join the active raid\n\n` +
      `**🛡️ Moderation** _(admin)_\n` +
      `/ban — Ban replied-to user\n` +
      `/mute — Mute replied-to user\n` +
      `/unban — Unban replied-to user\n` +
      `/addfilter <word> — Add word filter\n` +
      `/removefilter <word> — Remove filter\n` +
      `/filters — List active filters\n\n` +
      `**⚙️ Settings** _(admin)_\n` +
      `/settings — View all settings\n` +
      `/toggle <feature> — Enable/disable feature\n` +
      `/setwelcome <msg> — Set welcome message\n` +
      `/settoken <addr> <sym> — Register token\n` +
      `/setbuyalert <min$> — Enable buy alerts\n` +
      `/setvolume <threshold$> — Volume alerts\n` +
      `/addxfeed <handle> — Watch X account\n` +
      `/removexfeed <handle> — Unwatch X account\n` +
      `/xfeeds — List watched accounts\n` +
      `/auditlog — View recent admin actions\n\n` +
      `**📣 Mentions**\n` +
      `/mention <msg> — Mention all members (admin)\n` +
      `/optout — Stop receiving mentions\n` +
      `/optin — Resume receiving mentions\n\n` +
      `**🪙 Token**\n` +
      `/token — Show registered token info\n` +
      `/price — Live price, volume & market cap`,
      { parse_mode: "Markdown" }
    );
  });

  registerRankCommands(bot);
  registerWelcomeHandler(bot);
  registerWelcomeCommands(bot);
  registerModCommands(bot);
  registerRaidCommands(bot);
  registerTokenCommands(bot);
  registerTokenMetaCommands(bot);
  registerMentionCommands(bot);
  registerFilterCommands(bot);
  registerAdminCommands(bot);
  registerBuyAlertCommands(bot);
  registerXFeedCommands(bot);
  registerVolumeCommands(bot);

  bot.on("message:text", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;

    const groupId = ctx.chat.id;
    const text = ctx.message.text ?? "";

    await getOrCreateUser(ctx.from.id, ctx.from.username, ctx.from.first_name, ctx.from.last_name);

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, groupId));

    if (group?.spamFilterEnabled && isSpam(ctx)) {
      await deleteMessage(ctx);
      await muteUser(ctx, 60);
      try {
        await ctx.reply(`⚠️ @${ctx.from.username ?? ctx.from.first_name} is sending messages too fast and has been muted for 1 minute.`);
      } catch { /* ignore */ }
      return;
    }

    if (group?.linkGuardEnabled && containsLink(ctx)) {
      try {
        const member = await ctx.getChatMember(ctx.from.id);
        if (member.status === "member" || member.status === "restricted") {
          await deleteMessage(ctx);
          return;
        }
      } catch { /* ignore */ }
    }

    if (group?.rankEnabled) {
      const { rankUp, newRank } = await addXp(ctx.from.id, LIMITS.XP_PER_MESSAGE);
      if (rankUp) {
        const name = ctx.from.first_name ?? ctx.from.username ?? "User";
        try {
          await ctx.reply(`🎉 Congrats **${name}**! You've ranked up to **${newRank}**! 🏆`, { parse_mode: "Markdown" });
        } catch { /* ignore */ }
      }
    }

    if (text && (group?.spamFilterEnabled ?? true)) {
      const { matched, keyword } = await checkFilters(groupId, text);
      if (matched) {
        await deleteMessage(ctx);
        logger.info({ groupId, userId: ctx.from.id, keyword }, "Message deleted by filter");
      }
    }
  });

  bot.catch((err) => {
    const ctx = err.ctx;
    logger.error({ update: ctx.update.update_id }, `Error handling update`);
    if (err.error instanceof GrammyError) {
      logger.error({ error: err.error.message }, "GrammY error");
    } else if (err.error instanceof HttpError) {
      logger.error({ error: err.error.message }, "HTTP error");
    } else {
      logger.error({ error: err.error }, "Unknown error");
    }
  });

  return bot;
}
