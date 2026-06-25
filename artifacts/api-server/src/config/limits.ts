export const LIMITS = {
  RAID_COOLDOWN_MINUTES: 60,
  RAID_DURATION_MINUTES: 30,
  RAID_REWARD_XP: 50,
  XP_PER_MESSAGE: 1,
  XP_PER_RAID: 50,
  XP_PER_MENTION: 5,
  SPAM_MAX_MESSAGES_PER_MINUTE: 10,
  MENTION_MAX_PER_MESSAGE: 5,
  CAPTCHA_TIMEOUT_SECONDS: 60,
  FILTER_MAX_RULES: 100,
};

export const RANKS = [
  { name: "Rookie", minXp: 0 },
  { name: "Member", minXp: 100 },
  { name: "Active", minXp: 500 },
  { name: "Veteran", minXp: 1500 },
  { name: "Elite", minXp: 5000 },
  { name: "Legend", minXp: 15000 },
];

export function getRankForXp(xp: number): string {
  let rank = RANKS[0].name;
  for (const r of RANKS) {
    if (xp >= r.minXp) rank = r.name;
    else break;
  }
  return rank;
}
