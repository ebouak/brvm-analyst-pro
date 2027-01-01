import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// ESSAI (2027-01-01) — voir docs/ESSAI_CLOUDFLARE.md.
// Sans cache R2 pour l'instant : les pages `revalidate` sont rendues à chaque visite.
// Avant une mise en production, ajouter r2IncrementalCache et la file de revalidation.
export default defineCloudflareConfig({});
