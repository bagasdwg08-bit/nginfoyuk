import { get as getBlob } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAssetById, syncCmsFromCloud } from "@/lib/cms-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await syncCmsFromCloud();
  const { id } = await context.params;
  const asset = getAdminAssetById(id);
  if (!asset) {
    return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
  }

  if (asset.blobPathname) {
    const blobRes = await getBlob(asset.blobPathname, { access: "private" });
    if (!blobRes || blobRes.statusCode !== 200 || !blobRes.stream) {
      return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
    }
    return new NextResponse(blobRes.stream, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(blobRes.blob.size),
        "Content-Disposition": `inline; filename="${asset.id}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  if (!asset.dataBase64) {
    return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
  }

  const buffer = Buffer.from(asset.dataBase64, "base64");
  const total = buffer.length;
  const rangeHeader = req.headers.get("range");

  if (rangeHeader && rangeHeader.startsWith("bytes=")) {
    const [startRaw, endRaw] = rangeHeader.replace("bytes=", "").split("-");
    const start = Math.max(0, Number.parseInt(startRaw || "0", 10) || 0);
    const end = endRaw
      ? Math.min(total - 1, Number.parseInt(endRaw, 10) || total - 1)
      : total - 1;

    if (start <= end && start < total) {
      const chunk = buffer.subarray(start, end + 1);
      return new NextResponse(chunk, {
        status: 206,
        headers: {
          "Content-Type": asset.mimeType,
          "Content-Length": String(chunk.length),
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Accept-Ranges": "bytes",
          "Content-Disposition": `inline; filename="${asset.id}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }
  }

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Content-Disposition": `inline; filename="${asset.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
