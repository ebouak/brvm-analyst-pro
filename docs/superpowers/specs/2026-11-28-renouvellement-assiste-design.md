# Renouvellement assisté et parcours d'arrêt

Date : 2026-11-28 · Décisions de l'exploitant : modèle C (prépayé par défaut + option),
variante 1 (renouvellement assisté, sans prélèvement), offres a + b + d.

## Constat

WESTBOURSE n'a aucun prélèvement automatique (CGU, `/account/plan`) : un abonnement payant
s'arrête seul à l'échéance ; un rappel part à J-7 (job `pass`). Le Mobile Money ne permet pas
de vrai prélèvement récurrent (chaque échéance demande une validation). Il n'y avait donc rien à
« résilier ».

## Ce qui est livré

- **Option « Renouvellement assisté »** sur `/account/plan`, décochée par défaut, pour un
  abonnement payant actif. Activée, le rappel J-7 devient « votre renouvellement est prêt » avec
  le lien de paiement. **Rien n'est jamais prélevé** sans validation de l'abonné.
- **Parcours d'arrêt** `/account/renouvellement/arreter`, en quatre étapes (comme la référence
  fournie) : détails (accès jusqu'à l'échéance, aucun prélèvement) → raison facultative et
  commentaire (≤ 500 caractères) → options → confirmation.
- **Rétention honnête** : à l'étape « options », une seule proposition adaptée à la raison
  (`offresPour`) — pause d'1 ou 2 mois, ou renouvellement en Premium pour un abonné Platinium —
  et le rappel de ce qui se ferme (alertes actives comptées, dossiers PDF, analyses Premium ;
  niveaux Academy conservés). **Le bouton « Confirmer l'arrêt » est toujours visible** : aucune
  obstruction (en France, la résiliation en ligne doit rester simple depuis juin 2023).
- **Pause** : aucun rappel tant que la pause couvre l'échéance ; à la fin, UN seul message de
  reprise, puis la pause est levée.

## Données (migration 0282, appliquée)

`renouvellements` (état par compte) et `renouvellement_evenements` (journal : active,
desactive, pause, formule_inferieure + raison + commentaire). RLS : lecture propriétaire ;
écritures serveur (service_role) ; clé publique refusée (vérifié : 401 / 42501 en lecture et
écriture). RGPD : consentement (option décochée), intérêt légitime pour la raison ; événements
purgés à 12 mois par le job `pass` ; export `/api/account/export` ; suppression par cascade.

## Code

- Règles pures : `frontend/lib/billing/renouvellement.ts` (testé) et
  `scraper/src/pass/renouvellement.ts` (testé) — deux paquets, à corriger des deux côtés.
- Route : `POST /api/account/renouvellement` (session, validation, abonnement actif requis sauf
  pour arrêter ; arrêter reste toujours possible).
- Job `pass` : variante du rappel, pause, reprises, purge ; erreurs journalisées, jamais
  bloquantes pour les rappels existants.

## Hors champ

Vrai prélèvement par carte (prestataire à confirmer) ; réduction financière ; WhatsApp pour le
lien (e-mail seulement) ; abonnements manuels/CinetPay, qui n'expirent pas encore (0210 non
planifiée) et ne reçoivent donc pas de rappel.
