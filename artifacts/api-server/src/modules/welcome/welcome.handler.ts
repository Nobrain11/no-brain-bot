import { Bot } from "grammy";
import { db, groupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrCreateUser } from "../rank/xp.service";
import { logger } from "../../lib/logger";

export function registerWelcomeHandler(bot: Bot) {
  bot.on("message:new_chat_members", async (ctx) => {
    const groupId = ctx.chat.id;
    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.telegramId, groupId));

    for (const member of ctx.message.new_chat_members) {
      if (member.is_bot) continue;
      await getOrCreateUser(member.id, member.username, member.first_name, member.last_name);

      const name = member.first_name ?? member.username ?? "there";

      if (group?.captchaEnabled) {
        logger.info({ groupId, userId: member.id }, "Captcha required for new member");
        await ctx.reply(
          `👋 Welcome, **${name}**!\n\n` +
          `Please prove you're human: what is 2 + 3?\n` +
          `Reply with just the number within 60 seconds.`,
          { parse_mode: "Markdown" }
        );
        continue;
      }

      const welcomeMsg = group?.welcomeMessage
        ? group.welcomeMessage.replace("{name}", name).replace("{group}", ctx.chat.title ?? "this group")
        : `👋 Welcome to the group, **${name}**! 🎉\n\nPlease read the rules and enjoy your stay.`;

      await ctx.reply(welcomeMsg, { parse_mode: "Markdown" });
    }
  });
}

export function registerWelcomeCommands(bot: Bot) {
  bot.command("setwelcome", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    try {
      const member = await ctx.getChatMember(ctx.from.id);
      if (member.status !== "administrator" && member.status !== "creator") {
        await ctx.reply("⛔ Only admins can set the welcome message.");
        return;
      }
    } catch { return; }

    const text = ctx.message?.text?.replace("/setwelcome", "").trim();
    if (!text) {
      await ctx.reply("Usage: /setwelcome <message>\nUse {name} for the user's name and {group} for the group name.");
      return;
    }

    await db.insert(groupsTable)
      .values({ telegramId: ctx.chat.id, welcomeMessage: text })
      .onConflictDoUpdate({ target: groupsTable.telegramId, set: { welcomeMessage: text } });

    await ctx.reply("✅ Welcome message updated!");
  });
}
