import { Context } from "grammy";
import { LIMITS } from "../../config/limits";
import { logger } from "../../lib/logger";

const userMessageTimestamps: Map<string, number[]> = new Map();

export function isSpam(ctx: Context): boolean {
  if (!ctx.from || !ctx.chat) return false;
  const key = `${ctx.chat.id}:${ctx.from.id}`;
  const now = Date.now();
  const windowMs = 60_000;

  const timestamps = userMessageTimestamps.get(key) ?? [];
  const recent = timestamps.filter((t) => now - t < windowMs);
  recent.push(now);
  userMessageTimestamps.set(key, recent);

  if (recent.length > LIMITS.SPAM_MAX_MESSAGES_PER_MINUTE) {
    logger.warn({ userId: ctx.from.id, groupId: ctx.chat.id, count: recent.length }, "Spam detected");
    return true;
  }
  return false;
}
