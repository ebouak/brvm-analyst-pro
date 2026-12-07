-- 0298 — Emails de bienvenue : motif « formation » et statut « envoi ».
--
-- Motif 'formation' : remerciement aux acheteurs de la formation complète
-- (user_entitlements 'academy:integrale', vente Chariow payée). Il décrit ce
-- que comprend l'achat et renvoie à la vidéo de présentation. L'abonnement
-- Premium ouvert par cette vente ne déclenche plus, en plus, l'email
-- 'abonnement' (un seul accueil pour un seul achat).
--
-- Statut 'envoi' : trace posée AVANT l'appel à Resend. Si le job meurt ou si
-- l'issue est incertaine, la ligne reste en 'envoi' et le couple n'est JAMAIS
-- renvoyé automatiquement : mieux vaut un remerciement manquant qu'un double.
--
-- Aucune donnée n'est modifiée ni supprimée : on élargit deux contraintes.
--
-- RGPD
--   Données     : inchangées (identifiant, motif, statut, tentatives, erreur
--                 technique ; jamais l'adresse).
--   Finalité    : n'envoyer qu'une fois le remerciement lié à l'achat.
--   Base légale : exécution du contrat (email transactionnel lié à l'achat,
--                 sans offre commerciale, donc sans lien d'opposition).
--   Conservation: durée de vie du compte (suppression en cascade).
--   Droits      : inchangés (lecture titulaire, export, suppression).

alter table public.emails_bienvenue drop constraint if exists emails_bienvenue_motif_check;
alter table public.emails_bienvenue add constraint emails_bienvenue_motif_check
  check (motif in ('inscription', 'abonnement', 'formation'));

alter table public.emails_bienvenue drop constraint if exists emails_bienvenue_statut_check;
alter table public.emails_bienvenue add constraint emails_bienvenue_statut_check
  check (statut in ('envoi', 'envoye', 'echec'));
