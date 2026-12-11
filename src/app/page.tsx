import React from "react";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { TrendingBar } from "@/components/home/TrendingBar";
import { HeroSlider } from "@/components/home/HeroSlider";
import { LivingAssistanceBar } from "@/components/widgets/LivingAssistanceBar";
import {
  BeritaTerkiniPaginated,
  EventStoreSection,
  KilasHoaxSection,
  KlipTrendingSlider,
  KolomSection,
  KomikVideoPodcastSection,
  NewsUpdateSlider,
  RecommendationSection,
  SorotanSection,
} from "@/components/home/HomeSections";
import {
  HarianPremiumCard,
  LatestCommentsWidget,
  MostCommentedWidget,
  SidebarAdSlot,
  TerpopulerWidget,
  TopikPilihanWidget,
} from "@/components/widgets/SidebarWidgets";
import { getLatestCommentsWidget } from "@/lib/comments-store";
import {
  COLUMNISTS,
  EVENT_ITEMS,
  getArticlesByChannel,
  getHeadlineArticles,
  getLivingAssistancePayload,
  getMostCommentedArticles,
  getSortedLatestArticles,
  getSorotanArticles,
  getTerpopulerArticles,
  KOMIK_ITEMS,
  PODCAST_EPISODES,
  SHORT_CLIPS,
  STORE_PRODUCTS,
  TOPICS,
  VIDEO_ITEMS,
} from "@/lib/news-service";

export default function HomePage() {
  const living = getLivingAssistancePayload("jakarta");
  const headlines = getHeadlineArticles(7);
  const sorotan = getSorotanArticles(5);
  const terpopuler = getTerpopulerArticles(5);
  const mostCommented = getMostCommentedArticles(4);
  const latestComments = getLatestCommentsWidget(3);
  const latestAll = getSortedLatestArticles();
  const kolomArticles = getArticlesByChannel("kolom", 1, 3).items;
  const kilasArticles = latestAll.filter((a) => a.isKilas).slice(0, 3);
  const hoaxArticles = latestAll.filter((a) => a.isHoaxCheck).slice(0, 3);
  const recommendedMinat = latestAll
    .filter((a) => a.recommendedGroup === "minat" || a.recommendedGroup === "untukmu")
    .slice(0, 4);

  return (
    <div className="bg-paper text-ink">
      <BillboardAd showPromoStrip />
      <TrendingBar />

      <div className="warta-container py-5">
        <div className="warta-main-grid">
          <div className="min-w-0">
            <LivingAssistanceBar
              initialCity={living.city}
              cities={living.cities}
              gold={living.gold}
              matches={living.matches}
              incidents={living.incidents}
            />

            <HeroSlider headlines={headlines} />
            <SorotanSection articles={sorotan} />
            <KlipTrendingSlider clips={SHORT_CLIPS} />
            <NewsUpdateSlider issues={living.briefs} />
            <KolomSection articles={kolomArticles} columnists={COLUMNISTS} />
            <RecommendationSection
              articles={recommendedMinat}
              title="Rekomendasi Berdasarkan Minat"
              badgeLabel="Dipilih untuk Anda"
            />
            <KilasHoaxSection
              kilasArticles={kilasArticles}
              hoaxArticles={hoaxArticles}
            />
            <KomikVideoPodcastSection
              komik={KOMIK_ITEMS}
              videos={VIDEO_ITEMS}
              podcasts={PODCAST_EPISODES}
            />
            <BeritaTerkiniPaginated articles={latestAll} />
          </div>

          <aside aria-label="Sidebar Informasi dan Populer" className="space-y-5 lg:sticky lg:top-[104px] lg:self-start">
            <SidebarAdSlot sizeLabel="300x250" />
            <TerpopulerWidget articles={terpopuler} title="Terpopuler" />
            <HarianPremiumCard />
            <TopikPilihanWidget topics={TOPICS} />
            <SidebarAdSlot sizeLabel="300x600" tall />
            <MostCommentedWidget articles={mostCommented} />
            <LatestCommentsWidget comments={latestComments} />
          </aside>
        </div>

        <div className="mt-8 border-t border-rule pt-8">
          <EventStoreSection events={EVENT_ITEMS} products={STORE_PRODUCTS} />
        </div>
      </div>
    </div>
  );
}
