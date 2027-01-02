# Essai : westbourse sur Cloudflare Workers (2027-01-01)

Branche `essai/cloudflare`. **En ligne depuis le 2027-01-02 sur une adresse provisoire**
(`westbourse-essai.ebouak.workers.dev`), sans secret ni domaine ; westbourse.com reste sur Vercel. À ne pas fusionner dans `main` tant que la bascule n'est pas décidée.

## Comment c'est testé

Le programme construit pour Cloudflare tourne en local dans leur moteur (`workerd`), face à
une **copie locale de la base** : Postgres 16, migrations du dépôt alignées sur la structure
de production, et les données publiques réelles (cours au 30/12/2026, comptes, signaux,
dividendes, articles). **Aucune donnée de client copiée.** Chariow, Telegram, WhatsApp (WAHA),
Resend, Turnstile et les modèles IA sont simulés et chaque envoi est enregistré : rien n'est
sorti. Le témoin est la même version servie par `next start`.

## Résultats

| Essai | Résultat |
|---|---|
| Adresses GET, visiteur (239) | texte affiché identique au témoin (deux écarts de cache au premier passage, nuls à la relecture) |
| Adresses GET, abonné Premium (306) | identique (un écart au premier passage, nul à la relecture) |
| Administration (67) | identique, hors temps de réponse mesurés par la page de santé |
| Paiements Chariow | 28 contrôles sur 28 |
| Robots Telegram, exploitation, WhatsApp | 34 sur 34 |
| Droits d'administration et double authentification | 6 sur 6 |
| Parcours dans un vrai navigateur (connexion par code, achat, réglage admin) | 14 sur 14 |
| Cache, limites par adresse, tâche planifiée | conforme |
| Taille du programme | 39 Mio (limite 64) |
| Démarrage | 0,65 s sur la machine d'essai (limite 1 s de CPU) |
| Mémoire | 33 à 80 Mo utilisés par les pages, plus 40 Mo pour le texte du programme (limite 128) |

Contrôles de paiement notables : signature fausse refusée, montant différent refusé avec
alerte, même avis reçu trois fois sans double abonnement, échec tardif sans retrait du Premium.

## Ce que la branche change

