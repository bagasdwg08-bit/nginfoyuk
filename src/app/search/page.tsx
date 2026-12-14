import React, { Suspense } from "react";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { SearchClientView } from "@/components/pages/SearchClientView";
import { NginfoyukLoadingScreen } from "@/components/ui/NginfoyukLoadingScreen";
import {
  SidebarAdSlot,
  TerpopulerWidget,
} from "@/components/widgets/SidebarWidgets";
import {
  CHANNELS,
  getSortedLatestArticles,
  getTerpopulerArticles,
  VIDEO_ITEMS,
} from "@/lib/news-service";

export default function SearchPage() {
  const articles = getSortedLatestArticles();
  const terpopuler = getTerpopulerArticles(5);
  const filterChannels = CHANNELS.filter((c) => !["indeks", "galeri", "video"].includes(c.slug));

  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-5">
        <div className="mb-4">
          <h1 className="text-2xl font-bold text-ink">Pencarian Berita Nginfoyuk</h1>
        </div>

        <div className="warta-main-grid">
          <Suspense fallback={<NginfoyukLoadingScreen fullscreen={false} label="Memuat pencarian…" />}>
            <SearchClientView
              allArticles={articles}
              allVideos={VIDEO_ITEMS}
              channels={filterChannels}
            />
          </Suspense>

          <aside className="space-y-5">
            <SidebarAdSlot sizeLabel="300x250" />
            <TerpopulerWidget articles={terpopuler} title="Terpopuler" />
          </aside>
        </div>
      </div>
    </div>
  );
}
