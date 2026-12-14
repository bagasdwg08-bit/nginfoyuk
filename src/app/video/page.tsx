import React, { Suspense } from "react";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { VideoClientView } from "@/components/pages/VideoClientView";
import { SHORT_CLIPS, VIDEO_ITEMS } from "@/lib/news-service";
import { NginfoyukLoadingScreen } from "@/components/ui/NginfoyukLoadingScreen";

export default function VideoPage() {
  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-6">
        <Suspense fallback={<NginfoyukLoadingScreen fullscreen={false} label="Memuat pemutar video…" />}>
          <VideoClientView videos={VIDEO_ITEMS} clips={SHORT_CLIPS} />
        </Suspense>
      </div>
    </div>
  );
}
