import { NextResponse } from "next/server";
import { getCloudCmsProvider, isCloudCmsConfigured } from "@/lib/cms-store";

export async function GET() {
  const platform =
    process.env.VERCEL === "1"
      ? "vercel"
      : process.env.CF_PAGES === "1" || process.env.CLOUDFLARE_WORKERS === "1"
        ? "cloudflare"
        : "node";

  return NextResponse.json(
    {
      status: "ok",
      platform,
      storage: {
        configured: isCloudCmsConfigured(),
        provider: getCloudCmsProvider(),
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
