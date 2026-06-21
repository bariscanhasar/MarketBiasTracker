import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { TRACKED_ASSETS } from "@/lib/sources";

export async function GET() {
  try {
    const db = getDb();

    const biasData = TRACKED_ASSETS.map((asset) => {
      const latest = db
        .prepare(
          `SELECT score, direction, key_drivers, snapshot_at
           FROM bias_snapshots WHERE asset = ?
           ORDER BY snapshot_at DESC LIMIT 1`
        )
        .get(asset.symbol) as
        | {
            score: number;
            direction: string;
            key_drivers: string;
            snapshot_at: string;
          }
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
        direction: latest?.direction ?? "neutral",
        keyDrivers: latest ? JSON.parse(latest.key_drivers) : [],
        updatedAt: latest?.snapshot_at ?? null,
        newsCount: recentCount,
      };
    });

    return NextResponse.json({ bias: biasData });
  } catch (err) {
    return NextResponse.json(
      { error: String(err) },
      { status: 500 }
    );
  }
}
