import { Context } from "grammy";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../../lib/logger";

export async function deleteMessage(ctx: Context): Promise<void> {
  try {
    if (ctx.message?.message_id) {
      await ctx.deleteMessage();
    }
  } catch (e) {
    logger.warn({ error: e }, "Failed to delete message");
  }
}

export async function muteUser(ctx: Context, seconds = 300): Promise<void> {
  if (!ctx.from || !ctx.chat) return;
  try {
    await ctx.api.restrictChatMember(ctx.chat.id, ctx.from.id, {
      can_send_messages: false,
      can_send_audios: false,
      can_send_documents: false,
      can_send_photos: false,
      can_send_videos: false,
      can_send_video_notes: false,
      can_send_voice_notes: false,
      can_send_polls: false,
      can_send_other_messages: false,
      can_add_web_page_previews: false,
      can_change_info: false,
      can_invite_users: false,
      can_pin_messages: false,
      can_manage_topics: false,
    }, { until_date: Math.floor(Date.now() / 1000) + seconds });
    logger.info({ userId: ctx.from.id, groupId: ctx.chat.id, seconds }, "User muted");
  } catch (e) {
    logger.warn({ error: e }, "Failed to mute user");
  }
}

export async function banUser(ctx: Context, userId: number): Promise<void> {
  if (!ctx.chat) return;
  try {
    await ctx.banChatMember(userId);
    await db.update(usersTable).set({ isBanned: true }).where(eq(usersTable.telegramId, userId));
    logger.info({ userId, groupId: ctx.chat.id }, "User banned");
  } catch (e) {
    logger.warn({ error: e }, "Failed to ban user");
  }
}
