import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getRankForXp } from "../../config/limits";
import { logger } from "../../lib/logger";

export async function getOrCreateUser(telegramId: number, username?: string, firstName?: string, lastName?: string) {
  let [user] = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));
  if (!user) {
    [user] = await db.insert(usersTable).values({
      telegramId,
      username: username ?? null,
      firstName: firstName ?? null,
      lastName: lastName ?? null,
    }).returning();
  }
  return user;
}

export async function addXp(telegramId: number, amount: number): Promise<{ newXp: number; newRank: string; rankUp: boolean }> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));
  if (!user) return { newXp: 0, newRank: "Rookie", rankUp: false };

  const oldRank = user.rank;
  const newXp = user.xp + amount;
  const newRank = getRankForXp(newXp);
  const rankUp = newRank !== oldRank;

  await db.update(usersTable)
    .set({ xp: newXp, rank: newRank, messageCount: user.messageCount + 1 })
    .where(eq(usersTable.telegramId, telegramId));

  if (rankUp) {
    logger.info({ telegramId, oldRank, newRank }, "User ranked up");
  }

  return { newXp, newRank, rankUp };
}

export async function getLeaderboard(limit = 10) {
  return db.select().from(usersTable)
    .orderBy(usersTable.xp)
    .limit(limit);
}
