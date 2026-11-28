# Leçon 1 premium — « Lire un rapport annuel » (Niveau 2, cas Sonatel 2025)

Date : 2026-11-28 · Branche : `feat/academy-lecon1-premium`
Statut : approche et visuel d'ouverture validés par l'exploitant (réponses « A » et « A »).
Références : cahier des charges de l'exploitant (2026-11-28) et sa maquette, pour la
direction artistique ; contenu actuel de la leçon, pour la pédagogie et les chiffres.

## 1. Contexte

- La Leçon 1 du Niveau 2 (`academy-niveau-2-fondamental`, leçon d'index 8, URL
  `?lecon=9`) est **offerte avec un compte** (`lib/academy/leconsOffertes.ts`). C'est la
  vitrine de l'Academy : sa refonte sert aussi la vente des niveaux.
- Le cahier demande une page premium, éditoriale, documentaire et interactive, « sans
  sacrifier la précision financière », et précise : ne pas créer une page indépendante,
  faire évoluer l'expérience existante.
- Le contenu (10 sections, quiz de 5 questions avec explication, liens, avertissement)
  vit en base (`academy_courses.content.lessons[8]`), avec sa source versionnée
  `frontend/lib/academy/contenus/niveau2/l01-rapport-annuel.json`.

## 2. Décisions

| Sujet | Décision | Raison |
|---|---|---|
| Architecture | Expérience dédiée `experience: 'rapport-annuel'`, sur le modèle de la Leçon 7 (`experience: 'risques'`, migration 0281) | Mécanisme déjà en place ; les autres leçons ne bougent pas ; même page, même progression, même quiz |
| Composants | Réutilisables : ils reçoivent leurs données en paramètre, aucun n'est lié à Sonatel | Un autre cas réel pourra les reprendre (« référence visuelle de toute l'Academy ») |
| Visuel d'ouverture | Extrait authentique recadré du document officiel, légèrement incliné, annoté | Authentique, aucun droit à négocier, c'est la promesse de la leçon |
| Palette | Celle du cahier, limitée à l'expérience | La surface de leçon `.lp` a déjà sa feuille propre ; le reste du site garde sa palette unique |
| Visiteurs sans compte | Aperçu actuel (`ApercuCours`) inchangé | Hors périmètre ; un aperçu enrichi pourra suivre |
| Livraison | 5 PR dans l'ordre du cahier (§8), chacune vérifiée puis fusionnée sur CI verte | Valeur visible dès la phase 1, risque borné à chaque étape |

## 3. Hors périmètre

- Les autres leçons. La Leçon 7 garde son propre habillage ; lui faire adopter les
  composants partagés est une suite possible, pas une étape de ce chantier.
- L'aperçu public d'un visiteur non connecté.
- Le rapport annuel complet de Sonatel (voir §4) et toute photo de personne.
- Toute nouvelle dépendance npm : graphiques en SVG, comme le dossier valeur.

## 4. Source documentaire

- Document : « Groupe Sonatel — Résultats financiers 2025, états financiers consolidés
  IFRS », publié le 16 février 2026, URL
  `https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf`, chiffres
  recoupés le 2026-11-23 (`contenus/niveau2/sources/sonatel-2025.json`).
- **C'est un communiqué, pas le rapport annuel complet.** Il donne le compte de
  résultat, le bilan, les flux de trésorerie, l'affectation du résultat et une
  **attestation** des commissaires aux comptes (Deloitte Sénégal, Garecgo), sans notes
  annexes. L'attestation n'est pas le rapport de certification complet. La leçon le dit
  déjà ; la page le redit partout : « Extrait du communiqué des résultats 2025 », jamais
  « Rapport annuel 2025 ».
- **Extraits** : zones recadrées (tableaux, attestation), jamais le PDF entier
  réhébergé. Légende : document, date de publication, page, lien vers l'original.
- **Production reproductible** : script `scripts/academy/extraits_sonatel_2025.py`
  (PyMuPDF + Pillow, lancé avec `python -I`) qui télécharge le PDF officiel, vérifie
  son empreinte SHA-256, rend les pages, recadre selon le manifeste et écrit des WebP
  dans `frontend/public/academy/documents/sonatel-2025/`. Empreinte, page et zone de
  chaque extrait consignées dans le manifeste.
- Le lien vers l'original est vérifié (200) à chaque livraison. Avant de produire les
  extraits, on recoupe les chiffres du PDF avec `sonatel-2025.json` : un écart arrête
  le chantier.

## 5. Architecture

