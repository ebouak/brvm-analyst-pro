# Visite guidée de la formation — emplacements vidéo

Date : 2026-11-29. Statut : livré (PR « Visite guidée »).

## Objectif

Un film de 1 min 58 (voix off française, sous-titres) montre comment la
formation est organisée, en vraies images du site. On le place là où un
visiteur se demande « comment ça marche ? », sans multiplier les films.

## Principe

Un seul film, plusieurs points d'entrée. Tout lit `frontend/lib/academy/visiteGuidee.ts`
(URLs, durée, chapitres, transcription) : aucune copie des données ailleurs.

## Emplacements

1. `/formations` : colonne droite de l'en-tête (variante `entete`). Les deux
   tuiles de chiffres passent en ligne compacte sous les boutons. Données
   structurées `VideoObject` (transcription incluse). Mobile : vidéo sous le texte.
2. Catalogue Academy (`AcademyCatalogCoursera`) :
   - visiteur sans accès : la vidéo rejoint le bandeau « Essai libre inclus » ;
   - compte connecté avec accès et AUCUNE leçon commencée : bandeau « Commencer ici »
     (vidéo + « Commencer la Leçon 0 » + « Trouver mon niveau »). Il disparaît dès
     la première progression. Décision calculée côté serveur (`progress.done`), sans
     localStorage : pas de saut de mise en page.
3. Liens de contexte, qui ouvrent une modale au bon chapitre :
   - barre du cours (`AcademyShell`) : « Comment est organisée une leçon ? » → `lecon` ;
   - introduction de l'examen (`ExamRunner`) : « Comment fonctionnent l'examen et le
     certificat ? » → `examen`.

## Lecteur

`<video controls playsInline preload="none">` natif, piste `<track>` française,
affiche. Pas de lecture automatique avec le son ; depuis un lien de chapitre, la
lecture démarre à l'instant voulu (geste de l'utilisateur). Liste de chapitres
cliquables (chapitre courant surligné), transcription dépliable. À la fin : écran
« Prêt à commencer ? » avec deux boutons (Leçon 0, Trouver mon niveau).
Modale : focus piégé, Échap, clic sur le fond, défilement bloqué.

« Trouver mon niveau » est une bascule locale du catalogue : dans le catalogue le
bouton l'ouvre sur place ; ailleurs il pointe vers `/formations/academy?diagnostic=1`,
que le catalogue lit au montage pour ouvrir le diagnostic.

## Chapitres (secondes)

formations 7,5 · acces-libre 14,3 · parcours 23,9 · niveaux 33,4 · lecon 41,8 ·
video 52,3 · cours 58,2 · simulateurs 64,5 · plateforme 74,9 · quiz 83,7 ·
examen 88,9 · commencer 99,3.

## Mesure

Uniquement `phCapture` (déjà soumis au consentement, sans effet sans accord) :
`visite_guidee_lecture`, `_moitie`, `_fin` (une fois par montage chacun),
`_chapitre {cle}`, `_cta {cible}`. Propriété `variante` sur tous.

## Maintenance

Nouveau rendu du film = nouveau dossier `v2` (jamais d'écrasement) : déposer vidéo
et affiche dans le bucket `academy-lecon0/visite-guidee/v2/`, régénérer
`public/academy/visite-guidee/v2/sous-titres.vtt` depuis le SRT, puis changer
`VERSION`, `CHAPITRES`, `TRANSCRIPTION` et `DUREE`. Sources du film hors dépôt :
`C:\Users\adego\films\academy-maison-eclatee`.

## Contraintes

- Aucun traceur, aucun lecteur ni script tiers : fichier servi par notre stockage.
- Sous-titres en même origine (`public/`), car une piste `<track>` l'exige ; `vtt`
  ajouté à l'exclusion du matcher du middleware pour qu'un visiteur sans compte
  ne reçoive pas un 307 vers /login.
- Aucun changement de la landing (`components/landing`, `components/vitrine`,
  `app/page.tsx`).
