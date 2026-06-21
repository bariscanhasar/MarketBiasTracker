"use client";

import { useState, useCallback } from "react";
import { BiasCard } from "./BiasCard";
import { NewsFeed } from "./NewsFeed";
import { TrumpMonitor } from "./TrumpMonitor";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, RefreshCw } from "lucide-react";

interface BiasItem {
  symbol: string;
  name: string;
  emoji: string;
  score: number;
  direction: "bullish" | "bearish" | "neutral";
  keyDrivers: string[];
  updatedAt: string | null;
  newsCount: number;
}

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
}

interface DashboardProps {
  initialBias: BiasItem[];
  initialNews: NewsItem[];
}

type Phase = "idle" | "collecting" | "analyzing" | "done" | "error";

const OVERALL_LABEL = (score: number) => {
  if (score > 1) return { label: "RISK-ON", color: "#00C896" };
  if (score < -1) return { label: "RISK-OFF", color: "#FF3E5E" };
  return { label: "NÖTR", color: "#FFAA00" };
};

export function Dashboard({ initialBias, initialNews }: DashboardProps) {
  const [bias, setBias] = useState(initialBias);
  const [news, setNews] = useState(initialNews);
  const [phase, setPhase] = useState<Phase>("idle");
  const [phaseMsg, setPhaseMsg] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setPhase("collecting");
    setPhaseMsg("Haberler toplanıyor...");
    try {
      const cr = await fetch("/api/collect", { method: "POST" });
      const cd = await cr.json();

      setPhase("analyzing");
      setPhaseMsg(`${cd.added ?? 0} yeni haber analiz ediliyor...`);

      const ar = await fetch("/api/analyze", { method: "POST" });
      const ad = await ar.json();

      const [br, nr] = await Promise.all([
        fetch("/api/bias"),
        fetch(
          selectedAsset
            ? `/api/news?asset=${selectedAsset}&limit=50`
            : "/api/news?limit=50"
        ),
      ]);

      setBias(await br.json().then((d) => d.bias));
      setNews(await nr.json().then((d) => d.news));

      setPhase("done");
      setPhaseMsg(`${ad.analyzed ?? 0} haber analiz edildi · ${cd.added ?? 0} yeni`);
      setTimeout(() => { setPhase("idle"); setPhaseMsg(""); }, 5000);
    } catch {
      setPhase("error");
      setPhaseMsg("Bağlantı hatası.");
      setTimeout(() => { setPhase("idle"); setPhaseMsg(""); }, 5000);
    }
  }, [selectedAsset]);

  const handleAssetClick = useCallback(async (symbol: string) => {
    const next = selectedAsset === symbol ? null : symbol;
    setSelectedAsset(next);
    const url = next ? `/api/news?asset=${next}&limit=50` : "/api/news?limit=50";
    const data = await fetch(url).then((r) => r.json());
    setNews(data.news ?? []);
  }, [selectedAsset]);

  const isLoading = phase === "collecting" || phase === "analyzing";
  const avgScore = bias.length
    ? bias.reduce((s, b) => s + b.score, 0) / bias.length
    : 0;
  const overall = OVERALL_LABEL(avgScore);
  const overallPct = ((avgScore + 5) / 10) * 100;

  return (
    <div className="min-h-screen" style={{ background: "#060A12" }}>
      {/* Top bar */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between px-6 py-3"
        style={{
          background: "rgba(6,10,18,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #0F1E30",
        }}
      >
        <div className="flex items-center gap-4">
          <span
            className="text-xs font-mono font-semibold tracking-[0.25em] uppercase"
            style={{ color: "#2A3D54" }}
          >
            Market Bias
          </span>
          <Separator
            orientation="vertical"
            className="h-4"
            style={{ background: "#162030" }}
          />
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-mono font-bold tracking-widest"
              style={{ color: overall.color, letterSpacing: "0.2em" }}
            >
              {overall.label}
            </span>
            <div
              className="h-px rounded-full overflow-hidden"
              style={{ width: 80, background: "#162030" }}
            >
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${overallPct}%`,
                  background: overall.color,
                  opacity: 0.6,
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {phaseMsg && (
            <span
              className="text-xs font-mono"
              style={{
                color:
                  phase === "error"
                    ? "#FF3E5E"
                    : phase === "done"
                      ? "#00C896"
                      : "#4A6480",
              }}
            >
              {phaseMsg}
            </span>
          )}
          <button
            onClick={refresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-semibold tracking-wider transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: "#0C1520",
              border: "1px solid #162030",
              color: "#4A6480",
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                (e.currentTarget as HTMLButtonElement).style.borderColor = "#1B72FF";
                (e.currentTarget as HTMLButtonElement).style.color = "#1B72FF";
              }
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "#162030";
              (e.currentTarget as HTMLButtonElement).style.color = "#4A6480";
            }}
          >
            {isLoading ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <RefreshCw size={12} />
            )}
            GÜNCELLE
          </button>
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
        {/* Asset grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {bias.map((b) => (
            <BiasCard
              key={b.symbol}
              {...b}
              active={selectedAsset === b.symbol}
              onClick={() => handleAssetClick(b.symbol)}
            />
          ))}
          {bias.length === 0 && (
            <div
              className="col-span-5 flex flex-col items-center justify-center py-24 gap-3"
              style={{ color: "#2A3D54" }}
            >
              <span className="text-4xl font-mono font-bold">—</span>
              <span className="text-xs font-mono tracking-widest uppercase">
                Veri yok · Güncelle butonuna bas
              </span>
            </div>
          )}
        </div>

        {/* Bottom tabs: News + Trump */}
        <div
          className="rounded-xl overflow-hidden"
          style={{ border: "1px solid #0F1E30", background: "#08101A" }}
        >
          <Tabs defaultValue="news">
            <div
              className="flex items-center justify-between px-4 pt-3 pb-0"
              style={{ borderBottom: "1px solid #0F1E30" }}
            >
              <TabsList
                className="h-8 p-0 gap-0 rounded-none border-0"
                style={{ background: "transparent" }}
              >
                <TabsTrigger
                  value="news"
                  className="h-8 px-4 rounded-none text-xs font-mono tracking-wider border-b-2 border-transparent data-[state=active]:border-[#1B72FF] data-[state=active]:text-white transition-all"
                  style={{ background: "transparent", color: "#2A3D54" }}
                >
                  HABERLER
                  {selectedAsset && (
                    <span
                      className="ml-1.5 text-xs font-bold"
                      style={{ color: "#1B72FF" }}
                    >
                      {selectedAsset}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="trump"
                  className="h-8 px-4 rounded-none text-xs font-mono tracking-wider border-b-2 border-transparent data-[state=active]:border-[#FF6B00] data-[state=active]:text-white transition-all"
                  style={{ background: "transparent", color: "#2A3D54" }}
                >
                  TRUMP
                  <span
                    className="ml-1.5 w-1.5 h-1.5 rounded-full animate-pulse inline-block"
                    style={{ background: "#FF6B00" }}
                  />
                </TabsTrigger>
              </TabsList>

              {selectedAsset && (
                <button
                  onClick={() => {
                    setSelectedAsset(null);
                    fetch("/api/news?limit=50")
                      .then((r) => r.json())
                      .then((d) => setNews(d.news ?? []));
                  }}
                  className="text-xs font-mono mb-2 transition-colors"
                  style={{ color: "#2A3D54" }}
                  onMouseEnter={(e) =>
                    ((e.target as HTMLElement).style.color = "#4A6480")
                  }
                  onMouseLeave={(e) =>
                    ((e.target as HTMLElement).style.color = "#2A3D54")
                  }
                >
                  ✕ filtre kaldır
                </button>
              )}
            </div>

            <TabsContent value="news" className="mt-0 px-2 py-2">
              <NewsFeed news={news} />
            </TabsContent>

            <TabsContent value="trump" className="mt-0 px-4 py-4">
              <TrumpMonitor />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
