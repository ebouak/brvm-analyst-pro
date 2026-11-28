# Leçon 3 (Niveau 2) premium — « Financial Lab », phase 1

Date : 2026-11-28. Direction validée par l'exploitant : **Hybrid Premium**, phase 1
(ouverture, trois ratios, laboratoire de valorisation, lecture des comptes, enquête
Sonatel, fiche mémo). Phases 2 et 3 (comparateur, DuPont animé, laboratoire du
dividende, détecteur de pièges, simulation de marché, mission, certification) : hors
périmètre.

## 1. Principe (identique aux Leçons 1 et 2)

- Le texte de la leçon reste celui de la base (`academy_courses`, leçon d'index 10,
  `?lecon=11`), rendu **en entier** par `SectionLecon` ; les composants premium se
  posent dans les emplacements de section (`avantBlocs`, `apresBlocs`).
- Rattachement par **index ET titre** (`ancres.ts`) : un titre retouché détache
  l'ancre, la section garde son rendu standard.
- Activation par `experience: 'pb-roe'`, posée par migration **après** déploiement et
  **après validation des captures** par l'exploitant. Fusionner le code ne change rien
  de visible.
- Charte : les jetons des Leçons 1 et 2 (`--ra-nuit` #071D32, `--ra-turquoise`
  #16C7BD, `--ra-dore` #C6A66A…), quasi identiques à la palette du brief, pour que
  les trois leçons forment un ensemble.

## 2. Contrôle des données (fiche du brief)

| Contrôle | Valeur retenue | Source |
|---|---|---|
| Cours | 4 040 FCFA, clôture du 20 novembre 2026 | base WestBourse (`cours_reference`) |
| Nombre d'actions | 1 000 000 000, après le fractionnement 1 → 10 du 26 octobre 2026 | `titres` |
| Résultat net | 341 963 M FCFA **part du groupe** (413 588 consolidé) | compte de résultat, p. 20 |
| Fonds propres | 1 160 715 M FCFA **part du groupe** (1 399 263 au total) | bilan passif |
| ROE | 29,5 % = part du groupe ÷ part du groupe, fonds propres de fin d'exercice | calculé |
| PER | 11,8 = 4 040 ÷ 341,96 FCFA | calculé (Leçon 2) |
| P/B | 3,48 = 4 040 ÷ 1 160,72 FCFA par action | calculé |
| Dividende | 1 933 FCFA brut (1 740 net, retenue 10 %) par action ancienne, soit 193,3 / 174 par action nouvelle | affectation du résultat |
| Rendement | 4,8 % brut, 4,3 % net : dividende de l'exercice 2025 ÷ cours du 20/11/2026 (rendement historique) | calculé |

- Une seule base dans l'ouverture et l'enquête : comptes 2025 + clôture du
  20/11/2026, écrite en toutes lettres, « pas un cours en temps réel ».
- La décomposition DuPont (29,6 %) reste sur le **consolidé** et le dit (§4).
- **Taux de distribution 56,5 %** : convention d'analyste (dividende par action ×
  nombre d'actions, rapporté au résultat consolidé part du groupe). Le dividende est
  voté sur le résultat **social** de Sonatel SA, absent du communiqué, et les actions
  propres n'en sont pas déduites. Choix de l'exploitant : préciser la base dans la note
  du tableau (migration), le chiffre reste. Les nouveaux composants ne l'affichent pas.
- Les ratios du §2 (comparaison de quatre valeurs) restent calculés en direct, au
  dernier cours : jamais mêlés aux chiffres figés du cas.

## 3. Écrans

1. **Ouverture** (fond nuit) : titre de la leçon (seul H1), accroche « Combien vaut
   réellement une entreprise ? », panneau « Étude de cas · Sonatel » (P/B, ROE, PER,
   chacun marqué « Calculé par WestBourse », base écrite), bouton « Entrer dans le
   Financial Lab », parcours des 4 ateliers avec leur avancement.
2. **Atelier 1 — Les trois ratios** (§0 et §1) : le prix (P/B), la rentabilité (ROE),
   le revenu (rendement), chacun avec sa question, sa formule et l'exemple fictif de la
   leçon ; identité P/B = PER × ROE vérifiée sur Sonatel.
3. **Atelier 2 — Laboratoire de valorisation** (§1) : résultat net, fonds propres et
   capitalisation réglables (curseur + saisie) ; P/B, ROE, PER et l'identité recalculés
   à chaque changement ; une explication du DERNIER changement ; préréglages « exemple
   fictif » et « Sonatel 2025 ». Le PER est calculé, jamais saisi (il contredirait les
   autres entrées). Fonds propres ≤ 0 : P/B et ROE « non interprétables » ; résultat ≤ 0 :
   PER « sans objet ».
4. **Atelier 3 — Lire les comptes** (avant le §3) : sur les **extraits authentiques**
   (bilan passif, compte de résultat), deux missions « quel montant pour ce ratio ? »,
   choix tirés des lignes du document, explication propre à chaque choix, la ligne
   choisie surlignée sur la page.
5. **Atelier 4 — Enquête Sonatel** (§3) : la feuille d'analyste reprend les montants
   des documents ; l'apprenant calcule ROE, P/B, PER et rendement (saisie, tolérance
   d'arrondi, « voir le calcul »), puis le contrôle PER × ROE et un diagnostic sans
   chiffre ni recommandation.
6. **Fiche mémo** (§7) : formules et chiffres du cas, imprimable.

## 4. Architecture

- `lib/academy/cas/valorisation.ts` (pur, testé) : `calculerRatios`,
  `expliquerVariation`, `verifierSaisie`, `casSonatelValorisation` (chiffres du cas,
  lus dans `sonatel-2025.json`, typés `Chiffre`).
- `components/academy/finance/` (réutilisables) : `TroisRatios`,
  `LaboratoireValorisation`, `MissionDocument`, `EnqueteAnalyste`.
- `components/academy/lecon/pb-roe/` : `Lecon3PbRoeExperience`, `ancres.ts`,
  `editorial.ts` (aucun chiffre écrit à la main, test).
- `LessonHero` gagne un emplacement `panneau` (à la place de l'image) ; Leçons 1 et 2
  inchangées.

## 5. Garde-fous (tests)

- Ancres, texte intégral, un seul H1, avertissement présent.
- Aucun chiffre dans `editorial.ts`.
- Traçabilité : tout chiffre `tabular` affiché vient de la source vérifiée ou d'un
  calcul testé (modèle `lecon1-tracabilite.test.ts`).
- Calculs : cas limites (zéro, négatifs, saisies illisibles), cas Sonatel = ratios de la
  source (3,48 ; 29,5 ; 11,8 ; 4,8 ; 4,3).

## 6. Livraison

1. PR avec le code et la migration de la note (texte seul, sans effet sur l'activation).
2. Captures bureau, tablette, mobile prises en local avec le compte de test.
3. Après accord de l'exploitant : migration d'activation `experience: 'pb-roe'`.