- `next` 15.5.29 → 15.5.31 (minimum exigé par l'adaptateur `@opennextjs/cloudflare`).
- 15 routes d'images : `runtime = 'edge'` → `'nodejs'` (Edge non pris en charge).
- 4 `waitUntil` de `@vercel/functions` → `after` de Next, qui marche des deux côtés.
- `lib/server/hebergeur.ts` : adresse, pays et version lus dans les en-têtes de l'hébergeur
  en place. Derrière Cloudflare, `x-forwarded-for` est falsifiable : il n'est jamais lu.
- `lib/server/fetchInterne.ts` : trois routes appellent le site lui-même (photo d'article,
  récap, pulse). Chez Cloudflare elles passent par la liaison `WORKER_SELF_REFERENCE`.
- Cache des pages dans R2, file de recalcul et étiquettes en Durable Objects.
- `rapport-highlights` : cron Vercel → `.github/workflows/rapport-highlights.yml`
  (même horaire ; ne tourne que depuis `main`).
- `open-next.config.ts`, `wrangler.jsonc`, et `CF_BUILD=1` pour alléger le build.
- `scripts/cf-ascii.mjs`, dernière étape de `cf:build` : ramène de 80 à 40 Mo la place du
  programme en mémoire.

## Le risque principal : la mémoire

Cloudflare limite chaque instance à 128 Mo. La mesure locale approche ce chiffre sur les images
et les pages lourdes, et la documentation ne dit pas si le texte du programme compte. Au-delà,
Cloudflare remplace l'instance et peut refuser des requêtes (erreur 1102). **Seul l'essai sur une
adresse provisoire tranchera.** S'il dépasse : sortir du programme les exports Excel, les images
et `/admin` vers un second programme.

## Non testé, à vérifier sur une adresse provisoire

- La connexion avec Google, le vrai widget Turnstile, et les mises à jour en direct (Realtime).
- Les vrais services : un achat réel, un vrai message Telegram et WhatsApp.
- Les limites de 128 Mo et de 1 s au démarrage : le moteur local ne les applique pas.
- Le stockage Supabase (PDF des dossiers, vidéos) : remplacé ici par des réponses vides.

## À faire pour une bascule

1. Abonnement Workers Paid (5 $ par mois), puis `npx wrangler r2 bucket create westbourse-essai-cache`.
   Fait le 2027-01-02. Construction par Workers Builds : branche `essai/cloudflare`, dossier
   `frontend`, commande `npm run cf:ligne` (réglages publics dans `frontend/cloudflare.env`).
2. Recopier les variables de Vercel : secrets par `wrangler secret put`, `NEXT_PUBLIC_*` au
   moment de la construction.
3. Mettre en ligne sur l'adresse provisoire et rejouer la liste ci-dessus.
4. Ajouter l'adresse provisoire aux domaines autorisés de Turnstile et de Supabase Auth.
5. Basculer le domaine, les adresses des webhooks restant identiques. Garder Vercel prêt
   quelques jours pour revenir en arrière.

## Trouvé en chemin, présent aussi sur le site actuel

- `/premium/outils` lit `brvm_actions_daily.cours_cloture` et `signals_daily.date_calcul`, qui
  n'existent pas (`cours_jour` et `date_marche`). La base refuse, la page s'affiche vide.
- `/calendrier` lit une table `brvm_events` absente : ses événements manquent sans message.
- Le produit Chariow `dossier:a4` est actif en base, mais aucun code du dépôt ne le vend ni
  n'enregistre la société choisie. Il n'est affiché nulle part ; commandé par l'API, il serait
  encaissé sans accès accordé (l'exploitant serait alerté).

## Relancer l'essai

```bash
cd frontend
npm ci
npm run cf:apercu     # variables dans .env.local et .dev.vars
```

## Première mise en ligne (2027-01-02)

- 438 adresses publiques lues (12 à la fois), puis un second passage à 40 à la fois : aucune
  erreur de mémoire dans les journaux de Cloudflare. Seules 3 pages Academy répondent 500 :
  il leur manque probablement la clé serveur Supabase, pas encore posée.
- Défaut trouvé et corrigé : les images de partage sortaient SANS logo, avec un statut 200. Le
  programme ne peut pas lire ses propres fichiers par leur adresse publique
  (`lib/server/logoImage.ts`, liaison `ASSETS`).
- Connexion Google : renvoie vers www.westbourse.com tant que l'adresse provisoire n'est pas
  dans les adresses de retour autorisées de Supabase.

## Clés (2027-01-02)

Les 42 variables serveur de Vercel sont posées en secrets sur `westbourse-essai`. Les variables
« sensibles » de Vercel ne se relisant plus, elles sont parties chiffrées depuis une construction
Vercel (#555) vers le bucket R2 privé, puis ont été ouvertes par la construction Cloudflare, qui a
effacé le coffre et sa clé. Le programme est retiré des deux côtés (#556). Les variables publiques
sont dans `frontend/cloudflare.env`. ⚠️ L'essai agit donc sur les VRAIES données.

## Démarrage trop lent, corrigé (2027-01-02)

Une mise en ligne sur cinq a été refusée par Cloudflare (« Script startup exceeded CPU time
limit », limite 1 s) : le moteur lisait les 40 Mo du programme avant la première visite. L'entrée
n'appelle le programme qu'à la première demande, mais wrangler recollait les deux.
`scripts/cf-demarrage.mjs` les garde séparés (`rules` de `wrangler.jsonc`) : démarrage mesuré en
local 680 ms → 51 ms. Contrôles rejoués dans workerd : paiements 28/28, robots 34/34,
administration 6/6, cache 6/6, navigateur 14/14. Contrepartie : la première visite d'une instance
neuve paie la lecture du programme.

## Essai connecté et mémoire (2027-01-02)

- Connexion Google sur l'adresse provisoire, 18 pages d'un compte et 14 pages d'administration (après
  double vérification) : toutes ouvertes. PDF d'un dossier téléchargé, canal Realtime connecté.
  Réglages ajoutés, à RETIRER après la bascule : nom d'hôte dans Turnstile (widget WESTBOURSE),
  adresse de retour dans Supabase Auth.
- Mémoire mesurée par Cloudflare au test de charge (40 demandes à la fois) : P50 102 Mo, P99 138 Mo,
  au-dessus de la limite de 128. `scripts/cf-manifestes.mjs` rend les tables de pages d'OpenNext
  compressées et chargées à la demande : 15 à 20 Mo de moins après la première page, programme de
  39 à 32 Mo. Contrôles rejoués dans workerd : tous verts.
