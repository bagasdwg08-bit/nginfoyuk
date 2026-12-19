import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // Default config works cleanly on Cloudflare Workers free tier with zero extra paid services.
  // Optional: enable R2 incremental cache after creating an R2 bucket and binding NEXT_INC_CACHE_R2_BUCKET.
});
