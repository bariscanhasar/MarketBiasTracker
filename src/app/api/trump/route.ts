import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface TrumpNews {
  id: number;
  title: string;
  summary: string;
  source: string;
  url: string;
  published_at: string;
}

export async function GET() {
  const db = getDb();
  const news = db
    .prepare(
      `SELECT id, title, summary, source, url, published_at
       FROM news_items
       WHERE is_trump = 1
       ORDER BY published_at DESC LIMIT 30`
    )
    .all() as TrumpNews[];

  // Attach existing analyses
  const withAnalyses = news.map((n) => {
    const analyses = db
      .prepare(
        `SELECT asset, direction, score, confidence, reasoning
         FROM analyses WHERE news_id = ?`
      )
      .all(n.id) as Array<{
      asset: string;
      direction: string;
      score: number;
      confidence: string;
      reasoning: string;
    }>;
    return { ...n, analyses };
  });

  return NextResponse.json({ news: withAnalyses });
}

export async function POST() {
  const db = getDb();

  // Get unanalyzed Trump news
  const unanalyzed = db
    .prepare(
      `SELECT id, title, summary, source, published_at
       FROM news_items
       WHERE is_trump = 1 AND analyzed = 0
       ORDER BY published_at DESC LIMIT 10`
    )
    .all() as TrumpNews[];

  if (unanalyzed.length === 0) {
    return NextResponse.json({ success: true, analyzed: 0 });
  }

  const newsText = unanalyzed
    .map(
      (n) =>
        `[${n.id}] ${n.source} | ${n.published_at}\n${n.title}\n${n.summary ?? ""}`
    )
    .join("\n\n---\n\n");

  const prompt = `You are a financial markets analyst specializing in Trump's market impact.

Trump statements and news about Trump directly move markets. Analyze each item below and determine market impact.

Assets to analyze: XAUUSD (Gold), DXY (Dollar Index), EURUSD, XAGUSD (Silver), USOIL (Crude Oil), NQ (NASDAQ Futures), ES (S&P 500 Futures), ETH (Ethereum), BTC (Bitcoin)

Trump market impact rules:
- Tariffs/trade war → DXY bullish short-term, NQ/ES bearish, EURUSD bearish
- Fed pressure (rate cuts) → DXY bearish, XAUUSD bullish, NQ/ES short-term bullish
- Geopolitical aggression → XAUUSD bullish, BTC/ETH volatile, NQ bearish
- Deregulation/pro-business → NQ/ES bullish, BTC bullish (crypto-friendly)
- Strong dollar policy → DXY bullish, XAUUSD bearish
- War/conflict escalation → XAUUSD bullish, USOIL bullish, risk assets bearish
- Sanctions/embargoes → USOIL volatile, DXY bullish

score: integer -5 to +5
reasoning: max 12 words, focus on the specific mechanism

Trump news:
${newsText}`;

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096,
      tools: [
        {
          name: "record_trump_analyses",
          description: "Record market impact analyses for Trump-related news",
          input_schema: {
            type: "object" as const,
            properties: {
              analyses: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    news_id: { type: "number" },
                    asset: {
                      type: "string",
                      enum: ["XAUUSD", "DXY", "EURUSD", "XAGUSD", "USOIL", "NQ", "ES", "ETH", "BTC"],
                    },
                    direction: { type: "string", enum: ["bullish", "bearish", "neutral"] },
                    score: { type: "number" },
                    confidence: { type: "string", enum: ["high", "medium", "low"] },
                    reasoning: { type: "string" },
                  },
                  required: ["news_id", "asset", "direction", "score", "confidence", "reasoning"],
                },
              },
            },
            required: ["analyses"],
          },
        },
      ],
      tool_choice: { type: "any" as const },
      messages: [{ role: "user", content: prompt }],
    });

    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      return NextResponse.json({ success: false, error: "No tool use response" });
    }

    const result = toolUse.input as {
      analyses: Array<{
        news_id: number;
        asset: string;
        direction: string;
        score: number;
        confidence: string;
        reasoning: string;
      }>;
    };

    const insertAnalysis = db.prepare(`
      INSERT OR IGNORE INTO analyses (news_id, asset, direction, score, confidence, reasoning)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const markAnalyzed = db.prepare(`UPDATE news_items SET analyzed = 1 WHERE id = ?`);

    db.transaction(() => {
      for (const a of result.analyses) {
        insertAnalysis.run(a.news_id, a.asset, a.direction, a.score, a.confidence, a.reasoning);
      }
      for (const n of unanalyzed) {
        markAnalyzed.run(n.id);
      }
    })();

    return NextResponse.json({ success: true, analyzed: unanalyzed.length });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
