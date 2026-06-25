import { Context } from "grammy";

const URL_PATTERN = /https?:\/\/[^\s]+|t\.me\/[^\s]+|@[a-zA-Z0-9_]{5,}/gi;

export function containsLink(ctx: Context): boolean {
  const text = ctx.message?.text ?? ctx.message?.caption ?? "";
  return URL_PATTERN.test(text);
}
