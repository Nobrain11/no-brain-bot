import { Bot } from "grammy";
import { db, filterRulesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { isAdmin } from "../../config/permissions";

export function registerFilterCommands(bot: Bot) {
  bot.command("addfilter", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const keyword = ctx.message?.text?.replace("/addfilter", "").trim();
    if (!keyword) {
      await ctx.reply("Usage: /addfilter <word_or_phrase>");
      return;
    }
    await db.insert(filterRulesTable).values({
      groupTelegramId: ctx.chat.id,
      keyword,
      action: "delete",
    });
    await ctx.reply(`✅ Filter added: "${keyword}"`);
  });

  bot.command("removefilter", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const keyword = ctx.message?.text?.replace("/removefilter", "").trim();
    if (!keyword) {
      await ctx.reply("Usage: /removefilter <word_or_phrase>");
      return;
    }
    await db.delete(filterRulesTable).where(
      and(
        eq(filterRulesTable.groupTelegramId, ctx.chat.id),
        eq(filterRulesTable.keyword, keyword)
      )
    );
    await ctx.reply(`✅ Filter removed: "${keyword}"`);
  });

  bot.command("filters", async (ctx) => {
    if (!ctx.from || ctx.chat.type === "private") return;
    if (!await isAdmin(ctx)) {
      await ctx.reply("⛔ Admins only.");
      return;
    }
    const rules = await db.select().from(filterRulesTable)
      .where(eq(filterRulesTable.groupTelegramId, ctx.chat.id));
    if (!rules.length) {
      await ctx.reply("No filters set.");
      return;
    }
    const list = rules.map((r, i) => `${i + 1}. \`${r.keyword}\``).join("\n");
    await ctx.reply(`🚫 **Active Filters:**\n\n${list}`, { parse_mode: "Markdown" });
  });
}

export async function checkFilters(groupId: number, text: string): Promise<{ matched: boolean; keyword: string | null }> {
  const rules = await db.select().from(filterRulesTable)
    .where(and(eq(filterRulesTable.groupTelegramId, groupId), eq(filterRulesTable.isActive, true)));

  for (const rule of rules) {
    if (rule.isRegex) {
      try {
        const re = new RegExp(rule.keyword, "i");
        if (re.test(text)) return { matched: true, keyword: rule.keyword };
      } catch { continue; }
    } else {
      if (text.toLowerCase().includes(rule.keyword.toLowerCase())) {
        return { matched: true, keyword: rule.keyword };
      }
    }
  }
  return { matched: false, keyword: null };
}
