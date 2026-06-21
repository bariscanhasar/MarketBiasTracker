"use client";

import { useState, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ExternalLink, RefreshCw, Loader2, Zap } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Analysis {
  asset: string;
  direction: "bullish" | "bearish" | "neutral";
  score: number;
  confidence: string;
  reasoning: string;
}

interface TrumpNewsItem {
  id: number;
  title: string;
  summary?: string;
  source: string;
  url?: string;
  published_at: string;
  analyses: Analysis[];
}

const DIR_COLOR: Record<string, string> = {
  bullish: "#00C896",
  bearish: "#FF3E5E",
  neutral: "#FFAA00",
};

const DIR_ARROW: Record<string, string> = {
  bullish: "↑",
  bearish: "↓",
  neutral: "→",
};

function ImpactBadge({ analysis }: { analysis: Analysis }) {
  const color = DIR_COLOR[analysis.direction];
  return (
    <span
      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-mono font-bold"
      style={{
        background: `${color}18`,
        color,
        border: `1px solid ${color}30`,
      }}
    >
      {DIR_ARROW[analysis.direction]}
      {analysis.asset}
    </span>
  );
}

function impactScore(analyses: Analysis[]): number {
  if (!analyses.length) return 0;
  return Math.max(...analyses.map((a) => Math.abs(a.score)));
}

function ImpactMeter({ score }: { score: number }) {
  const color =
    score >= 4 ? "#FF3E5E" : score >= 2 ? "#FFAA00" : "#4A6480";
  const label =
    score >= 4 ? "YÜKSEK ETKİ" : score >= 2 ? "ORTA ETKİ" : "DÜŞÜK ETKİ";
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className="block w-1 h-3 rounded-sm"
            style={{
              background: i <= score ? color : "#162030",
            }}
          />
        ))}
      </div>
      <span className="text-xs font-mono" style={{ color }}>
        {label}
      </span>
    </div>
  );
}

export function TrumpMonitor() {
  const [news, setNews] = useState<TrumpNewsItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Collect fresh news first
      await fetch("/api/collect", { method: "POST" });

      // Analyze unprocessed Trump news
      setAnalyzing(true);
      await fetch("/api/trump", { method: "POST" });
      setAnalyzing(false);

      // Fetch results
      const data = await fetch("/api/trump").then((r) => r.json());
      setNews(data.news ?? []);
      setLoaded(true);
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  }, []);

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div
          className="text-xs font-mono tracking-widest uppercase"
          style={{ color: "#2A3D54" }}
        >
          Trump İzleme Paneli
        </div>
        <p className="text-xs text-center max-w-xs" style={{ color: "#2A3D54" }}>
          Trump açıklamalarını ve ilgili haberleri çekip piyasa etkisini analiz eder.
        </p>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-mono font-semibold transition-all disabled:opacity-40"
          style={{
            background: "#FF6B0015",
            border: "1px solid #FF6B0040",
            color: "#FF6B00",
          }}
        >
          {loading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Zap size={14} />
          )}
          {analyzing ? "Analiz ediliyor..." : loading ? "Yükleniyor..." : "Trump İzlemeyi Başlat"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-mono" style={{ color: "#2A3D54" }}>
          {news.length} Trump haberi
        </span>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs font-mono transition-colors disabled:opacity-40"
          style={{ color: "#FF6B00" }}
        >
          {loading ? (
            <Loader2 size={11} className="animate-spin" />
          ) : (
            <RefreshCw size={11} />
          )}
          {analyzing ? "Analiz..." : "Yenile"}
        </button>
      </div>

      {news.length === 0 ? (
        <div
          className="text-center py-12 text-xs font-mono"
          style={{ color: "#2A3D54" }}
        >
          Trump haberi bulunamadı
        </div>
      ) : (
        <ScrollArea className="h-[560px]">
          <div className="space-y-2 pr-2">
            {news.map((item) => {
              const impact = impactScore(item.analyses);
              const topAnalyses = item.analyses.slice(0, 5);

              return (
                <div
                  key={item.id}
                  className="rounded-xl p-4 space-y-3 transition-colors"
                  style={{
                    background: "#0C1520",
                    border: impact >= 4
                      ? "1px solid rgba(255,62,94,0.2)"
                      : impact >= 2
                        ? "1px solid rgba(255,107,0,0.15)"
                        : "1px solid #162030",
                  }}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-mono font-bold px-2 py-0.5 rounded"
                        style={{
                          background: "#FF6B0015",
                          color: "#FF6B00",
                          border: "1px solid #FF6B0030",
                        }}
                      >
                        TRUMP
                      </span>
                      <span className="text-xs" style={{ color: "#2A3D54" }}>
                        {item.source}
                      </span>
                    </div>
                    <span
                      className="text-xs font-mono shrink-0"
                      style={{ color: "#2A3D54" }}
                    >
                      {formatDistanceToNow(new Date(item.published_at), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>

                  {/* Title */}
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-1.5 group"
                    >
                      <span
                        className="text-sm leading-snug group-hover:text-white transition-colors font-medium"
                        style={{ color: "#C5D3E8" }}
                      >
                        {item.title}
                      </span>
                      <ExternalLink
                        size={11}
                        className="shrink-0 mt-0.5 opacity-0 group-hover:opacity-40 transition-opacity"
                        style={{ color: "#C5D3E8" }}
                      />
                    </a>
                  ) : (
                    <p
                      className="text-sm leading-snug font-medium"
                      style={{ color: "#C5D3E8" }}
                    >
                      {item.title}
                    </p>
                  )}

                  {/* Impact */}
                  {topAnalyses.length > 0 && (
                    <div className="space-y-2">
                      <ImpactMeter score={impact} />

                      {/* Asset badges */}
                      <div className="flex flex-wrap gap-1.5">
                        {topAnalyses.map((a, i) => (
                          <ImpactBadge key={i} analysis={a} />
                        ))}
                      </div>

                      {/* Top reasoning */}
                      {topAnalyses[0]?.reasoning && (
                        <p
                          className="text-xs italic leading-snug"
                          style={{ color: "#3A506B" }}
                        >
                          {topAnalyses[0].reasoning}
                        </p>
                      )}
                    </div>
                  )}

                  {item.analyses.length === 0 && (
                    <p className="text-xs" style={{ color: "#2A3D54" }}>
                      Analiz bekleniyor...
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
