import { ARTICLES, COLUMNISTS } from "@/data/articles";
import { CHANNEL_MAP, CHANNELS, TOPICS } from "@/data/channels";
import {
  EVENT_ITEMS,
  GALLERY_ALBUMS,
  KOMIK_ITEMS,
  PODCAST_EPISODES,
  SHORT_CLIPS,
  STORE_PRODUCTS,
  VIDEO_ITEMS,
} from "@/data/media";
import {
  GOLD_TICKER,
  LIVE_MATCHES,
  LIVING_CITIES,
  NEWS_UPDATE_ISSUES,
  TRAFFIC_INCIDENTS,
} from "@/data/widgets";
import { Article } from "@/types/news";

export function slugifyTag(tag: string): string {
  return tag
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function getSortedLatestArticles(): Article[] {
  return [...ARTICLES].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export function getHeadlineArticles(limit = 7): Article[] {
  const headlines = getSortedLatestArticles().filter((a) => a.isHeadline);
  if (headlines.length >= limit) return headlines.slice(0, limit);
  const rest = getSortedLatestArticles().filter((a) => !a.isHeadline);
  return [...headlines, ...rest].slice(0, limit);
}

export function getSorotanArticles(limit = 5): Article[] {
  const list = getSortedLatestArticles().filter((a) => a.isSorotan);
  if (list.length >= limit) return list.slice(0, limit);
  const ids = new Set(list.map((a) => a.id));
  const extra = getSortedLatestArticles().filter((a) => !ids.has(a.id));
  return [...list, ...extra].slice(0, limit);
}

export function getTerpopulerArticles(limit = 5, channelSlug?: string): Article[] {
  const pool = channelSlug
    ? ARTICLES.filter((a) => matchesChannel(a, channelSlug))
    : ARTICLES;
  const source = pool.length >= 3 ? pool : ARTICLES;
  return [...source].sort((a, b) => b.views - a.views).slice(0, limit);
}

export function getMostCommentedArticles(limit = 5): Article[] {
  return [...ARTICLES]
    .sort((a, b) => b.commentCount - a.commentCount || b.views - a.views)
    .slice(0, limit);
}

export function matchesChannel(article: Article, channelSlug: string): boolean {
  const normalized = channelSlug.toLowerCase();
  if (normalized === "all" || normalized === "news") {
    if (normalized === "all") return true;
    return ["nasional", "global", "megapolitan", "regional", "news"].includes(
      article.channelSlug
    );
  }
  if (normalized === "nusaraya") {
    return ["regional", "nasional"].includes(article.channelSlug);
  }
  if (normalized === "entertainment") {
    return article.channelSlug === "hype";
  }
  if (normalized === "health") {
    return article.channelSlug === "lifestyle";
  }
  return article.channelSlug === normalized;
}

export function getArticlesByChannel(
  channelSlug: string,
  page = 1,
  pageSize = 10,
  dateFilter?: string
): { items: Article[]; total: number; totalPages: number } {
  let filtered = getSortedLatestArticles().filter((a) =>
    matchesChannel(a, channelSlug)
  );
  if (filtered.length === 0) {
    filtered = getSortedLatestArticles().slice(0, 8);
  }
  if (dateFilter) {
    const byDate = filtered.filter((a) => a.publishedAt.startsWith(dateFilter));
    if (byDate.length > 0) filtered = byDate;
  }
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total,
    totalPages,
  };
}

export function getArticlesByTag(tagSlug: string): {
  tagLabel: string;
  items: Article[];
} {
  const normalized = tagSlug.toLowerCase();
  const matched = getSortedLatestArticles().filter((a) =>
    a.tags.some((t) => slugifyTag(t) === normalized || t.toLowerCase().includes(normalized.replace(/-/g, " ")))
  );
  let label = tagSlug.replace(/-/g, " ");
  for (const a of matched) {
    const exact = a.tags.find((t) => slugifyTag(t) === normalized);
    if (exact) {
      label = exact;
      break;
    }
  }
  return { tagLabel: label, items: matched };
}

export function getArticlesByTopic(topicSlug: string) {
  const topic = TOPICS.find((t) => t.slug === topicSlug) ?? TOPICS[0];
  const matched = getSortedLatestArticles().filter((a) => a.topicSlug === topic.slug);
  return {
    topic,
    items: matched.length > 0 ? matched : getSortedLatestArticles().slice(0, 4),
  };
}

export function getArticleByIdOrSlug(id: string, slug?: string): Article | undefined {
  return (
    ARTICLES.find((a) => a.id === id) ??
    (slug ? ARTICLES.find((a) => a.slug === slug) : undefined)
  );
}

export function getRelatedArticles(article: Article, limit = 4): Article[] {
  const sameChannelOrTopic = getSortedLatestArticles().filter(
    (a) =>
      a.id !== article.id &&
      (a.channelSlug === article.channelSlug ||
        (article.topicSlug && a.topicSlug === article.topicSlug) ||
        a.tags.some((t) => article.tags.includes(t)))
  );
  if (sameChannelOrTopic.length >= limit) {
    return sameChannelOrTopic.slice(0, limit);
  }
  const ids = new Set([article.id, ...sameChannelOrTopic.map((a) => a.id)]);
  const fallback = getSortedLatestArticles().filter((a) => !ids.has(a.id));
  return [...sameChannelOrTopic, ...fallback].slice(0, limit);
}

export function searchContent(params: {
  q?: string;
  type?: string;
  sort?: string;
  kanal?: string;
  page?: number;
  pageSize?: number;
}) {
  const q = (params.q ?? "").trim().toLowerCase();
  const type = (params.type ?? "all").toLowerCase();
  const sort = (params.sort ?? "score").toLowerCase();
  const kanal = (params.kanal ?? "all").toLowerCase();
  const pageSize = params.pageSize ?? 8;
  const page = Math.max(1, params.page ?? 1);

  const scoredArticles = ARTICLES.map((article) => {
    let score = 0;
    if (!q) {
      score = 10;
    } else {
      if (article.title.toLowerCase().includes(q)) score += 50;
      if (article.excerpt.toLowerCase().includes(q)) score += 20;
      if (article.channelName.toLowerCase().includes(q)) score += 15;
      if (article.tags.some((t) => t.toLowerCase().includes(q))) score += 25;
      if (
        article.pages.some((p) =>
          p.some((b) => b.text.toLowerCase().includes(q))
        )
      ) {
        score += 10;
      }
    }
    return { article, score };
  }).filter(({ article, score }) => {
    if (score <= 0) return false;
    if (kanal !== "all" && !matchesChannel(article, kanal)) return false;
    return true;
  });

  if (sort === "latest") {
    scoredArticles.sort(
      (a, b) =>
        new Date(b.article.publishedAt).getTime() -
        new Date(a.article.publishedAt).getTime()
    );
  } else {
    scoredArticles.sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.article.publishedAt).getTime() -
          new Date(a.article.publishedAt).getTime()
    );
  }

  const matchedVideos = VIDEO_ITEMS.filter((v) => {
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.summary.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q)
    );
  });

  const articleResults =
    type === "video" ? [] : scoredArticles.map((item) => item.article);
  const videoResults = type === "article" ? [] : matchedVideos;

  const totalArticles = articleResults.length;
  const totalPages = Math.max(1, Math.ceil(totalArticles / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    query: params.q ?? "",
    articles: articleResults.slice(start, start + pageSize),
    videos: videoResults,
    totalArticles,
    totalVideos: videoResults.length,
    totalAll: totalArticles + videoResults.length,
    page: safePage,
    totalPages,
  };
}

