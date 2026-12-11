import React, { Suspense } from "react";
import { ARTICLES } from "@/data/articles";
import { ActivityClientView } from "@/components/pages/ActivityClientView";
import { BillboardAd } from "@/components/layout/BillboardAd";

export default function ActivityPage() {
  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-6">
        <Suspense fallback={<div className="py-10 text-xs text-ink-2">Memuat arsip pribadi...</div>}>
          <ActivityClientView articles={ARTICLES} />
        </Suspense>
      </div>
    </div>
  );
}
