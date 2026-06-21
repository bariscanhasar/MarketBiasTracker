import Anthropic from "@anthropic-ai/sdk";
import { getDb } from "./db";
import { TRACKED_ASSETS, ASSET_KEYWORDS, type AssetSymbol } from "./sources";

const client = new Anthropic();

interface NewsItem {
  id: number;
  title: string;
  summary: string;
  source: string;
  published_at: string;
}

interface AssetAnalysis {
  asset: AssetSymbol;
  direction: "bullish" | "bearish" | "neutral";
  score: number;
  confidence: "high" | "medium" | "low";
  reasoning: string;
}

interface AnalysisResult {
  assets: AssetAnalysis[];
}

function getRelevantAssets(title: string, summary: string): AssetSymbol[] {
  const text = `${title} ${summary}`.toLowerCase();
  return TRACKED_ASSETS.map((a) => a.symbol).filter((symbol) =>
    ASSET_KEYWORDS[symbol].some((kw) => text.includes(kw))
  ) as AssetSymbol[];
}

export async function analyzeUnprocessedNews(): Promise<number> {
  const db = getDb();
  const unanalyzed = db
    .prepare(
      `SELECT id, title, summary, source, published_at
       FROM news_items WHERE analyzed = 0
       ORDER BY published_at DESC LIMIT 12`
    )
    .all() as NewsItem[];

  if (unanalyzed.length === 0) return 0;

  const insertAnalysis = db.prepare(`
    INSERT INTO analyses (news_id, asset, direction, score, confidence, reasoning)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const markAnalyzed = db.prepare(
    `UPDATE news_items SET analyzed = 1 WHERE id = ?`
  );

  const newsText = unanalyzed
    .map(
      (n) =>
        `[${n.id}] ${n.source} | ${n.published_at}\nTitle: ${n.title}\n${n.summary ? `Summary: ${n.summary}` : ""}`
    )
    .join("\n\n---\n\n");

  const prompt = `You are a financial markets analyst specializing in short-term day trading sentiment.

Analyze the following news items and determine their impact on these assets:
- XAUUSD (Gold)
- DXY (Dollar Index)
- EURUSD (Euro/Dollar)
- XAGUSD (Silver)
- USOIL (Crude Oil)
- NQ (NASDAQ 100 Futures)
- ES (S&P 500 E-mini Futures)
- ETH (Ethereum)
- BTC (Bitcoin)

Rules:
- Only include assets DIRECTLY affected by the news
- score: integer -5 to +5 (asset price going UP perspective)
- confidence: "high"=directly about asset, "medium"=indirect, "low"=speculative
- reasoning: max 15 words
- Skip news irrelevant to all assets
- Risk-on news (strong economy, low fear) = bullish NQ/ES/ETH, bearish XAUUSD/DXY
- Risk-off news (war, recession, fear) = bullish XAUUSD/DXY, bearish NQ/ES/ETH

News items:
${newsText}`;

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096,
      tools: [
        {
          name: "record_analyses",
          description: "Record sentiment analyses for financial news items",
          input_schema: {
            type: "object" as const,
            properties: {
              analyses: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    news_id: { type: "number" },
                    asset: { type: "string", enum: ["XAUUSD", "DXY", "EURUSD", "XAGUSD", "USOIL", "NQ", "ES", "ETH", "BTC"] },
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
    if (!toolUse || toolUse.type !== "tool_use") throw new Error("No tool use in response");

    const result = toolUse.input as { analyses: Array<{
      news_id: number;
      asset: string;
      direction: string;
      score: number;
      confidence: string;
      reasoning: string;
    }> };
    const analyses = result.analyses ?? [];

    const insertMany = db.transaction(() => {
      for (const a of analyses) {
        insertAnalysis.run(
          a.news_id,
          a.asset,
          a.direction,
          a.score,
          a.confidence,
          a.reasoning
        );
      }
      for (const n of unanalyzed) {
        markAnalyzed.run(n.id);
      }
    });

    insertMany();
    await updateBiasSnapshots();
    return unanalyzed.length;
  } catch (err) {
    console.error("Analysis error:", err);
    return 0;
  }
}

export async function updateBiasSnapshots(): Promise<void> {
  const db = getDb();

  const cutoff = new Date();
  cutoff.setHours(cutoff.getHours() - 8);

  const insertSnapshot = db.prepare(`
    INSERT INTO bias_snapshots (asset, score, direction, key_drivers)
    VALUES (?, ?, ?, ?)
  `);

  for (const asset of TRACKED_ASSETS) {
    const rows = db
      .prepare(
        `SELECT a.score, a.confidence, a.reasoning, n.title, n.upvotes, n.subreddit
         FROM analyses a
         JOIN news_items n ON a.news_id = n.id
         WHERE a.asset = ? AND n.published_at > ?
         ORDER BY n.published_at DESC LIMIT 15`
      )
      .all(asset.symbol, cutoff.toISOString()) as Array<{
      score: number;
      confidence: string;
      reasoning: string;
      title: string;
      upvotes: number;
      subreddit: string | null;
    }>;

    if (rows.length === 0) continue;

    const confWeights: Record<string, number> = { high: 1.5, medium: 1.0, low: 0.5 };
    let totalWeight = 0;
    let weightedSum = 0;

    for (const r of rows) {
      const confW = confWeights[r.confidence] ?? 1.0;
      // Reddit: log10(comments+1) as engagement proxy, RSS: 1.0
      // Reddit posts also get a base 1.3x crowd sentiment bonus
      const upvoteW = r.subreddit
        ? 1.3 * (r.upvotes > 0 ? Math.log10(r.upvotes + 1) : 1.0)
        : 1.0;
      const w = confW * upvoteW;
      weightedSum += r.score * w;
      totalWeight += w;
    }

    const weightedScore = weightedSum / totalWeight;
    const direction =
      weightedScore > 0.5 ? "bullish" : weightedScore < -0.5 ? "bearish" : "neutral";

    // Top drivers: sort by weight descending, take top 3
    const sorted = [...rows].sort((a, b) => {
      const wA = (confWeights[a.confidence] ?? 1) * (a.subreddit && a.upvotes > 0 ? Math.log10(a.upvotes + 1) : 1);
      const wB = (confWeights[b.confidence] ?? 1) * (b.subreddit && b.upvotes > 0 ? Math.log10(b.upvotes + 1) : 1);
      return wB - wA;
    });

    const topDrivers = sorted
      .slice(0, 3)
      .map((r) => {
        const prefix = r.subreddit ? `r/${r.subreddit}: ` : "";
        return prefix + (r.reasoning ?? r.title);
      })
      .filter(Boolean);

    insertSnapshot.run(asset.symbol, weightedScore, direction, JSON.stringify(topDrivers));
  }
}
