import React, { Suspense } from "react";
import { ARTICLES } from "@/data/articles";
import { ActivityClientView } from "@/components/pages/ActivityClientView";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { NginfoyukLoadingScreen } from "@/components/ui/NginfoyukLoadingScreen";

export default function ActivityPage() {
  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-6">
        <Suspense fallback={<NginfoyukLoadingScreen fullscreen={false} label="Memuat arsip pribadi…" />}>
          <ActivityClientView articles={ARTICLES} />
        </Suspense>
      </div>
    </div>
  );
}
