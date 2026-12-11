import { NextRequest, NextResponse } from "next/server";
import { CHANNELS, TRENDING_TAGS } from "@/data/channels";
import { getSortedLatestArticles } from "@/lib/news-service";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 120).toLowerCase();

  if (!q) {
    return NextResponse.json({
      tags: TRENDING_TAGS.slice(0, 6),
      channels: CHANNELS.slice(0, 5),
      articles: getSortedLatestArticles().slice(0, 4).map((a) => ({
        id: a.id,
        title: a.title,
        channelName: a.channelName,
        url: a.url,
        relativeTime: a.relativeTime,
      })),
    });
  }

  const matchedArticles = getSortedLatestArticles()
    .filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.channelName.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
    )
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      title: a.title,
      channelName: a.channelName,
      url: a.url,
      relativeTime: a.relativeTime,
    }));

  const matchedTags = TRENDING_TAGS.filter((t) =>
    t.label.toLowerCase().includes(q)
  ).slice(0, 4);

  const matchedChannels = CHANNELS.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
  ).slice(0, 3);

  return NextResponse.json({
    tags: matchedTags,
    channels: matchedChannels,
    articles: matchedArticles,
  });
}
