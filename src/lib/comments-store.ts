import { INITIAL_COMMENTS } from "@/data/media";
import { ArticleComment } from "@/types/news";

const commentsStore: ArticleComment[] = structuredClone(INITIAL_COMMENTS);

export function getCommentsForArticle(articleId: string): ArticleComment[] {
  return commentsStore.filter((c) => c.articleId === articleId);
}

export function getLatestCommentsWidget(limit = 4): ArticleComment[] {
  return commentsStore.slice(0, limit);
}

export function addCommentForArticle(input: {
  articleId: string;
  authorName: string;
  body: string;
  sticker?: string;
}): ArticleComment {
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
  commentsStore.unshift(created);
  if (commentsStore.length > 200) {
    commentsStore.length = 200;
  }
  return created;
}
