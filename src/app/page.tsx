import { Dashboard } from "@/components/Dashboard";
import { getDb } from "@/lib/db";
import { TRACKED_ASSETS } from "@/lib/sources";

async function getBiasData() {
  const db = getDb();

  return TRACKED_ASSETS.map((asset) => {
    const latest = db
      .prepare(
        `SELECT score, direction, key_drivers, snapshot_at
         FROM bias_snapshots WHERE asset = ?
         ORDER BY snapshot_at DESC LIMIT 1`
      )
      .get(asset.symbol) as
      | { score: number; direction: string; key_drivers: string; snapshot_at: string }
      | undefined;

    const recentCount = (
      db
        .prepare(
          `SELECT COUNT(*) as cnt FROM analyses a
           JOIN news_items n ON a.news_id = n.id
           WHERE a.asset = ? AND n.published_at > datetime('now', '-8 hours')`
        )
        .get(asset.symbol) as { cnt: number }
    ).cnt;

    return {
      symbol: asset.symbol,
      name: asset.name,
      emoji: asset.emoji,
      score: latest?.score ?? 0,
      direction: (latest?.direction ?? "neutral") as "bullish" | "bearish" | "neutral",
      keyDrivers: latest ? JSON.parse(latest.key_drivers) : [],
      updatedAt: latest?.snapshot_at ?? null,
      newsCount: recentCount,
    };
  });
}

async function getRecentNews() {
  const db = getDb();
  return db
    .prepare(
      `SELECT n.id, n.source, n.title, n.summary, n.url, n.published_at,
              a.asset, a.direction, a.score, a.confidence, a.reasoning
       FROM news_items n
       LEFT JOIN analyses a ON a.news_id = n.id
       ORDER BY n.published_at DESC LIMIT 50`
    )
    .all();
}

export default async function Home() {
  const [bias, news] = await Promise.all([getBiasData(), getRecentNews()]);

  return (
    <Dashboard
      initialBias={bias}
      initialNews={news as Parameters<typeof Dashboard>[0]["initialNews"]}
    />
  );
}
