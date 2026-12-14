import { NextRequest, NextResponse } from "next/server";
import { getAdminAssetById } from "@/lib/cms-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const asset = getAdminAssetById(id);
  if (!asset) {
    return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
  }

  const buffer = Buffer.from(asset.dataBase64, "base64");
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `inline; filename="${asset.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
