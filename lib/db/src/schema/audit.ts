import { pgTable, text, serial, timestamp, bigint, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  groupTelegramId: bigint("group_telegram_id", { mode: "number" }).notNull(),
  actorTelegramId: bigint("actor_telegram_id", { mode: "number" }),
  actorUsername: text("actor_username"),
  action: text("action").notNull(),
  target: text("target"),
  details: jsonb("details").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogsTable).omit({ id: true, createdAt: true });
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogsTable.$inferSelect;
