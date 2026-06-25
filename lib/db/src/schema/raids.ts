import { pgTable, text, serial, timestamp, bigint, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const raidsTable = pgTable("raids", {
  id: serial("id").primaryKey(),
  groupTelegramId: bigint("group_telegram_id", { mode: "number" }).notNull(),
  targetUrl: text("target_url").notNull(),
  targetType: text("target_type").notNull().default("tweet"),
  participantCount: integer("participant_count").notNull().default(0),
  rewardXp: integer("reward_xp").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const raidParticipantsTable = pgTable("raid_participants", {
  id: serial("id").primaryKey(),
  raidId: integer("raid_id").notNull(),
  userTelegramId: bigint("user_telegram_id", { mode: "number" }).notNull(),
  proofUrl: text("proof_url"),
  verified: boolean("verified").notNull().default(false),
  xpAwarded: boolean("xp_awarded").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRaidSchema = createInsertSchema(raidsTable).omit({ id: true, createdAt: true });
export type InsertRaid = z.infer<typeof insertRaidSchema>;
export type Raid = typeof raidsTable.$inferSelect;
export type RaidParticipant = typeof raidParticipantsTable.$inferSelect;
