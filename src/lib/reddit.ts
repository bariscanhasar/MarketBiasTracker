/**
 * Reddit data collection via OAuth API.
 *
 * Requires environment variables:
 *   REDDIT_CLIENT_ID     — from https://www.reddit.com/prefs/apps (script app)
 *   REDDIT_CLIENT_SECRET — from the same app settings
 *
 * Without credentials, falls back to RSS feeds (no upvote data).
 */
import Parser from "rss-parser";
import { getDb } from "./db";
import { ASSET_KEYWORDS } from "./sources";

const TRUMP_KEYWORDS = [
  "trump", "tariff", "trade war", "white house", "executive order", "maga",
];

const SUBREDDITS = [
  { name: "wallstreetbets", minUpvotes: 150 },
  { name: "investing",      minUpvotes: 50  },
  { name: "gold",           minUpvotes: 15  },
  { name: "Bitcoin",        minUpvotes: 100 },
  { name: "ethereum",       minUpvotes: 50  },
  { name: "forex",          minUpvotes: 15  },
  { name: "stocks",         minUpvotes: 50  },
  { name: "Economics",      minUpvotes: 50  },
];

interface RedditPost {
  id: string;
  title: string;
  selftext: string;
  url: string;
  permalink: string;
  score: number;
  num_comments: number;
  created_utc: number;
  subreddit: string;
}

// ─── OAuth token cache ───────────────────────────────────────────────────────

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getOAuthToken(): Promise<string | null> {
  const clientId     = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (cachedToken && Date.now() < cachedToken.expiresAt - 300_000) {
    return cachedToken.token;
  }

  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent":   "MarketBiasTracker/1.0 (by /u/marketbiastracker)",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = await res.json() as { access_token: string; expires_in: number };

  cachedToken = {
    token:     data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cachedToken.token;
}

// ─── OAuth fetch (with upvotes) ──────────────────────────────────────────────

async function fetchSubredditOAuth(name: string, token: string, minUpvotes: number): Promise<RedditPost[]> {
  const res = await fetch(
    `https://oauth.reddit.com/r/${name}/hot.json?limit=25`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent":  "MarketBiasTracker/1.0 (by /u/marketbiastracker)",
      },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) return [];
  const json = await res.json() as { data: { children: Array<{ data: RedditPost }> } };
  return json.data.children
    .map((c) => c.data)
    .filter((p) => p.score >= minUpvotes);
}

// ─── RSS fallback (no upvotes) ───────────────────────────────────────────────

const rssParser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "MarketBiasTracker/1.0" },
});

async function fetchSubredditRSS(name: string): Promise<RedditPost[]> {
  try {
    const feed = await rssParser.parseURL(`https://www.reddit.com/r/${name}/hot.rss`);
    return feed.items.map((item) => ({
      id:          item.guid ?? item.link ?? "",
      title:       item.title ?? "",
      selftext:    item.contentSnippet ?? "",
      url:         item.link ?? "",
      permalink:   item.link ?? "",
      score:       0,
      num_comments: 0,
      created_utc: item.pubDate ? new Date(item.pubDate).getTime() / 1000 : Date.now() / 1000,
      subreddit:   name,
    }));
  } catch {
    return [];
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isRelevant(title: string, body: string): boolean {
  const text = `${title} ${body}`.toLowerCase();
  if (TRUMP_KEYWORDS.some((kw) => text.includes(kw))) return true;
  return Object.values(ASSET_KEYWORDS).some((kws) => kws.some((kw) => text.includes(kw)));
}

function isTrump(title: string, body: string): boolean {
  const text = `${title} ${body}`.toLowerCase();
  return TRUMP_KEYWORDS.some((kw) => text.includes(kw));
}

// ─── Main export ─────────────────────────────────────────────────────────────

export async function collectReddit(): Promise<{ added: number; skipped: number; mode: "oauth" | "rss" }> {
  const db    = getDb();
  const token = await getOAuthToken();
  const mode  = token ? "oauth" : "rss";

  const insert = db.prepare(`
    INSERT OR IGNORE INTO news_items
      (source, title, summary, url, published_at, upvotes, subreddit, is_trump)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let added   = 0;
  let skipped = 0;

  const results = await Promise.allSettled(
    SUBREDDITS.map(async ({ name, minUpvotes }) => {
      const posts = token
        ? await fetchSubredditOAuth(name, token, minUpvotes)
        : await fetchSubredditRSS(name);
      return { name, posts };
    })
  );

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    const { name, posts } = result.value;

    for (const post of posts) {
      if (!isRelevant(post.title, post.selftext)) { skipped++; continue; }

      const url       = post.permalink.startsWith("http") ? post.permalink : `https://reddit.com${post.permalink}`;
      const summary   = post.selftext?.slice(0, 400) || (post.score > 0 ? `${post.score} upvotes · ${post.num_comments} yorum` : "");
      const published = new Date(post.created_utc * 1000).toISOString();
      const trump     = isTrump(post.title, post.selftext) ? 1 : 0;

      const r = insert.run(`r/${name}`, post.title, summary, url, published, post.score, name, trump);
      if (r.changes > 0) added++;
      else skipped++;
    }
  }

  return { added, skipped, mode };
}
