import { NextResponse } from "next/server";
import { analyzeUnprocessedNews } from "@/lib/analyzer";

export async function POST() {
  try {
    const analyzed = await analyzeUnprocessedNews();
    return NextResponse.json({ success: true, analyzed });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: String(err) },
      { status: 500 }
    );
  }
}
