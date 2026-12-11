import { NextResponse } from "next/server";
import { getMostCommentedArticles } from "@/lib/news-service";

export async function GET() {
  return NextResponse.json({
    items: getMostCommentedArticles(5),
  });
}
