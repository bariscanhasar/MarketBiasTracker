"use client";

import { formatDistanceToNow } from "date-fns";

interface BiasCardProps {
  symbol: string;
  name: string;
  emoji: string;
  score: number;
  direction: "bullish" | "bearish" | "neutral";
  keyDrivers: string[];
  updatedAt: string | null;
  newsCount: number;
  onClick?: () => void;
  active?: boolean;
}

const DIR_LABEL = {
  bullish: "LONG",
  bearish: "SHORT",
  neutral: "WAIT",
};

const DIR_COLORS = {
  bullish: {
    text: "#00C896",
    ghost: "rgba(0,200,150,0.045)",
    border: "rgba(0,200,150,0.18)",
    bar: "#00C896",
    glow: "0 0 24px rgba(0,200,150,0.08)",
  },
  bearish: {
    text: "#FF3E5E",
    ghost: "rgba(255,62,94,0.045)",
    border: "rgba(255,62,94,0.18)",
    bar: "#FF3E5E",
    glow: "0 0 24px rgba(255,62,94,0.08)",
  },
  neutral: {
    text: "#FFAA00",
    ghost: "rgba(255,170,0,0.04)",
    border: "rgba(255,170,0,0.18)",
    bar: "#FFAA00",
    glow: "0 0 24px rgba(255,170,0,0.06)",
  },
};

export function BiasCard({
  symbol,
  name,
  emoji,
  score,
  direction,
  keyDrivers,
  updatedAt,
  newsCount,
  onClick,
  active,
}: BiasCardProps) {
  const c = DIR_COLORS[direction];
  const barPct = ((score + 5) / 10) * 100;
  const scoreStr = `${score >= 0 ? "+" : ""}${score.toFixed(1)}`;

  return (
    <button
      onClick={onClick}
      className="relative w-full text-left overflow-hidden rounded-xl transition-all duration-200 focus:outline-none"
      style={{
        background: "#0C1520",
        border: `1px solid ${active ? c.border : "#162030"}`,
        boxShadow: active ? c.glow : "none",
      }}
    >
      {/* Ghost watermark */}
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center pointer-events-none select-none font-bold tracking-tighter leading-none"
        style={{
          fontSize: "clamp(56px, 8vw, 80px)",
          color: c.text,
          opacity: active ? 0.07 : 0.04,
          fontFamily: "var(--font-geist-sans)",
          letterSpacing: "-0.04em",
          transition: "opacity 0.2s",
        }}
      >
        {DIR_LABEL[direction]}
      </span>

      <div className="relative z-10 p-4 flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">{emoji}</span>
            <span
              className="text-xs font-mono font-semibold tracking-widest"
              style={{ color: "#4A6480", letterSpacing: "0.12em" }}
            >
              {symbol}
            </span>
          </div>
          <span className="text-xs" style={{ color: "#2A3D54" }}>
            {name}
          </span>
        </div>

        {/* Score + Direction */}
        <div className="flex items-end justify-between gap-2">
          <span
            className="font-mono font-bold leading-none tracking-tight"
            style={{
              fontSize: "clamp(32px, 5vw, 44px)",
              color: c.text,
              letterSpacing: "-0.02em",
            }}
          >
            {scoreStr}
          </span>
          <span
            className="text-xs font-mono font-bold mb-1 tracking-widest"
            style={{ color: c.text, letterSpacing: "0.15em", opacity: 0.8 }}
          >
            {DIR_LABEL[direction]}
          </span>
        </div>

        {/* Score bar */}
        <div
          className="h-px w-full rounded-full overflow-hidden"
          style={{ background: "#162030" }}
        >
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${barPct}%`,
              background: c.bar,
              opacity: 0.7,
            }}
          />
        </div>

        {/* Key driver */}
        {keyDrivers[0] && (
          <p
            className="text-xs leading-snug line-clamp-2"
            style={{ color: "#4A6480" }}
          >
            {keyDrivers[0]}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-1">
          <span
            className="text-xs font-mono"
            style={{ color: "#2A3D54", letterSpacing: "0.04em" }}
          >
            {newsCount} haber
          </span>
          {updatedAt && (
            <span className="text-xs" style={{ color: "#2A3D54" }}>
              {formatDistanceToNow(new Date(updatedAt), { addSuffix: true })}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
