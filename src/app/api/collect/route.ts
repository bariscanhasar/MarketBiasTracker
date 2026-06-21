import { NextResponse } from "next/server";
import { collectNews } from "@/lib/collector";
import { collectReddit } from "@/lib/reddit";

export async function POST() {
  try {
    const [rss, reddit] = await Promise.all([collectNews(), collectReddit()]);
    return NextResponse.json({
      success: true,
      added: rss.added + reddit.added,
      skipped: rss.skipped + reddit.skipped,
      rss: rss.added,
      reddit: reddit.added,
      redditMode: reddit.mode, // "oauth" | "rss"
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
