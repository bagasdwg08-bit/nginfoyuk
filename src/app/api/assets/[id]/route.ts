import { get as getBlob, head as headBlob } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import {
  getBinaryFromKV,
  getBinaryFromR2,
  isCloudflareKVConfigured,
} from "@/lib/cloud-storage";
import { getAdminAssetById, syncCmsFromCloud } from "@/lib/cms-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  // Check in-memory snapshot first so multi-range video seeks don't re-fetch CMS JSON
  let asset = getAdminAssetById(id);
  if (!asset) {
    await syncCmsFromCloud();
    asset = getAdminAssetById(id);
  }
  if (!asset) {
    return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
  }

  const rangeHeader = req.headers.get("range");

  if (asset.r2Key) {
    const r2Res = await getBinaryFromR2(asset.r2Key, rangeHeader);
    if (!r2Res) {
      return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
    }
    const headers = new Headers({
      "Content-Type": asset.mimeType,
      "Content-Length": String(r2Res.contentLength),
      "Accept-Ranges": "bytes",
      "Vary": "Range",
      "Content-Disposition": `inline; filename="${asset.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    if (r2Res.contentRange) {
      headers.set("Content-Range", r2Res.contentRange);
    }
    return new NextResponse(r2Res.body, {
      status: r2Res.status,
      headers,
    });
  }

  const kvAssetKey =
    asset.kvKey ??
    (asset.blobPathname && isCloudflareKVConfigured() && !process.env.BLOB_READ_WRITE_TOKEN?.trim()
      ? asset.blobPathname
      : undefined);

  if (kvAssetKey) {
    const kvRes = await getBinaryFromKV(kvAssetKey, rangeHeader);
    if (!kvRes) {
      return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
    }
    const headers = new Headers({
      "Content-Type": asset.mimeType,
      "Content-Length": String(kvRes.contentLength),
      "Accept-Ranges": "bytes",
      "Vary": "Range",
      "Content-Disposition": `inline; filename="${asset.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    if (kvRes.contentRange) {
      headers.set("Content-Range", kvRes.contentRange);
    }
    return new NextResponse(kvRes.body, {
      status: kvRes.status,
      headers,
    });
  }

  if (asset.blobPathname) {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (token && rangeHeader) {
      try {
        const meta = await headBlob(asset.blobPathname);
        const upstream = await fetch(meta.url, {
          headers: {
            Authorization: `Bearer ${token}`,
            Range: rangeHeader,
          },
          cache: "no-store",
        });
        if (upstream.ok || upstream.status === 206) {
          const headers = new Headers({
            "Content-Type": asset.mimeType,
            "Accept-Ranges": "bytes",
            "Vary": "Range",
            "Content-Disposition": `inline; filename="${asset.id}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=31536000, immutable",
          });
          const contentRange = upstream.headers.get("content-range");
          const contentLength = upstream.headers.get("content-length");
          if (contentRange) headers.set("Content-Range", contentRange);
          if (contentLength) headers.set("Content-Length", contentLength);
          return new NextResponse(upstream.body, {
            status: upstream.status,
            headers,
          });
        }
      } catch {
        // Fall through to getBlob() full stream
      }
    }

    const blobRes = await getBlob(asset.blobPathname, { access: "private" });
    if (!blobRes || blobRes.statusCode !== 200 || !blobRes.stream) {
      return NextResponse.json({ error: "Aset media tidak ditemukan." }, { status: 404 });
    }
    return new NextResponse(blobRes.stream, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(blobRes.blob.size),
        "Accept-Ranges": "bytes",
        "Vary": "Range",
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