export function getIndeksArticles(params: {
  type?: string;
  site?: string;
  date?: string;
  page?: number;
  pageSize?: number;
}) {
  const type = (params.type ?? "berita").toLowerCase();
  const site = (params.site ?? "all").toLowerCase();
  const date = params.date ?? "";
  const pageSize = params.pageSize ?? 12;
  const page = Math.max(1, params.page ?? 1);

  let pool = getSortedLatestArticles();
  if (site !== "all") {
    pool = pool.filter((a) => matchesChannel(a, site));
  }
  if (date) {
    const dated = pool.filter((a) => a.publishedAt.startsWith(date));
    if (dated.length > 0) pool = dated;
  }

  if (type === "headline") {
    pool = pool.filter((a) => a.isHeadline);
  } else if (type === "terpopuler") {
    pool = [...pool].sort((a, b) => b.views - a.views);
  } else if (type === "sorotan") {
    pool = pool.filter((a) => a.isSorotan || a.isKilas || a.isHoaxCheck);
  }

  const total = pool.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: pool.slice(start, start + pageSize),
    total,
    page: safePage,
    totalPages,
  };
}

export function getLivingAssistancePayload(citySlug = "jakarta") {
  const city =
    LIVING_CITIES.find((c) => c.slug === citySlug.toLowerCase()) ??
    LIVING_CITIES[0];
  return {
    city,
    cities: LIVING_CITIES,
    gold: GOLD_TICKER,
    matches: LIVE_MATCHES,
    incidents: TRAFFIC_INCIDENTS,
    briefs: NEWS_UPDATE_ISSUES,
  };
}

export {
  CHANNEL_MAP,
  CHANNELS,
  COLUMNISTS,
  EVENT_ITEMS,
  GALLERY_ALBUMS,
  KOMIK_ITEMS,
  PODCAST_EPISODES,
  SHORT_CLIPS,
  STORE_PRODUCTS,
  TOPICS,
  VIDEO_ITEMS,
};
