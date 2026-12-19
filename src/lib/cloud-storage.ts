export interface CloudflareR2Range {
  offset: number;
  length: number;
}

export interface CloudflareR2Object {
  body: ReadableStream<Uint8Array>;
  size: number;
  httpMetadata?: { contentType?: string; cacheControl?: string };
  text(): Promise<string>;
}

export interface CloudflareR2Bucket {
  get(
    key: string,
    options?: { range?: CloudflareR2Range | { suffix: number } }
  ): Promise<CloudflareR2Object | null>;
  head(
    key: string
  ): Promise<{ size: number; httpMetadata?: { contentType?: string } } | null>;
  put(
    key: string,
    value: string | ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export interface CloudflareKVNamespace {
  get(key: string, type: "json"): Promise<unknown | null>;
  get(key: string, type?: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

interface CloudflareContextShape {
  env?: {
    NGINFOYUK_BUCKET?: CloudflareR2Bucket;
    NGINFOYUK_KV?: CloudflareKVNamespace;
    [key: string]: unknown;
  };
}

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

export function getCloudflareKVNamespace(): CloudflareKVNamespace | null {
  try {
    const ctx = (globalThis as Record<symbol, unknown>)[
      CLOUDFLARE_CONTEXT_SYMBOL
    ] as CloudflareContextShape | undefined;
    const kv = ctx?.env?.NGINFOYUK_KV;
    if (kv && typeof kv.get === "function" && typeof kv.put === "function") {
      return kv;
    }
  } catch {
    // Not running on Cloudflare Workers
  }
  return null;
}

export function isCloudflareKVConfigured(): boolean {
  return getCloudflareKVNamespace() !== null;
}

export async function readJsonFromKV<T>(key: string): Promise<T | null> {
  const kv = getCloudflareKVNamespace();
  if (!kv) return null;
  const raw = await kv.get(key, "text");
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

export async function writeJsonToKV(key: string, data: unknown): Promise<void> {
  const kv = getCloudflareKVNamespace();
  if (!kv) {
    throw new Error("Cloudflare KV namespace NGINFOYUK_KV is not bound.");
  }
  await kv.put(key, JSON.stringify(data));
}

export function getCloudflareR2Bucket(): CloudflareR2Bucket | null {
  try {
    const ctx = (globalThis as Record<symbol, unknown>)[
      CLOUDFLARE_CONTEXT_SYMBOL
    ] as CloudflareContextShape | undefined;
    const bucket = ctx?.env?.NGINFOYUK_BUCKET;
    if (
      bucket &&
      typeof bucket.get === "function" &&
      typeof bucket.put === "function"
    ) {
      return bucket;
    }
  } catch {
    // Not running on Cloudflare Workers
  }
  return null;
}

export function isCloudflareR2Configured(): boolean {
  return getCloudflareR2Bucket() !== null;
}

export async function readJsonFromR2<T>(key: string): Promise<T | null> {
  const bucket = getCloudflareR2Bucket();
  if (!bucket) return null;
  const obj = await bucket.get(key);
  if (!obj) return null;
  const text = await obj.text();
  return JSON.parse(text) as T;
}

export async function writeJsonToR2(key: string, data: unknown): Promise<void> {
  const bucket = getCloudflareR2Bucket();
  if (!bucket) {
    throw new Error("Cloudflare R2 bucket NGINFOYUK_BUCKET is not bound.");
  }
  await bucket.put(key, JSON.stringify(data, null, 2), {
    httpMetadata: {
      contentType: "application/json; charset=utf-8",
      cacheControl: "no-store",
    },
  });
}

export async function putBinaryToR2(
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string
): Promise<void> {
  const bucket = getCloudflareR2Bucket();
  if (!bucket) {
    throw new Error("Cloudflare R2 bucket NGINFOYUK_BUCKET is not bound.");
  }
  await bucket.put(key, data, {
    httpMetadata: {
      contentType,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });
}

export function parseByteRangeHeader(
  rangeHeader: string | null,
  totalSize: number
): { start: number; end: number } | null {
  if (!rangeHeader || !rangeHeader.startsWith("bytes=") || totalSize <= 0) {
    return null;
  }
  const spec = rangeHeader.replace("bytes=", "").split(",")[0]?.trim() ?? "";
  const [startRaw, endRaw] = spec.split("-");
  if (!startRaw && !endRaw) return null;

  let start: number;
  let end: number;

  if (!startRaw && endRaw) {
    const suffix = Number.parseInt(endRaw, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  } else {
    start = Number.parseInt(startRaw || "0", 10);
    if (!Number.isFinite(start) || start < 0 || start >= totalSize) return null;
    end = endRaw ? Number.parseInt(endRaw, 10) : totalSize - 1;
    if (!Number.isFinite(end) || end < start) return null;
    end = Math.min(totalSize - 1, end);
  }

  return { start, end };
}

export async function getBinaryFromR2(
  key: string,
  rangeHeader: string | null
): Promise<{
  status: 200 | 206;
  body: ReadableStream<Uint8Array>;
  size: number;
  contentRange?: string;
  contentLength: number;
} | null> {
  const bucket = getCloudflareR2Bucket();
  if (!bucket) return null;

  if (rangeHeader && rangeHeader.startsWith("bytes=")) {
    const meta = await bucket.head(key);
    if (!meta) return null;
    const range = parseByteRangeHeader(rangeHeader, meta.size);
    if (range) {
      const length = range.end - range.start + 1;
      const obj = await bucket.get(key, {
        range: { offset: range.start, length },
      });
      if (!obj) return null;
      return {
        status: 206,
        body: obj.body,
        size: meta.size,
        contentRange: `bytes ${range.start}-${range.end}/${meta.size}`,
        contentLength: length,
      };
    }
  }

  const obj = await bucket.get(key);
  if (!obj) return null;
  return {
    status: 200,
    body: obj.body,
    size: obj.size,
    contentLength: obj.size,
  };
}

export async function deleteFromR2(key: string): Promise<void> {
  const bucket = getCloudflareR2Bucket();
  if (!bucket) return;
  await bucket.delete(key);
}
