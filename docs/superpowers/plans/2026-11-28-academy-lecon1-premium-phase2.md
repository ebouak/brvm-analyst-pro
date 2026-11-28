# Leçon 1 premium — Phase 2 (documents authentiques) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Exécuté en ligne dans la session qui l'a écrit (décision de l'exploitant : « faire les meilleurs choix »).

**Goal:** Les quatre pièces en cartes authentiques, une visionneuse annotée (zoom, onglets, annotations accessibles) pour le compte de résultat, le bilan, les flux + l'affectation du résultat et l'attestation des commissaires, une bibliothèque de ressources, une étiquette de donnée.

**Architecture:** Le script `scripts/academy/extraits_sonatel_2025.py` devient la source de vérité géométrique : il recadre neuf extraits, calcule chaque zone d'annotation DEPUIS le PDF et vérifie que le chiffre imprimé sur la ligne annotée égale celui de `sonatel-2025.json` (un écart arrête tout). Il écrit `lib/academy/cas/sonatel-2025.extraits.json`. Les mots (onglets, textes alternatifs, explications) vivent dans `lib/academy/cas/sonatel2025Textes.ts`, sans aucun chiffre ; les valeurs viennent de la source vérifiée. `SectionLecon` reçoit des emplacements optionnels (`slots`) : l'expérience y insère ses composants sans réécrire le rendu standard.

**Tech Stack:** PyMuPDF + Pillow, Next.js 15 / React 19, `<dialog>` natif pour le zoom, vitest + rendu statique.

Spec : `docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md` (§4, §5.4, §6, §8 phase 2).

## Choix arrêtés

| Choix | Raison |
|---|---|
| Zones et chiffres tirés du PDF par le script, comparés à la source | Plus de coordonnées mesurées à la main ; critère 11 (authenticité) et 5 (exactitude) prouvés à chaque génération |
| Attestation coupée avant les signatures | Les noms des associés n'apprennent rien ; minimisation |
| Ligne « Dividendes versés aux actionnaires minoritaires » non annotée | Son libellé ne dit pas ce que le montant additionne : on n'affirme pas |
| Repères de l'image décoratifs (`aria-hidden`), liste ordonnée = commande accessible | Pas de double annonce au lecteur d'écran ; la liste porte titre, explication, valeur, étiquette |
| Zoom dans un `<dialog>` natif (×1, ×1,5, ×2, touches + / −, Échap) | Piège du focus et fermeture gérés par le navigateur ; défilement pour se déplacer sur mobile |
| Vignettes dédiées (560 px, ≈ 25 ko) pour les cartes | Les extraits complets (≈ 150 ko) ne se chargent qu'à leur section |
| Bibliothèque : document officiel + pages WestBourse seulement | Règle Academy : aucun site tiers hors comptes officiels |

## Tâches

1. **Script** : neuf extraits (pages 20, 22, 23, 24, 25, 27, 29 ×2, 30), lignes de tableau repérées par libellé exact + colonne 2025 séparée par l'en-tête, phrases par `search_for`, vérification chiffre PDF = source, vignettes, manifeste JSON. Lancer : 35 annotations vérifiées.
2. **Données** : `chiffre.ts` (catégories publié / calculé / exemple, format), `sonatel2025.ts` (lecture typée de la source), `sonatel2025Textes.ts`, `documents.ts` réécrit (`extrait(id)`, légende construite depuis le manifeste). Tests : manifeste ↔ identifiants, fichiers et poids, zones dans [0 ; 100], textes pour chaque annotation et aucun orphelin, valeur source = valeur PDF, aucun chiffre dans les textes.
3. **Composants** `components/academy/finance/` : `EtiquetteDonnee`, `FinancialDocumentCard`, `FinancialDocumentViewer` (+ `finance.css`) ; `components/academy/premium/ResourceLibrary`. Tests de rendu.
4. **`SectionLecon`** : `slots` optionnels (`points`, `etapes`, `avantBlocs`, `apresBlocs`), rendu inchangé sans eux.
5. **Expérience** : §1 cartes (vignette + lien vers la section du document), §3 frise via `slots.etapes`, §4 à §7 visionneuses, §8 bibliothèque ; bandeau sur l'annotation `cr-net` générée. Test : tout le texte des points reste rendu, quatre visionneuses, liens internes vers des routes existantes.
6. **Vérification** : tsc, vitest complet, rendu local avec le compte de test (desktop + mobile, zoom ouvert), PR, fusion sur CI verte, contrôle en production.
