import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { get as getBlob, put as putBlob } from "@vercel/blob";
import { Redis } from "@upstash/redis";
import { INITIAL_COMMENTS } from "@/data/media";
import {
  isCloudflareKVConfigured,
  isCloudflareR2Configured,
  readJsonFromKV,
  readJsonFromR2,
  writeJsonToKV,
  writeJsonToR2,
} from "@/lib/cloud-storage";
import { buildOrganicCommentsForArticle } from "@/lib/organic-seed";
import { Article, ArticleComment } from "@/types/news";

declare global {
  var __nginfoyukComments: ArticleComment[] | undefined;
  var __nginfoyukCommentsSyncedAt: number | undefined;
}

const COMMENTS_REDIS_KEY = "nginfoyuk:comments:v1";
const COMMENTS_BLOB_PATH = "cms/nginfoyuk-comments.json";
const COMMENTS_R2_KEY = "cms/nginfoyuk-comments.json";
const COMMENTS_KV_KEY = "nginfoyuk:comments:v1";
const COMMENTS_SYNC_TTL_MS = 15_000;

function getCommentsRedis(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function isCommentsBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function getCommentsPaths(): string[] {
  return [
    path.join(process.cwd(), ".data", "nginfoyuk-comments.json"),
    path.join(os.tmpdir(), "nginfoyuk-comments.json"),
  ];
}

function loadComments(): ArticleComment[] {
  for (const fp of getCommentsPaths()) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ fp)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ fp, "utf8"));
        if (Array.isArray(parsed)) return parsed as ArticleComment[];
      }
    } catch {
      // fall through
    }
  }
  return structuredClone(INITIAL_COMMENTS);
}

function persistComments(list: ArticleComment[]): void {
  const json = JSON.stringify(list, null, 2);
  for (const fp of getCommentsPaths()) {
    try {
      fs.mkdirSync(path.dirname(fp), { recursive: true });
      fs.writeFileSync(fp, json, "utf8");
      return;
    } catch {
      // fallback to /tmp
    }
  }
}

function getStore(): ArticleComment[] {
  if (!globalThis.__nginfoyukComments) {
    globalThis.__nginfoyukComments = loadComments();
  }
  return globalThis.__nginfoyukComments;
}

export async function syncCommentsFromCloud(options?: {
  force?: boolean;
}): Promise<ArticleComment[]> {
  const force = Boolean(options?.force);
  const now = performance.now();
  if (
    !force &&
    globalThis.__nginfoyukComments &&
    typeof globalThis.__nginfoyukCommentsSyncedAt === "number" &&
    now - globalThis.__nginfoyukCommentsSyncedAt < COMMENTS_SYNC_TTL_MS
  ) {
    return globalThis.__nginfoyukComments;
  }

  const redis = getCommentsRedis();
  if (redis) {
    try {
      const remote = await redis.get<ArticleComment[]>(COMMENTS_REDIS_KEY);
      if (Array.isArray(remote)) {
        globalThis.__nginfoyukComments = remote;
        globalThis.__nginfoyukCommentsSyncedAt = performance.now();
        return remote;
      }
      const seed = getStore();
      await redis.set(COMMENTS_REDIS_KEY, seed);
      globalThis.__nginfoyukCommentsSyncedAt = performance.now();
      return seed;
    } catch {
      return getStore();
    }
  }

  if (isCloudflareR2Configured()) {
    try {
      const remote = await readJsonFromR2<ArticleComment[]>(COMMENTS_R2_KEY);
      if (Array.isArray(remote)) {
        globalThis.__nginfoyukComments = remote;
        globalThis.__nginfoyukCommentsSyncedAt = performance.now();
        return remote;
      }
      const seed = getStore();
      await writeJsonToR2(COMMENTS_R2_KEY, seed);
      globalThis.__nginfoyukCommentsSyncedAt = performance.now();
      return seed;
    } catch {
      return getStore();
    }
  }

  if (isCloudflareKVConfigured()) {
    try {
      const remote = await readJsonFromKV<ArticleComment[]>(COMMENTS_KV_KEY);
      if (Array.isArray(remote)) {
        globalThis.__nginfoyukComments = remote;
        globalThis.__nginfoyukCommentsSyncedAt = performance.now();
        return remote;
      }
      const seed = getStore();
      await writeJsonToKV(COMMENTS_KV_KEY, seed);
      globalThis.__nginfoyukCommentsSyncedAt = performance.now();
      return seed;
    } catch {
      return getStore();
    }
  }

  if (isCommentsBlobConfigured()) {
    try {
      const result = await getBlob(COMMENTS_BLOB_PATH, {
        access: "private",
        useCache: false,
      });
      if (result && result.statusCode === 200 && result.stream) {
        const text = await new Response(result.stream).text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          globalThis.__nginfoyukComments = parsed as ArticleComment[];
          globalThis.__nginfoyukCommentsSyncedAt = performance.now();
          return globalThis.__nginfoyukComments;
        }
      }
    } catch {
      // fall through to seed
    }
    try {
      const seed = getStore();
      await putBlob(COMMENTS_BLOB_PATH, JSON.stringify(seed, null, 2), {
        access: "private",
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: "application/json",
      });
      globalThis.__nginfoyukCommentsSyncedAt = performance.now();
      return seed;
    } catch {
      return getStore();
    }
  }

  return getStore();
}

