import { logger } from "../lib/logger";

export interface Tweet {
  id: string;
  text: string;
  authorId: string;
  authorUsername: string;
  createdAt: string;
  url: string;
}

const BEARER = process.env.TWITTER_BEARER_TOKEN ?? "";

async function getUserIds(handles: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!handles.length || !BEARER) return map;

  const usernames = handles.join(",");
  const res = await fetch(
    `https://api.twitter.com/2/users/by?usernames=${usernames}&user.fields=username`,
    { headers: { Authorization: `Bearer ${BEARER}` } }
  );
  if (!res.ok) {
    logger.warn({ status: res.status }, "Twitter users lookup failed");
    return map;
  }
  const json = (await res.json()) as { data?: { id: string; username: string }[] };
  for (const u of json.data ?? []) {
    map.set(u.username.toLowerCase(), u.id);
  }
  return map;
}

export async function fetchRecentTweets(handle: string, sinceId?: string): Promise<Tweet[]> {
  if (!BEARER) return [];

  const idMap = await getUserIds([handle]);
  const userId = idMap.get(handle.toLowerCase());
  if (!userId) {
    logger.warn({ handle }, "Could not resolve Twitter user ID");
    return [];
  }

  const params = new URLSearchParams({
    "tweet.fields": "created_at,author_id",
    "expansions": "author_id",
    "user.fields": "username",
    "max_results": "5",
    "exclude": "retweets,replies",
  });
  if (sinceId) params.set("since_id", sinceId);

  const res = await fetch(
    `https://api.twitter.com/2/users/${userId}/tweets?${params}`,
    { headers: { Authorization: `Bearer ${BEARER}` } }
  );

  if (!res.ok) {
    const body = await res.text();
    logger.warn({ status: res.status, body }, "Twitter timeline fetch failed");
    return [];
  }

  const json = (await res.json()) as {
    data?: { id: string; text: string; author_id: string; created_at: string }[];
    includes?: { users?: { id: string; username: string }[] };
  };

  const userById = new Map<string, string>();
  for (const u of json.includes?.users ?? []) {
    userById.set(u.id, u.username);
  }

  return (json.data ?? []).map((t) => ({
    id: t.id,
    text: t.text,
    authorId: t.author_id,
    authorUsername: userById.get(t.author_id) ?? handle,
    createdAt: t.created_at,
    url: `https://x.com/${userById.get(t.author_id) ?? handle}/status/${t.id}`,
  }));
}
