export async function prepareAssetUploadFile(file: File): Promise<File> {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) {
    throw new Error("Format tidak didukung. Pilih gambar JPG, PNG, WebP, atau GIF.");
  }

  // Keep GIFs and already small files untouched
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
