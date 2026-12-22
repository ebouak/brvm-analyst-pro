-- 0302 — Réaligner l'événement NEIC « 3e trimestre 2026 » sur l'URL corrigée par 0301.
--
-- Pourquoi : l'empreinte d'un événement dérivé d'une publication
-- (scraper/src/events/repository.ts, dedupeHash) contient source_url. La
-- migration 0301 a rattaché la publication 645f14db au vrai rapport du
-- 3e trimestre (brvm.org) ; au passage suivant d'events.yml,
-- deriveEventsFromPublications aurait produit une empreinte nouvelle, donc un
-- SECOND événement pour le même document — et dossiers/runEnvoi, qui lit les
-- événements récents par created_at, aurait pu ré-annoncer ce rapport aux
-- porteurs de NEIC.
--
-- Correctif : l'événement existant (même id, même created_at) reçoit la nouvelle
-- URL et l'empreinte que le code calculera pour elle. Formule SQL vérifiée
-- contre les empreintes en base avant écriture :
--   sha256(source_type|event_date|title|source_url), hex, UTF-8.
--
-- Conditionnel : ne touche que la ligne encore porteuse de l'ancienne URL ; sans
-- effet si une ligne porte déjà la nouvelle empreinte (contrainte unique).
--
-- Leçon : toute correction de publications.source_url doit réaligner
-- l'événement dérivé dans la même migration.

BEGIN;

UPDATE public.market_events e
   SET source_url  = 'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf',
       dedupe_hash = encode(sha256(convert_to(
         e.source_type || '|' || e.event_date::text || '|' || e.title || '|' ||
         'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf',
         'UTF8')), 'hex')
 WHERE e.id = 'a65995ea-4d04-4e19-bcfa-48bb14f19498'
   AND e.instrument_code = 'NEIC'
   AND e.source_type = 'publication'
   AND e.title = 'Rapport d''activités - 3e trimestre 2026 - NEI-CEDA CI'
   AND e.source_url = 'https://bfin.brvm.org/0/Communiques_emetteurs/20261030%20-%20Rapport%20d''activit%C3%A9s%20-%201er%20semestre%202026%20-%20NEI-CEDA%20CI.pdf'
   AND NOT EXISTS (
     SELECT 1 FROM public.market_events x
      WHERE x.dedupe_hash = encode(sha256(convert_to(
        e.source_type || '|' || e.event_date::text || '|' || e.title || '|' ||
        'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf',
        'UTF8')), 'hex'));

COMMIT;
