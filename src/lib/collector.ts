import Parser from "rss-parser";
import { getDb } from "./db";
import { RSS_SOURCES, ASSET_KEYWORDS } from "./sources";

const parser = new Parser({
  timeout: 10000,
  headers: {
    "User-Agent": "Mozilla/5.0 (compatible; NewsAggregator/1.0)",
  },
});

const TRUMP_KEYWORDS = [
  "trump", "donald trump", "president trump", "white house",
  "tariff", "trade war", "mar-a-lago", "truth social",
  "maga", "executive order", "trump administration",
];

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

export async function collectNews(): Promise<{ added: number; skipped: number }> {
  const db = getDb();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO news_items (source, title, summary, url, published_at, is_trump)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  let added = 0;
  let skipped = 0;

  const results = await Promise.allSettled(
    RSS_SOURCES.map(async (source) => {
      try {
        const feed = await parser.parseURL(source.url);
        return { source: source.name, items: feed.items };
      } catch {
        return { source: source.name, items: [] };
      }
    })
  );

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    const { source, items } = result.value;

    for (const item of items) {
      const title = item.title ?? "";
      const summary = item.contentSnippet ?? item.summary ?? "";
      const url = item.link ?? item.guid ?? "";
      const rawDate = item.pubDate ?? item.isoDate ?? null;
      const published = rawDate
        ? new Date(rawDate).toISOString()
        : new Date().toISOString();

      if (!title || !url) continue;
      if (!isRelevant(title, summary)) {
        skipped++;
        continue;
      }

      const trump = isTrump(title, summary) ? 1 : 0;
      const r = insert.run(source, title, summary, url, published, trump);
      if (r.changes > 0) added++;
      else skipped++;
    }
  }

  return { added, skipped };
}
