"use client";

import { useState, useMemo } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ExternalLink } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface NewsItem {
  id: number;
  source: string;
  title: string;
  summary?: string;
  url?: string;
  published_at: string;
  asset?: string;
  direction?: "bullish" | "bearish" | "neutral";
  score?: number;
  confidence?: "high" | "medium" | "low";
  reasoning?: string;
  upvotes?: number;
  subreddit?: string;
}

const DIR_DOT: Record<string, string> = {
  bullish: "#00C896",
  bearish: "#FF3E5E",
  neutral: "#FFAA00",
};

const CONF_OPACITY: Record<string, number> = {
  high: 1,
  medium: 0.6,
  low: 0.35,
};

type SourceFilter = "all" | "rss" | "reddit";
type SentimentFilter = "all" | "bullish" | "bearish" | "neutral";

interface FilterPillProps {
  label: string;
  active: boolean;
  color?: string;
  onClick: () => void;
}

function FilterPill({ label, active, color, onClick }: FilterPillProps) {
  return (
    <button
      onClick={onClick}
      className="text-xs font-mono px-2.5 py-1 rounded-md transition-all duration-150"
      style={{
        background: active ? (color ? `${color}20` : "#162030") : "transparent",
        border: `1px solid ${active ? (color ?? "#3A506B") : "#162030"}`,
        color: active ? (color ?? "#C5D3E8") : "#2A3D54",
      }}
    >
      {label}
    </button>
  );
}

export function NewsFeed({ news }: { news: NewsItem[] }) {
  const [source, setSource] = useState<SourceFilter>("all");
  const [sentiment, setSentiment] = useState<SentimentFilter>("all");

  const filtered = useMemo(() => {
    return news.filter((item) => {
      if (source === "reddit" && !item.subreddit) return false;
      if (source === "rss" && item.subreddit) return false;
      if (sentiment !== "all" && item.direction !== sentiment) return false;
      return true;
    });
  }, [news, source, sentiment]);

  // Unique sources for display
  const sourceCounts = useMemo(() => ({
    rss: news.filter((n) => !n.subreddit).length,
    reddit: news.filter((n) => !!n.subreddit).length,
  }), [news]);

  return (
    <div className="space-y-2">
      {/* Filter bar */}
      <div className="flex items-center gap-4 flex-wrap">
        {/* Source filters */}
        <div className="flex items-center gap-1.5">
          <FilterPill label="Tümü" active={source === "all"} onClick={() => setSource("all")} />
          <FilterPill
            label={`RSS ${sourceCounts.rss > 0 ? `· ${sourceCounts.rss}` : ""}`}
            active={source === "rss"}
            onClick={() => setSource("rss")}
          />
          <FilterPill
            label={`Reddit ${sourceCounts.reddit > 0 ? `· ${sourceCounts.reddit}` : ""}`}
            active={source === "reddit"}
            color="#FF6314"
            onClick={() => setSource("reddit")}
          />
        </div>

        <div className="w-px h-4" style={{ background: "#162030" }} />

        {/* Sentiment filters */}
        <div className="flex items-center gap-1.5">
          <FilterPill label="Tümü" active={sentiment === "all"} onClick={() => setSentiment("all")} />
          <FilterPill label="Bullish" active={sentiment === "bullish"} color="#00C896" onClick={() => setSentiment("bullish")} />
          <FilterPill label="Bearish" active={sentiment === "bearish"} color="#FF3E5E" onClick={() => setSentiment("bearish")} />
          <FilterPill label="Nötr" active={sentiment === "neutral"} color="#FFAA00" onClick={() => setSentiment("neutral")} />
        </div>

        {filtered.length !== news.length && (
          <span className="text-xs font-mono ml-auto" style={{ color: "#2A3D54" }}>
            {filtered.length} / {news.length}
          </span>
        )}
      </div>

      {/* Feed */}
      {filtered.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center h-32 gap-2"
          style={{ color: "#2A3D54" }}
        >
          <span className="text-2xl">—</span>
          <span className="text-xs font-mono tracking-wider">
            {news.length === 0 ? "HABERLERİ TOPLA" : "FİLTREYE UYAN HABER YOK"}
          </span>
        </div>
      ) : (
        <ScrollArea className="h-[520px]">
          <div className="space-y-px pr-2">
            {filtered.map((item, i) => {
              const dotColor = item.direction ? DIR_DOT[item.direction] : "#2A3D54";
              const confOpacity = item.confidence ? CONF_OPACITY[item.confidence] ?? 1 : 0.4;

              return (
                <div
                  key={`${item.id}-${item.asset}-${i}`}
                  className="group flex gap-3 px-3 py-3 rounded-lg transition-colors duration-150"
                  style={{ background: "transparent" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#0C1520")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  {/* Sentiment dot */}
                  <div className="flex-shrink-0 mt-1.5">
                    <span
                      className="block w-1.5 h-1.5 rounded-full"
                      style={{
                        background: dotColor,
                        opacity: item.direction ? confOpacity : 0.2,
                        boxShadow: item.direction ? `0 0 6px ${dotColor}` : "none",
                      }}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap" style={{ color: "#2A3D54" }}>
                      {item.subreddit ? (
                        <span className="text-xs font-mono font-semibold" style={{ color: "#FF6314" }}>
                          r/{item.subreddit}
                        </span>
                      ) : (
                        <span className="text-xs font-mono uppercase tracking-wider">
                          {item.source}
                        </span>
                      )}
                      {item.asset && (
                        <span
                          className="text-xs font-mono font-semibold tracking-widest"
                          style={{ color: dotColor, opacity: confOpacity }}
                        >
                          {item.asset}
                        </span>
                      )}
                    </div>

                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-1 group/link"
                      >
                        <span
                          className="text-sm leading-snug line-clamp-2 group-hover/link:text-white transition-colors"
                          style={{ color: "#8BA3BF" }}
                        >
                          {item.title}
                        </span>
                        <ExternalLink
                          size={10}
                          className="shrink-0 mt-1 opacity-0 group-hover/link:opacity-40 transition-opacity"
                          style={{ color: "#8BA3BF" }}
                        />
                      </a>
                    ) : (
                      <p className="text-sm leading-snug line-clamp-2" style={{ color: "#8BA3BF" }}>
                        {item.title}
                      </p>
                    )}

                    {item.reasoning && (
                      <p className="text-xs mt-1 leading-snug line-clamp-1 italic" style={{ color: "#3A506B" }}>
                        {item.reasoning}
                      </p>
                    )}
                  </div>

                  <span className="shrink-0 text-xs mt-0.5 tabular-nums" style={{ color: "#2A3D54" }}>
                    {formatDistanceToNow(new Date(item.published_at), { addSuffix: false })}
                  </span>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
