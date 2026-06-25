import { pgTable, text, serial, timestamp, bigint, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const groupsTable = pgTable("groups", {
  id: serial("id").primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).notNull().unique(),
  title: text("title"),
  tokenAddress: text("token_address"),
  tokenSymbol: text("token_symbol"),
  tokenName: text("token_name"),
  tokenLogoUrl: text("token_logo_url"),
  xFeedEnabled: boolean("x_feed_enabled").notNull().default(false),
  xFeedAccounts: text("x_feed_accounts").array().notNull().default([]),
  buyAlertEnabled: boolean("buy_alert_enabled").notNull().default(false),
  buyAlertMinAmount: text("buy_alert_min_amount").notNull().default("0"),
  volumeAlertEnabled: boolean("volume_alert_enabled").notNull().default(false),
  volumeThreshold: text("volume_threshold").notNull().default("0"),
  welcomeEnabled: boolean("welcome_enabled").notNull().default(true),
  welcomeMessage: text("welcome_message"),
  captchaEnabled: boolean("captcha_enabled").notNull().default(false),
  spamFilterEnabled: boolean("spam_filter_enabled").notNull().default(true),
  linkGuardEnabled: boolean("link_guard_enabled").notNull().default(false),
  raidEnabled: boolean("raid_enabled").notNull().default(false),
  raidCooldownMinutes: text("raid_cooldown_minutes").notNull().default("60"),
  rankEnabled: boolean("rank_enabled").notNull().default(true),
  mentionEnabled: boolean("mention_enabled").notNull().default(true),
  featureFlags: jsonb("feature_flags").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGroupSchema = createInsertSchema(groupsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGroup = z.infer<typeof insertGroupSchema>;
export type Group = typeof groupsTable.$inferSelect;
