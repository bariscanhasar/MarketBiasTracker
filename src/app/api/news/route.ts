import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const asset = req.nextUrl.searchParams.get("asset");
    const limit = Math.min(
      parseInt(req.nextUrl.searchParams.get("limit") ?? "30"),
      100
    );

    let rows;
    if (asset) {
      rows = db
        .prepare(
          `SELECT n.id, n.source, n.title, n.summary, n.url, n.published_at,
                  n.upvotes, n.subreddit,
                  a.asset, a.direction, a.score, a.confidence, a.reasoning
           FROM news_items n
           JOIN analyses a ON a.news_id = n.id
           WHERE a.asset = ?
           ORDER BY n.published_at DESC LIMIT ?`
        )
        .all(asset, limit);
    } else {
      rows = db
        .prepare(
          `SELECT n.id, n.source, n.title, n.summary, n.url, n.published_at,
                  n.upvotes, n.subreddit,
                  a.asset, a.direction, a.score, a.confidence, a.reasoning
           FROM news_items n
           LEFT JOIN analyses a ON a.news_id = n.id
           ORDER BY n.published_at DESC LIMIT ?`
        )
        .all(limit);
    }

    return NextResponse.json({ news: rows });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
