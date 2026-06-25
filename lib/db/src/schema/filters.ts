import { pgTable, text, serial, timestamp, bigint, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const filterRulesTable = pgTable("filter_rules", {
  id: serial("id").primaryKey(),
  groupTelegramId: bigint("group_telegram_id", { mode: "number" }).notNull(),
  keyword: text("keyword").notNull(),
  action: text("action").notNull().default("delete"),
  isRegex: boolean("is_regex").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const filterExemptionsTable = pgTable("filter_exemptions", {
  id: serial("id").primaryKey(),
  groupTelegramId: bigint("group_telegram_id", { mode: "number" }).notNull(),
  userTelegramId: bigint("user_telegram_id", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFilterRuleSchema = createInsertSchema(filterRulesTable).omit({ id: true, createdAt: true });
export type InsertFilterRule = z.infer<typeof insertFilterRuleSchema>;
export type FilterRule = typeof filterRulesTable.$inferSelect;
