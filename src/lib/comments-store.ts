import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { INITIAL_COMMENTS } from "@/data/media";
import { ArticleComment } from "@/types/news";

declare global {
  var __nginfoyukComments: ArticleComment[] | undefined;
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

export function getCommentsForArticle(articleId: string): ArticleComment[] {
  return getStore().filter((c) => c.articleId === articleId);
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