### 5.1 Aiguillage

- `lib/academy/types.ts` : `experience: z.enum(['risques', 'rapport-annuel'])`.
- `components/academy/LessonContent.tsx` : `lesson.experience === 'rapport-annuel'`
  rend `Lecon1RapportAnnuelExperience`, avec les mêmes propriétés que la Leçon 7
  (`lesson`, `quizPassed`, `onQuizAnswer`, `exerciseSlot`, `donnees`).
- Migration `0283_academy_lecon1_rapport_annuel_experience.sql` (numéro à confirmer à
  l'écriture), même forme que 0281 : bloc `DO`, `FOR UPDATE`, garde sur le titre de la
  leçon d'index 8 (`Leçon 1 — Lire un rapport annuel`), garde sur l'absence
  d'`experience`, puis ajout de la seule clé `experience`. Rien d'autre ne change en
  base. La source JSON est alignée dans le même commit.
- ⚠️ **Ordre imposé : déployer le frontend AVANT d'appliquer la migration.** Un frontend
  dont le schéma ignore `rapport-annuel` refuserait le contenu du cours entier.

### 5.2 Rendu : le texte d'abord

- L'expérience rend les 10 sections de la base, **dans l'ordre et en entier**, avec les
  blocs existants (`Blocs.tsx`, `Illustration`, `DonneesReelles`, `Tableau`…). Les
  composants premium **s'ajoutent** à leur section, ils ne remplacent aucun texte.
- Rattachement par index ET par titre :
  `ANCRES = [{ index: 3, motif: /compte de résultat/i, … }, …]`. Si le titre ne
  correspond plus (contenu retouché dans l'administration), la section s'affiche en
  rendu standard, le composant premium est omis, et un avertissement part en console.
  Aucun texte ne peut disparaître.
- Un test vérifie que chaque ancre trouve sa section dans `l01-rapport-annuel.json`.
- États : donnée de marché absente, le bloc dynamique garde son comportement actuel
  (mention explicite, jamais de zéro) ; extrait qui ne se charge pas, la légende et le
  texte alternatif restent, le texte de la section aussi.

### 5.3 Fichiers

```
frontend/
├── components/academy/
│   ├── premium/                      chrome partagé, sans donnée de marché
│   │   ├── LessonHero.tsx
│   │   ├── LessonStepper.tsx         + useEtapesVisitees.ts (mécanique de la Leçon 7)
│   │   ├── LearningObjectives.tsx
│   │   ├── LearningTimeline.tsx
│   │   ├── PracticalExercise.tsx
│   │   ├── QuizModule.tsx
│   │   ├── LessonSummary.tsx         + fiche mémo imprimable
│   │   └── ResourceLibrary.tsx
│   ├── finance/                      composants financiers génériques
│   │   ├── EtiquetteDonnee.tsx       publié / calculé / exemple + ligne de source
│   │   ├── FinancialDocumentCard.tsx
│   │   ├── FinancialDocumentViewer.tsx + FinancialStatementAnnotation.tsx
│   │   ├── FinancialKpiCard.tsx
│   │   ├── IncomeStatementAnalysis.tsx
│   │   ├── BalanceSheetVisualization.tsx
│   │   ├── FinancialWaterfallChart.tsx
│   │   └── DividendSimulator.tsx
│   └── lecon/rapport-annuel/
│       ├── Lecon1RapportAnnuelExperience.tsx   assemblage
│       ├── ancres.ts                 rattachement aux sections
│       ├── editorial.ts              objectifs, annotations, exercices, mémo
│       └── rapport-annuel.css        jetons et mise en page, préfixés `.ra`
├── lib/academy/cas/                  logique pure, testée
│   ├── chiffre.ts                    type Chiffre, sources, étiquettes
│   ├── sonatel2025.ts                lecture typée de sonatel-2025.json (figé)
│   ├── derivations.ts                indicateurs, cascade, bilan, simulateur
│   └── documents.ts                  manifeste des extraits et annotations
└── public/academy/documents/sonatel-2025/*.webp
scripts/academy/extraits_sonatel_2025.py
```

### 5.4 Données

- Type `Chiffre` : `{ valeur, unite, exercice, perimetre, categorie, source }`, avec
  `categorie` ∈ `publie` | `calcule` | `exemple`. Chaque chiffre affiché porte son
  étiquette (« Publié », « Calculé par WestBourse », « Exemple ») et sa ligne de source
  (exercice, unité, périmètre, document, date).
- **Figé** : les comptes 2025, lus dans `sonatel-2025.json`, et les ratios qui n'en
  dépendent que (marges, taux de distribution, rentabilité des capitaux propres).
- **Dynamique** : le cours et les ratios de marché (capitalisation, PER, rendement,
  cours / valeur comptable), lus en base au rendu par le bloc `donnees_reelles`
  existant (étendu si besoin), avec la date de séance. Les ratios de marché figés de
  `sonatel-2025.json` (`ratios_calcules` : capitalisation, PER, rendement, calculés à un
  cours de référence) ne sont **jamais** affichés comme actuels.
- **Aucun chiffre écrit à la main dans `editorial.ts`** : un chiffre s'insère par sa clé
  (`{ca_2025}`). Un test refuse tout chiffre littéral hors années et dates.
- Points de vigilance, à afficher et jamais à lisser :
  - **Arrondi du tableau des flux** : 460 360 + 75 744 = 536 104 M FCFA, la clôture
    publiée est 536 105. La cascade suit le publié et signale l'écart de 1 M FCFA.
  - **Fractionnement** : 1 933 FCFA brut et 1 740 net par action AVANT le
    fractionnement (1 ancienne = 10 nouvelles, 26/10/2026) ; 193,3 et 174 après. Le
    simulateur fait choisir la base et l'écrit.
  - **Le dividende se vote sur les comptes de Sonatel SA**, pas sur le consolidé. Le
    taux de distribution de 56,5 % rapporte le dividende total (193,3 Md) au résultat
    part du groupe : chiffre calculé, étiqueté comme tel.
  - **Deux « flux de trésorerie disponibles »** : 422,5 Md publié par la société (sa
    définition) et 392,4 Md (exploitation moins acquisitions, notre calcul). Deux
    étiquettes distinctes, jamais l'un pour l'autre.
  - **Dettes financières 402,7 Md** = passifs financiers non courants (232 660 M) +
    courants (170 026 M) : notre regroupement, écrit en toutes lettres.

## 6. Composants

| Composant | Rôle | Section | Phase |
|---|---|---|---|
| `LessonHero` | H1 unique (titre de la leçon), sous-titre, module, durée, extrait authentique annoté, barre de repères dérivée du contenu et du manifeste (durée, documents, cas réel, nombre de questions) : un repère n'apparaît que si sa donnée existe. En phase 1, l'annotation désigne une ligne du document sans recopier de chiffre | en-tête | 1 |
| `LessonStepper` | Barre collante : étape active, étapes lues, progression | toutes | 1 |
| `LearningObjectives` | Ce que la leçon apprend à faire | en-tête | 1 |
| `LearningTimeline` | Ordre de lecture en 5 étapes | §3 | 1 |
| `FinancialDocumentCard` ×4 | Vignette authentique, nature du document, ce qu'on y cherche | §1 | 2 |
| `FinancialDocumentViewer` | Extrait, zoom (boutons et clavier), annotations | §4 à §7 | 2 |
| `ResourceLibrary` | Sources officielles et pages WestBourse, liens vérifiés | §8 | 2 |
| `FinancialKpiCard` | Indicateur, variation, étiquette, source | §4, §5 | 3 |
| `IncomeStatementAnalysis` | Du chiffre d'affaires au résultat net | §4 | 3 |
| `BalanceSheetVisualization` | Actif face au passif, à l'échelle | §5 | 3 |
| `FinancialWaterfallChart` | Cascade ouverture → flux → clôture, + carte dividende | §6 | 3 |
| `DividendSimulator` | Brut, retenue, net, pour un nombre d'actions saisi | §2, §6 | 4 |
| `PracticalExercise` | Mises en situation sur les pièges, corrigé expliqué | §9 | 4 |
| `QuizModule` | Les 5 questions existantes, explication affichée, même contrat `onQuizAnswer` | quiz | 4 |
| `LessonSummary` | L'essentiel + fiche mémo imprimable (`@media print`, sans route nouvelle) | §10 | 4 |

Accessibilité de la visionneuse : chaque annotation est un repère cliquable sur l'image
ET une entrée d'une liste ordonnée à côté ; la liste est l'équivalent lisible, le focus
de l'un met l'autre en évidence ; zoom par boutons étiquetés et raccourcis `+` / `-` ;
texte alternatif décrivant le document ; rien ne repose sur la seule couleur.

## 7. Identité visuelle

- Jetons préfixés `.ra` : nuit `#071D32`, bleu profond `#0B304B`, turquoise `#16C7BD`,
  doré `#C6A66A`, blanc `#FFFFFF`, fond éditorial `#F5F7F7`, gris clair `#E9EFF2`.
- **Contraste** : turquoise et doré font environ 2:1 sur fond clair, donc **réservés au
  bandeau nuit** (8,1:1 et 7,4:1) et aux aplats. Sur le fond `#F5F7F7`, l'accent actuel
  de `.lp` (`#0b7d93`) ne fait que 4,47:1 : le texte d'accent passe à `#0a6f83`
  (5,40:1) ; doré de texte `#8a6a12` (4,70:1) ; texte secondaire sur nuit `#B8C7D3`
  (9,87:1). Un test vérifie les paires texte/fond déclarées (AA, 4,5:1).
- Typographie du site : Bespoke Serif pour les titres, Supreme pour le texte,
  `.tabular` (JetBrains Mono) pour les chiffres.
- Surface claire dans le shell sombre, comme `.lp` et la Leçon 7. Mouvement sobre,
  coupé sous `prefers-reduced-motion`.

## 8. Phases

| Phase | Contenu | Critères du cahier (§7) |
|---|---|---|
| 1 — Structure et identité | Enum, aiguillage, assemblage des 10 sections, jetons `.ra`, `LessonHero` (avec le premier extrait, donc le script et le manifeste dès cette phase), `LessonStepper`, `LearningObjectives`, `LearningTimeline`, sections éditoriales restylées, conclusion (liens, fiche `/societes/SNTS`, avertissement), migration 0283 | 1, 9 |
| 2 — Documents authentiques | Extraits restants, manifeste complet, 4 cartes, visionneuse et annotations, module attestation, `ResourceLibrary`, `EtiquetteDonnee` | 2, 3, 4, 11 |
| 3 — Visualisations | Dérivations et tests, indicateurs, compte de résultat, bilan, cascade et carte dividende, tableaux 2025/2024 restylés | 5, 7 |
| 4 — Interactivité | Schéma CA → dividende interactif (données du bloc `flux` existant), simulateur, exercices, quiz, synthèse et fiche mémo | 6, 8 |
| 5 — Finalisation | Passe responsive (360 à 1 440 px), accessibilité (clavier, axe), performances (poids des images, LCP), référencement inchangé vérifié, traçabilité de chaque chiffre, e2e connecté | 10, 12 |

Un plan d'implémentation par phase (`docs/superpowers/plans/`), écrit au début de la
phase. Chaque phase : typecheck, tests, build, captures desktop et mobile sur un
serveur de développement local avec le compte de test Premium, puis vérification en
production après fusion. La migration 0283 est appliquée par moi
(`supabase db query --linked -f`) une fois le déploiement de la phase 1 vérifié en
production, puis contrôlée à la clé publique.

## 9. Tests

- **Purs** (vitest) : dérivations (somme des flux = variation nette publiée exacte ;
  ouverture + variation − clôture ∈ [−1 ; 1] ; actif total = passif total ; marge
  d'exploitation ; simulateur), étiquettes et sources de chaque chiffre affiché.
- **Ancres** : chaque ancre trouve sa section dans `l01-rapport-annuel.json`.
- **Manifeste** : chaque fichier d'extrait existe, chaque zone est dans [0 ; 100] %,
  chaque annotation renvoie à une clé de `sonatel-2025.json`.
- **Éditorial** : aucun chiffre littéral dans `editorial.ts` hors années et dates.
- **Contraste** : paires texte/fond des jetons.
- **E2E connecté** (local, `npm run e2e:connecte`) : la leçon `?lecon=9` montre le H1,
  la barre de progression, puis (phases suivantes) les 4 documents, la cascade et le quiz.

## 10. Risques

| Risque | Parade |
|---|---|
| Migration appliquée avant le déploiement : cours illisible | Ordre imposé (§5.1), en tête de la migration |
| Contenu retouché : composant premium détaché | Repli en rendu standard, test des ancres |
| Droits sur les extraits | Zones recadrées, source, lien vers l'original, jamais le PDF entier |
| Lien officiel mort | Vérifié à chaque livraison ; les extraits restent servis par le site |
| Essai gratuit : seule la leçon ouverte quitte le serveur (`restreindreAEssai`) | L'expérience ne dépend d'aucune autre leçon |
| Poids de la page | WebP dimensionnés, chargement différé hors hero, graphiques en SVG |
| Fiche mémo imprimée | Isolée par un attribut posé le temps de l'impression ; les autres impressions du site ne changent pas |
