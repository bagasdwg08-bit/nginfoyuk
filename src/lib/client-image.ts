const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "m4v",
  "mov",
  "webm",
  "mkv",
  "avi",
  "ogv",
  "ogg",
  "flv",
  "wmv",
  "asf",
  "3gp",
  "3g2",
  "mpeg",
  "mpg",
  "ts",
  "mts",
  "m2ts",
  "vob",
  "mxf",
]);

export function isVideoFile(file: File): boolean {
  if (file.type.startsWith("video/")) return true;
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  return VIDEO_EXTENSIONS.has(ext);
}

export async function prepareAssetUploadFile(
  file: File,
  expectedKind: "image" | "video" | "any" = "any"
): Promise<File> {
  const isVid = isVideoFile(file);

  if (expectedKind === "video" && !isVid) {
    throw new Error("Pilih file video dalam format apa pun (MP4, WebM, MOV, MKV, AVI, dll).");
  }

  if (isVid) {
    if (expectedKind === "image") {
      throw new Error("Slot ini hanya menerima file gambar (JPG, PNG, WebP, GIF).");
    }
    if (file.size > 25 * 1024 * 1024) {
      throw new Error("Ukuran video maksimal 25 MB.");
    }
    return file;
  }

  const allowedImages = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowedImages.includes(file.type)) {
    throw new Error(
      "Format file tidak didukung. Gunakan gambar (JPG, PNG, WebP, GIF) atau video (MP4, WebM, MOV, MKV, AVI, dll)."
    );
  }

  if (file.type === "image/gif" || file.size <= 450 * 1024) {
    if (file.size > 2 * 1024 * 1024) {
      throw new Error("Ukuran GIF maksimal 2 MB.");
    }
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const targetMime = file.type === "image/png" ? "image/png" : "image/webp";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, targetMime, 0.85)
  );
  if (!blob) return file;

  const baseName = file.name.replace(/\.[^.]+$/, "") || "aset-nginfoyuk";
  const ext = targetMime === "image/png" ? "png" : "webp";
  return new File([blob], `${baseName}.${ext}`, { type: targetMime });
}
