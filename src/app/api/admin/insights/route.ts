import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { syncCmsFromCloud } from "@/lib/cms-store";
import { getAllComments } from "@/lib/comments-store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const snap = await syncCmsFromCloud();
  const allComments = getAllComments();

  const commentsByArticle = new Map<string, number>();
  for (const c of allComments) {
    commentsByArticle.set(c.articleId, (commentsByArticle.get(c.articleId) ?? 0) + 1);
  }

  const items = snap.articles.map((a) => {
    const views = Math.max(0, a.views ?? 0);
    const likes = Math.max(0, a.likes ?? 0);
    const comments = Math.max(a.commentCount ?? 0, commentsByArticle.get(a.id) ?? 0);
    const engagementRate = views > 0 ? ((likes + comments) / views) * 100 : 0;

    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      url: a.url,
      channelSlug: a.channelSlug,
      channelName: a.channelName,
      authorName: a.author.name,
      publishedAt: a.publishedAt,
      publishedLabel: a.publishedLabel,
      isHeadline: Boolean(a.isHeadline),
      isSorotan: Boolean(a.isSorotan),
      isKilas: Boolean(a.isKilas),
      isHoaxCheck: Boolean(a.isHoaxCheck),
      views,
      likes,
      comments,
      engagementRate: Number(engagementRate.toFixed(2)),
    };
  });

  const totals = items.reduce(
    (acc, item) => {
      acc.articles += 1;
      acc.views += item.views;
      acc.likes += item.likes;
      acc.comments += item.comments;
      return acc;
    },
    { articles: 0, views: 0, likes: 0, comments: 0 }
  );

  return NextResponse.json(
    {
      totals,
      channels: snap.channels,
      items,
      updatedAt: snap.updatedAt,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
