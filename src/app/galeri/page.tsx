import React from "react";
import { BillboardAd } from "@/components/layout/BillboardAd";
import { GaleriGridClient } from "@/components/pages/GaleriClientView";
import { GALLERY_ALBUMS } from "@/lib/news-service";

export default function GaleriPage() {
  return (
    <div className="bg-paper text-ink">
      <BillboardAd />
      <div className="warta-container py-6">
        <GaleriGridClient albums={GALLERY_ALBUMS} />
      </div>
    </div>
  );
}
