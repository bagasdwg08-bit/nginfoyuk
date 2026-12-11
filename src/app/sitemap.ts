import type { MetadataRoute } from "next";
import { ARTICLES } from "@/data/articles";
import { CHANNELS, TOPICS, TRENDING_TAGS } from "@/data/channels";
import { GALLERY_ALBUMS } from "@/data/media";

const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://nginfoyuk.vercel.app").replace(
  /\/$/,
  ""
);

const staticPaths = ["", "/indeks", "/video", "/galeri", "/activity", "/search"];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.6,
  }));

  const channelEntries: MetadataRoute.Sitemap = Array.from(
    new Set(
      CHANNELS.map((channel) => channel.href).filter((href) =>
        href.startsWith("/kanal/")
      )
    )
  ).map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const topicEntries: MetadataRoute.Sitemap = TOPICS.map((topic) => ({
    url: `${baseUrl}/topik/${topic.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const tagEntries: MetadataRoute.Sitemap = TRENDING_TAGS.map((tag) => ({
    url: `${baseUrl}/tag/${tag.slug}`,
    changeFrequency: "weekly",
    priority: 0.4,
  }));

  const galleryEntries: MetadataRoute.Sitemap = GALLERY_ALBUMS.map((album) => ({
    url: `${baseUrl}/galeri/${album.id}`,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const articleEntries: MetadataRoute.Sitemap = ARTICLES.map((article) => ({
    url: `${baseUrl}${article.url}`,
    lastModified: new Date(article.publishedAt),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    ...staticEntries,
    ...channelEntries,
    ...topicEntries,
    ...tagEntries,
    ...galleryEntries,
    ...articleEntries,
  ];
}
