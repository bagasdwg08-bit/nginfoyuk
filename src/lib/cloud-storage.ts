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
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  get(key: string, type?: "text"): Promise<string | null>;
  put(key: string, value: string | ArrayBuffer | Uint8Array): Promise<void>;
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

const KV_CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB chunks keep Worker RAM usage low

export interface KVChunkedManifest {
  size: number;
  chunkSize: number;
  parts: number;
  contentType?: string;
}

export async function putChunkedBinaryToKV(
  baseKey: string,
  data: Uint8Array,
  contentType: string
): Promise<void> {
  const kv = getCloudflareKVNamespace();
  if (!kv) {
    throw new Error("Cloudflare KV namespace NGINFOYUK_KV is not bound.");
  }
  if (data.byteLength <= KV_CHUNK_SIZE) {
    await kv.put(baseKey, data);
    return;
  }
  const parts = Math.ceil(data.byteLength / KV_CHUNK_SIZE);
  for (let i = 0; i < parts; i += 1) {
    const start = i * KV_CHUNK_SIZE;
    const end = Math.min(data.byteLength, start + KV_CHUNK_SIZE);
    await kv.put(`${baseKey}:part:${i}`, data.slice(start, end));
  }
  const manifest: KVChunkedManifest = {
    size: data.byteLength,
    chunkSize: KV_CHUNK_SIZE,
    parts,
    contentType,
  };
  await kv.put(`${baseKey}:meta`, JSON.stringify(manifest));
}

export async function deleteChunkedBinaryFromKV(baseKey: string): Promise<void> {
  const kv = getCloudflareKVNamespace();
  if (!kv) return;
  const metaRaw = await kv.get(`${baseKey}:meta`, "text");
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw) as KVChunkedManifest;
      for (let i = 0; i < (meta.parts ?? 0); i += 1) {
        await kv.delete(`${baseKey}:part:${i}`);
      }
    } catch {
      // Ignore malformed manifest
    }
    await kv.delete(`${baseKey}:meta`);
  }
  await kv.delete(baseKey);
}

export async function getBinaryFromKV(
  baseKey: string,
  rangeHeader: string | null
): Promise<{
  status: 200 | 206;
  body: ReadableStream<Uint8Array>;
  size: number;
  contentRange?: string;
  contentLength: number;
} | null> {
  const kv = getCloudflareKVNamespace();
  if (!kv) return null;

  const metaRaw = await kv.get(`${baseKey}:meta`, "text");
  if (metaRaw) {
    const meta = JSON.parse(metaRaw) as KVChunkedManifest;
    if (!meta || !Number.isFinite(meta.size) || meta.size <= 0 || !meta.chunkSize) {
      return null;
    }

    const parsed = parseByteRangeHeader(rangeHeader, meta.size);
    const start = parsed ? parsed.start : 0;
    const maxWindow = meta.chunkSize;
    const end = parsed
      ? Math.min(parsed.end, start + maxWindow - 1)
      : Math.min(meta.size - 1, start + maxWindow - 1);
    const length = end - start + 1;
    const firstPart = Math.floor(start / meta.chunkSize);
    const lastPart = Math.floor(end / meta.chunkSize);
    const isPartial = Boolean(parsed) || end < meta.size - 1;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for (let partIdx = firstPart; partIdx <= lastPart; partIdx += 1) {
            const buf = await kv.get(`${baseKey}:part:${partIdx}`, "arrayBuffer");
            if (!buf) {
              controller.error(new Error(`Missing KV chunk ${partIdx}`));
              return;
            }
            const partStartByte = partIdx * meta.chunkSize;
            const sliceStart = Math.max(0, start - partStartByte);
            const sliceEnd = Math.min(buf.byteLength, end - partStartByte + 1);
            controller.enqueue(new Uint8Array(buf.slice(sliceStart, sliceEnd)));
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return {
      status: isPartial ? 206 : 200,
      body: stream,
      size: meta.size,
      contentRange: isPartial ? `bytes ${start}-${end}/${meta.size}` : undefined,
      contentLength: length,
    };
  }

  const single = await kv.get(baseKey, "arrayBuffer");
  if (!single) return null;
  const total = single.byteLength;
  const range = parseByteRangeHeader(rangeHeader, total);
  const bytes = range
    ? new Uint8Array(single.slice(range.start, range.end + 1))
    : new Uint8Array(single);

  return {
    status: range ? 206 : 200,
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    }),
    size: total,
    contentRange: range ? `bytes ${range.start}-${range.end}/${total}` : undefined,
    contentLength: bytes.byteLength,
  };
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
