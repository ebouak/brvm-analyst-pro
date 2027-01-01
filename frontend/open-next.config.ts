import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';
import doShardedTagCache from '@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache';

// Voir docs/ESSAI_CLOUDFLARE.md.
// - R2 garde les pages `revalidate` et les données `unstable_cache` ;
// - la file (Durable Object) recalcule une page périmée une seule fois ;
// - les étiquettes (Durable Object) font marcher les `revalidatePath`, très utilisés
//   par l'administration. Aucune base à créer à la main.
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 12 }),
});
