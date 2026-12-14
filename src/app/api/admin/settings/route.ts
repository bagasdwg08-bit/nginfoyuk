import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, revalidatePublicSite } from "@/lib/admin-guard";
import {
  getCmsSnapshot,
  resetCmsToDefaults,
  updateSiteAndAdConfig,
} from "@/lib/cms-store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const s = getCmsSnapshot();
  return NextResponse.json(
    {
      siteConfig: s.siteConfig,
      adConfig: s.adConfig,
      updatedAt: s.updatedAt,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Parameters<typeof updateSiteAndAdConfig>[0];
    const updated = updateSiteAndAdConfig(body);
    revalidatePublicSite();
    return NextResponse.json(
      {
        siteConfig: updated.siteConfig,
        adConfig: updated.adConfig,
        updatedAt: updated.updatedAt,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as { action?: unknown };
    if (body.action === "reset") {
      const reset = resetCmsToDefaults();
      revalidatePublicSite();
      return NextResponse.json(
        {
          ok: true,
          siteConfig: reset.siteConfig,
          adConfig: reset.adConfig,
          updatedAt: reset.updatedAt,
        },
        { status: 200 }
      );
    }
    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Gagal mereset data." }, { status: 400 });
  }
}
