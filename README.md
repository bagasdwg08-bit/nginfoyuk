# Nginfoyuk

Portal berita editorial Indonesia berbasis **Next.js 16** (App Router), **React 19**, dan **Tailwind CSS 4**, lengkap dengan panel **Admin CMS (`/admin`)**, pemantauan **Insight Berita (`/admin/insights`)**, unggah media gambar/video, dan dukungan multi-cloud hosting (**Cloudflare Workers** & **Vercel**).

## Menjalankan Lokal

```bash
npm ci
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Panel admin tersedia di `/admin` (membutuhkan `ADMIN_USERNAME`, `ADMIN_PASSWORD`, dan `ADMIN_SESSION_SECRET` minimal 24 karakter di `.env.local`).

Perintah penting:

```bash
npm run lint        # ESLint
npm run build       # Build produksi Next.js (Vercel / Node.js)
npm run build:cf    # Build bundle Cloudflare Workers (.open-next/)
npm run preview:cf  # Preview lokal di runtime Cloudflare Workers
npm run deploy:cf   # Deploy ke Cloudflare Workers
```

## Arsitektur Penyimpanan CMS Multi-Cloud

Prioritas penyimpanan otomatis di `src/lib/cms-store.ts` dan `src/lib/comments-store.ts`:

1. **Upstash Redis** (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) — direkomendasikan bila ingin **Vercel dan Cloudflare berbagi data CMS yang sama** secara real-time.
2. **Cloudflare R2** (binding `NGINFOYUK_BUCKET`) — gratis **10 GB** dan **zero egress fee** untuk JSON CMS, komentar, gambar, dan streaming video `.mp4`/`.mov` dengan HTTP `206 Partial Content`.
3. **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) — penyimpanan bawaan saat berjalan di Vercel.
4. **File Lokal (`.data/`)** — fallback otomatis untuk `next dev` / VPS / Docker.

Status penyimpanan aktif dapat dipantau di `/admin/settings` dan endpoint `/api/health`.

## Deploy ke Cloudflare Workers (Gratis)

1. Login ke akun Cloudflare:
   ```bash
   npx wrangler login
   ```
2. *(Opsional, disarankan)* Buat bucket R2 gratis untuk CMS & video:
   ```bash
   npx wrangler r2 bucket create nginfoyuk-storage
   ```
   Lalu hapus komentar blok `"r2_buckets"` di `wrangler.jsonc`.
3. Deploy aplikasi:
   ```bash
   npm run deploy:cf
   ```
4. Tambahkan secrets admin (dan opsional Upstash Redis) di Cloudflare:
   ```bash
   npx wrangler secret put ADMIN_USERNAME
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put ADMIN_SESSION_SECRET
   ```
   Atur juga `NEXT_PUBLIC_SITE_URL` ke domain Cloudflare Workers / custom domain Anda untuk `sitemap.xml` dan `robots.txt`.

## Optimasi Kuota & Keamanan

- Security headers lintas platform (`CSP`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `COOP`, `Permissions-Policy`, dan `HSTS` saat HTTPS aktif).
- `images: { unoptimized: true }` agar tidak membebani kuota optimasi gambar berbayar.
- `src/app/robots.ts` memblokir crawler dari `/admin/` dan `/api/`.
- Rate limiting mendukung header `cf-connecting-ip` (Cloudflare) maupun `x-real-ip` (Vercel).
- Endpoint `/api/articles/[id]/engagement` memfilter bot dan **tidak** memicu `revalidatePath("/", "layout")` pada setiap *view*/*like*, serta sinkronisasi cloud memakai cache memori 15 detik (`{ force: true }` pada mutasi admin).
- Endpoint `/api/assets/[id]` memeriksa cache metadata memori terlebih dahulu dan mengembalikan `206 Partial Content` + `Vary: Range` + `Cache-Control: immutable`.
- Endpoint `/api/health` untuk pemantauan uptime (tanpa membocorkan secret).

## Deploy ke Vercel

Proyek ini tetap kompatibel penuh dengan Vercel melalui integrasi GitHub (`main`). Saat kuota Vercel Hobby di-reset, situs akan kembali melayani traffic secara otomatis dengan optimasi kuota di atas.
