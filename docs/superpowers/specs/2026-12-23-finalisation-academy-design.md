# Finalisation des changements Academy

## Contexte

La branche `main` contient des changements non commités autour de trois parcours
Academy:

- répétition espacée des flashcards;
- scénarios BRVM à l'aveugle avec mesure de calibration;
- comparateur d'une valeur par rapport aux données déjà affichées dans une
  leçon.

Ces changements sont présents dans le frontend, avec deux modules purs déjà
testés:

- `frontend/lib/academy/revision.ts`;
- `frontend/lib/academy/scenarios.ts`.

Les API et composants associés au comparateur doivent être conservés, testés
comme une unité complète et intégrés sans modifier les données de marché.

## Objectif

Livrer un lot Academy cohérent, vérifié et sans régression. Aucun nouveau modèle
de données ni aucun stockage serveur n'est nécessaire.

## Périmètre

### Inclus

- Flashcards de révision avec clés de carte stables, niveaux J+1/J+3/J+7/J+21
  et persistance locale.
- Scénarios historiques à l'aveugle avec niveau de certitude, révélation du cas
  et bilan de calibration.
- Comparateur de valeur en lecture seule, limité aux vues déjà prises en charge
  par `DonneesReelles`.
- Accès depuis la page formations et le catalogue Academy.
- Validation par tests purs, typecheck frontend, puis build complet si possible.
- Corrections strictement nécessaires pour rendre le lot cohérent.

### Exclus

- Modification du moteur de scoring ou des données BRVM.
- Synchronisation du progrès Academy avec Supabase.
- Création de nouvelles tables ou migrations.
- Refactorisation générale des composants Academy sans lien direct avec le lot.
- Refonte graphique hors des surfaces déjà touchées.

## Architecture

### Révision espacée

`FicheRevision` orchestre l'interface. `revision.ts` reste une couche pure:

- normalise les clés par catégorie et recto;
- calcule les paliers et échéances;
- filtre les cartes dues;
- borne les valeurs restaurées depuis `localStorage`;
- calcule les compteurs et statistiques.

L'état reste local au navigateur. Une perte de stockage ne bloque pas la
révision; l'état continue en mémoire pour la session active.

### Scénarios à l'aveugle

`ScenariosAveugles` orchestre le parcours. `scenarios.ts` contient les cas
factuels, le bilan de calibration et le parseur robuste de l'état local.

Chaque scénario expose une option correcte unique. Une réponse est persistée
seulement après validation. Une erreur de parsing ne remplace pas l'état actuel
par des données invalides.

### Comparateur

Le comparateur n'écrit aucune donnée utilisateur dans la base. Il appelle les
routes API Academy déjà prévues pour lire une série réelle, puis compare
uniquement les valeurs qui peuvent être calculées sans interpolation.

Une valeur absente reste absente. Aucun zéro, cours précédent, ratio neutre ou
conclusion financière ne doit être inventé pour masquer une lacune.

## Flux

1. L'utilisateur ouvre une fiche mémo ou une leçon Academy.
2. Les données de cours/leçon existantes alimentent les composants locaux.
3. Pour les flashcards, l'état est lu depuis `localStorage`, puis mis à jour après
   chaque réponse.
4. Pour les scénarios, l'utilisateur choisit une option et un niveau de
   certitude, puis reçoit la révélation factuelle.
5. Pour le comparateur, la valeur demandée est lue par une route serveur puis
   rendue dans le format déjà prévu par `DonneesReelles`.
6. Les tests vérifient les fonctions pures et la compilation des surfaces.

## Gestion des erreurs

- JSON invalide dans `localStorage`: état vide ou valeurs sûres par défaut.
- Tableau vide ou carte hors index: aucune carte affichée, pas d'exception.
- Valeur ou série manquante côté API: retour neutre ou état vide explicite.
- Typecheck/build en échec: le lot n'est pas committé avant diagnostic et
  correction.
- Modifications hors périmètre présentes dans le worktree: elles restent
  intactes et ne sont pas incluses dans le commit.

## Vérification

Commandes minimales:

```bash
cd frontend
npm test -- --run lib/academy/revision.test.ts lib/academy/scenarios.test.ts
npm run typecheck
npm run build
```

La validation doit aussi vérifier que les routes du comparateur répondent avec
les états attendus, vide et normal, sans requête Supabase exposant une clé
privée au navigateur.

## Critères d'acceptation

- Les clés de révision restent stables lors d'un réordonnancement ou d'un ajout
  de cartes.
- Les paliers et dates dues sont cohérents avec J+1/J+3/J+7/J+21.
- Les scénarios acceptent seulement une bonne option déclarée dans leurs données.
- Le bilan de calibration ne provoque aucune division par zéro.
- Le comparateur ne produit aucune donnée fictive sur une absence.
- Les modifications suivies et les nouveaux fichiers Academy passent le
  typecheck.
- Le build frontend est vert ou les erreurs sont documentées comme bloquantes
  avec leur source exacte.
