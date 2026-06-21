import Parser from "rss-parser";
import { getDb } from "./db";
import { ASSET_KEYWORDS } from "./sources";

const TRUMP_KEYWORDS = [
  "trump", "tariff", "trade war", "white house", "executive order", "maga",
];

const SUBREDDITS = [
  "wallstreetbets",
  "investing",
  "gold",
  "Bitcoin",
  "ethereum",
  "forex",
  "stocks",
  "Economics",
];

const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "MarketBiasTracker/1.0" },
  customFields: {
    item: [["media:thumbnail", "thumbnail"]],
  },
});

function isRelevant(title: string, summary: string): boolean {
  const text = `${title} ${summary}`.toLowerCase();
  if (TRUMP_KEYWORDS.some((kw) => text.includes(kw))) return true;
  return Object.values(ASSET_KEYWORDS).some((keywords) =>
    keywords.some((kw) => text.includes(kw))
  );
}

function isTrump(title: string, summary: string): boolean {
  const text = `${title} ${summary}`.toLowerCase();
  return TRUMP_KEYWORDS.some((kw) => text.includes(kw));
}


export async function collectReddit(): Promise<{ added: number; skipped: number }> {
  const db = getDb();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO news_items
      (source, title, summary, url, published_at, upvotes, subreddit, is_trump)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let added = 0;
  let skipped = 0;

  const results = await Promise.allSettled(
    SUBREDDITS.map(async (name) => {
      try {
        const feed = await parser.parseURL(
          `https://www.reddit.com/r/${name}/hot.rss`
        );
        return { name, items: feed.items };
      } catch {
        return { name, items: [] };
      }
    })
  );

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    const { name, items } = result.value;

    for (const item of items) {
      const title = item.title ?? "";
      const summary = item.contentSnippet?.slice(0, 400) ?? "";
      const url = item.link ?? item.guid ?? "";
      const rawDate = item.pubDate ?? item.isoDate ?? null;
      const published = rawDate ? new Date(rawDate).toISOString() : new Date().toISOString();

      if (!title || !url) continue;
      if (!isRelevant(title, summary)) { skipped++; continue; }

      const trump = isTrump(title, summary) ? 1 : 0;
      const r = insert.run(`r/${name}`, title, summary, url, published, 0, name, trump);
      if (r.changes > 0) added++;
      else skipped++;
    }
  }

  return { added, skipped };
}
