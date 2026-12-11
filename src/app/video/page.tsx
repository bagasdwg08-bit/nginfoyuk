import React, { Suspense } from "react";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { VideoClientView } from "@/components/pages/VideoClientView";
import { SHORT_CLIPS, VIDEO_ITEMS } from "@/lib/news-service";

export default function VideoPage() {
  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-6">
        <Suspense fallback={<div className="py-10 text-xs text-ink-2">Memuat pemutar video...</div>}>
          <VideoClientView videos={VIDEO_ITEMS} clips={SHORT_CLIPS} />
        </Suspense>
      </div>
    </div>
  );
}