export async function persistCommentsToCloud(): Promise<void> {
  const list = getStore();
  globalThis.__nginfoyukCommentsSyncedAt = performance.now();
  const redis = getCommentsRedis();
  if (redis) {
    await redis.set(COMMENTS_REDIS_KEY, list);
    return;
  }
  if (isCloudflareR2Configured()) {
    await writeJsonToR2(COMMENTS_R2_KEY, list);
    return;
  }
  if (isCloudflareKVConfigured()) {
    await writeJsonToKV(COMMENTS_KV_KEY, list);
    return;
  }
  if (isCommentsBlobConfigured()) {
    await putBlob(COMMENTS_BLOB_PATH, JSON.stringify(list, null, 2), {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
    });
  }
}

export function getCommentsForArticle(articleId: string): ArticleComment[] {
  return getStore().filter((c) => c.articleId === articleId);
}

export function ensureOrganicCommentsForArticles(
  articles: Array<Pick<Article, "id" | "title" | "channelName" | "commentCount">>
): boolean {
  const store = getStore();
  let changed = false;
  for (const article of articles) {
    const hasAny = store.some((c) => c.articleId === article.id);
    if (!hasAny) {
      const generated = buildOrganicCommentsForArticle(
        article,
        article.commentCount > 0 ? Math.min(3, article.commentCount) : undefined
      );
      store.push(...generated);
      changed = true;
    }
  }
  if (changed) {
    if (store.length > 400) {
      store.length = 400;
    }
    persistComments(store);
  }
  return changed;
}

export function getAllComments(): ArticleComment[] {
  return [...getStore()];
}

export function getLatestCommentsWidget(limit = 4): ArticleComment[] {
  return getStore().slice(0, limit);
}

export function addCommentForArticle(input: {
  articleId: string;
  authorName: string;
  body: string;
  sticker?: string;
}): ArticleComment {
  const store = getStore();
  const trimmedName = input.authorName.trim() || "Pembaca Nginfoyuk";
  const parts = trimmedName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : trimmedName.slice(0, 2).toUpperCase();

  let hash = 0;
  for (let i = 0; i < trimmedName.length; i += 1) {
    hash = (hash * 31 + trimmedName.charCodeAt(i)) % 360;
  }

  const created: ArticleComment = {
    id: `cmt-${Date.now()}`,
    articleId: input.articleId,
    authorName: trimmedName,
    authorInitials: initials,
    avatarHue: hash,
    createdAtLabel: "Baru saja",
    body: input.body.trim(),
    sticker: input.sticker,
    likes: 0,
    dislikes: 0,
    replies: [],
  };
  store.unshift(created);
  if (store.length > 200) {
    store.length = 200;
  }
  persistComments(store);
  return created;
}

export function deleteCommentById(commentId: string): boolean {
  const store = getStore();
  const idx = store.findIndex((c) => c.id === commentId);
  if (idx < 0) return false;
  store.splice(idx, 1);
  persistComments(store);
  return true;
}

export function addModeratorReply(
  commentId: string,
  replyBody: string,
  moderatorName = "Redaksi Nginfoyuk"
): ArticleComment | null {
  const store = getStore();
  const target = store.find((c) => c.id === commentId);
  if (!target) return null;
  target.replies.push({
    id: `rep-${Date.now()}`,
    authorName: moderatorName,
    authorInitials: "RN",
    avatarHue: 220,
    createdAtLabel: "Baru saja",
    body: replyBody.trim().slice(0, 600),
    likes: 0,
  });
  persistComments(store);
  return target;
}
