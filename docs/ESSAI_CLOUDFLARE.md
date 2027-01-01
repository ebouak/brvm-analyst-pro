# Essai : westbourse sur Cloudflare Workers (2027-01-01)

Branche `essai/cloudflare`. **Rien n'est en ligne** : aucun domaine, aucun cron, aucun
secret n'est déclaré. À ne pas fusionner dans `main` tant que la bascule n'est pas décidée.

## Résultat

Testé en local dans le moteur de Cloudflare (`workerd`), avec une **base fictive vide**,
contre la même version servie par `next start`.

| Mesure | Résultat | Limite Cloudflare |
|---|---|---|
| Routes GET comparées, visiteur | 310 sur 310 identiques (statut, type, redirection, taille à 5 % près) | |
| Routes GET comparées, connecté | 310 sur 310 identiques | |
| Taille du programme | 54 Mio, 39 Mio une fois minifié | 64 Mio |
| Démarrage | 0,83 s, 0,65 s une fois minifié | 1 s de CPU |
| Types et tests | typecheck vert, 4 628 tests verts | |

Le démarrage est mesuré sur une machine de test : seul un vrai envoi le confirmera.

## Ce que la branche change

- `next` 15.5.29 → 15.5.31 (minimum exigé par l'adaptateur `@opennextjs/cloudflare`).
- 15 routes d'images : `runtime = 'edge'` → `'nodejs'` (Edge non pris en charge).
- 4 `waitUntil` de `@vercel/functions` → `after` de Next, qui marche des deux côtés.
- `open-next.config.ts`, `wrangler.jsonc`, et `CF_BUILD=1` pour alléger le build.

## Non testé

- Les vraies données Supabase, la connexion (Turnstile, Google), les paiements Chariow.
- Les pages d'administration : l'utilisateur fictif n'avait aucun droit.
- Les routes POST, dont les webhooks (Telegram, WhatsApp, Resend, Chariow).
- La mémoire : 128 Mo par instance chez Cloudflare, à surveiller sur les exports PDF et Excel.

## À faire avant une bascule

1. **Adresse IP du visiteur.** Lire `cf-connecting-ip` au lieu du premier `x-forwarded-for`,
   que le visiteur peut falsifier derrière Cloudflare. Sinon les limites par adresse se
   contournent. Fichiers : `lib/server/clientIp.ts`, `authEvents.ts`, `audit.ts`,
   `lib/securite/serveur.ts`, `api/payments/chariow/checkout`, `api/api-access/request`.
2. **Pays.** `x-vercel-ip-country` → `cf-ipcountry` (`lib/crm/geoServeur.ts`,
   `lib/securite/serveur.ts`), et retirer la condition `process.env.VERCEL`.
3. **Cache des pages.** Ajouter le cache R2 et la file de revalidation ; sans eux les pages
   `revalidate` sont recalculées à chaque visite.
4. **Secrets.** Recopier les variables d'environnement de Vercel.
5. **Cron.** `rapport-highlights` (lundi 04:00 UTC) est lancé par Vercel : le passer en
   GitHub Actions, comme les autres.
6. **Version en ligne.** `VERCEL_GIT_COMMIT_SHA` (`/admin/qualite`) et
   `NEXT_PUBLIC_VERCEL_ENV` (`/login`) n'existent pas chez Cloudflare.
7. Essai sur une adresse provisoire avec les vraies données, puis bascule du domaine.

## Relancer l'essai

```bash
cd frontend
npm ci
npm run cf:apercu     # variables dans .env.local et .dev.vars
```
