# Présentation de la WestBourse Academy — script plan par plan

Compositions : `academy-presentation` (1920×1080) et `academy-presentation-9x16` (1080×1920),
même source : `academy/presentation.json` (voix) + captures réelles de l'Academy.
Durée : 68,7 s (2 061 images à 30 i/s) = signature 2,2 s + 11 plans (≈ 64,3 s) + signature 2,2 s.

## Règles
- **Une idée par plan**, la voix prononce le mot au moment où la puce apparaît.
- **Uniquement le vrai produit** : chaque image est une capture de l'Academy (serveur local, compte de test,
  bandeau cookies refusé, `reducedMotion`). Le nom du titulaire du certificat est **masqué** à la capture
  (`capture-certificat.cjs`).
- **Chiffres comptés, jamais estimés** (base `academy_courses`, lecture seule, 4 niveaux publiés) :
  - 4 niveaux ;
  - 42 leçons (11 + 18 + 8 + 5) ;
  - 618 minutes de lecture déclarées = 10 h 18 → « plus de 10 heures » ;
  - 69 simulateurs (20 + 21 + 23 + 5, méthode de `lib/academy/capsules.ts` : `section.simulation` +
    `section.simulations[]`) — identique aux cartes du catalogue ;
  - 326 questions de quiz de leçon (106 + 95 + 73 + 52) ;
  - examen : 20 questions, seuil 70 % (`lib/academy/exam.ts` : `EXAM_SIZE`, `PASS_THRESHOLD`).
- **Aucun prix, aucune promesse de gain, aucun nombre d'élèves.**
- Badges sur les fenêtres : « Offert » = leçon 1 du niveau 2 (cas Sonatel, régime `compte` de
  `lib/academy/leconsOffertes.ts`) ; « Premium » = contenu derrière le flag `formations` (`acces = 'premium'`
  en base) : leçons 2-4 du niveau 2 et examen.
- Musique originale (`musique.py`, 112 BPM), échantillons CC0 uniquement (vibraphone, marimba, basse, caisse,
  charleston, claps : VSCO 2 CE / VCSL / FreePats).
- Jingle : `seance-modeles/signature.tsx` (modèle verre) + `Sfx carillon`, au début et à la fin.

## Plans
| # | id | Voix | À l'écran | Capture / preuve |
|---|----|------|-----------|------------------|
| 0 | signature | — | W tracé comme une courbe de cours, carillon | `Signature` + `Sfx carillon` (66 images) |
| 1 | hook | « La bourse régionale, enfin expliquée avec ses vraies données. Voici WestBourse Academy. » | « Apprenez la BRVM avec les vraies données. » | `hub.png` — `/formations/academy` |
| 2 | niveaux | « Quatre niveaux, quarante-deux leçons, plus de dix heures de cours. » | **4 niveaux** · 42 leçons · puces des 4 niveaux | `hub-b.png` — cartes de niveaux (11/18/8/5 leçons) |
| 3 | formats | « Texte premium, vidéo avec présentatrice sur certaines leçons, mode présentation, fiche mémo imprimable. » | 3 fenêtres | `notes.png` (vidéo de leçon + présentatrice), `presentation.png` (SlideDeck), `fiche.png` (« Fiche mémo », bouton PDF dans FicheRevision) |
| 4 | donnees | « Des chiffres réels et datés : les comptes publiés de Sonatel et de la Société Générale Côte d'Ivoire, les cours de la BRVM. » | puces sourcées | `cas.png` (communiqué Sonatel 16/02/2026), `banque-cascade.png` (SGBCI 2025, source en pied) |
| 5 | simulateurs | « Soixante-neuf simulateurs interactifs : changez un chiffre, le résultat suit. Un PER, un dividende net, une banque sous tension. » | **69** simulateurs ; surlignage du résultat | `dividende.png`, `per.png`, `labo.png`, `banque-labo.png` |
| 6 | exercices | « Des exercices et des mises en situation. Refaites les calculs de Sonatel, puis vérifiez votre résultat. » | surlignage des boutons « Vérifier » | `enquete.png` (EnqueteAnalyste), `per-pas.png` |
| 7 | quiz | « Un quiz à chaque leçon : trois cent vingt-six questions, avec la correction expliquée. » | **326** questions ; bonne réponse surlignée | `quiz-avant.png` / `quiz-apres.png` (QcmBlock, explication affichée) |
| 8 | revision | « Flashcards de révision, notes, objectif du jour, progression : tout pour retenir. » | 2 fenêtres | `flashcards.png` (Formule / À retenir / Piège / Lexique), `notes.png` (volet Notes + « Objectif du jour ») |
| 9 | examen | « Un examen de vingt questions par niveau, seuil de soixante-dix pour cent. Puis un certificat vérifiable en ligne, à ajouter sur LinkedIn. » | **20 questions**, seuil 70 % surligné | `examen.png`, `certificat-public.png` (nom et référence masqués, QR flouté) |
| 10 | offre | « La leçon un est offerte. Le cas Sonatel s'ouvre avec un compte gratuit. Le reste est Premium. » | 3 puces | `catalogue.png` (« Cours gratuits en accès libre ») |
| 11 | fin | « WestBourse Academy. Apprenez la BRVM avec les vrais chiffres. » | carte finale : westbourse.com/formations + « Information, pas un conseil en investissement. » | — |
| 12 | signature | — | W tracé, carillon | `Signature` + `Sfx carillon` |

## Atouts écartés (non démontrés dans le code ou non vérifiables à l'image)
- « Neuf exercices du jour » : `ExerciseId` en liste neuf types, mais aucun n'a été capturé en situation ;
  l'affirmation n'est donc pas faite.
- Aucun nombre de flashcards annoncé : le compteur de l'écran (145 cartes) est celui d'un seul niveau.
- Vidéo présentatrice : montrée sur la leçon 1 du niveau 2 seulement, d'où « sur certaines leçons ».

## Production
```bash
# capture (serveur : cd frontend && npx next dev -p 3120 ; sessions : node scripts/qa-sessions-locales.mjs)
node remotion/academy/capture-presentation.cjs && node remotion/academy/capture-presentation2.cjs
node remotion/academy/capture-quiz.cjs && node remotion/academy/capture-hub.cjs
node remotion/academy/capture-certificat.cjs <id-de-certificat-public>
# voix + musique
cd remotion && node academy-voix.mjs presentation --denise
python academy/musique.py 74 public/academy/presentation/musique.wav
# rendu + finition (-14 LUFS, .srt, planche)
npx remotion render index.ts academy-presentation out/raw-16x9.mp4 --codec h264 --crf 18
npx remotion render index.ts academy-presentation-9x16 out/raw-9x16.mp4 --codec h264 --crf 18
node academy-presentation.mjs
```
