-- ══════════════════════════════════════════════════════════════════════════════
-- 0307_bicb_serie_ifrs.sql
-- BIIC (BICB) : une seule norme comptable dans la série intermédiaire.
--
-- Constat du 2026-12-23. Les rapports d'activités 2025 de la BIIC (2e et 3e
-- trimestre 2025, brvm.org, insérés ce jour) sont établis en normes bancaires
-- LOCALES. Depuis 2026, la banque publie en IFRS (IAS 34) : 1er trimestre,
-- 1er semestre et 3e trimestre 2026. Les comptes annuels 2025 en base sont
-- IFRS aussi (le rapport T3 2026 en donne 59 % du résultat net, soit 36,2 Md).
--
-- Les deux normes divergent fortement sur 2025, surtout par le coût du risque :
--   1er semestre 2025 : 7 903 M (locales) contre 16 565 M (IFRS, comparatif du
--   rapport S1 2026 : 18 368 M, « +11 % ») ;
--   9 mois 2025 : 13,1 Md (locales) contre 12 963 M (IFRS, comparatif T3 2026).
-- Lus tels quels, ces rapports ont remplacé le comparatif IFRS du 1er semestre
-- 2025 : l'écran aurait affiché +132 % sur le 1er semestre 2026, la banque
-- annonce +11 %.
--
-- Correctif, sans aucun chiffre saisi :
--   1. les deux rapports en normes locales sont mémorisés comme REJETÉS
--      (interim_rejets, version courante des contrôles) : le cron ne les relit
--      plus ;
--   2. les périodes qu'ils ont écrites (2024-S1, 2024-T3, 2025-S1, 2025-T3) sont
--      retirées avec leur provenance ;
--   3. la provenance des rapports IFRS S1 2026 et T3 2026 est retirée : le job
--      `interim BICB` les relit et leurs colonnes comparatives remplissent 2025
--      dans la même norme que le reste de la série. Les lignes 2026 sont
--      simplement réécrites par la même extraction.
--
-- Conditionnel : chaque suppression ne vise que des lignes dont la provenance
-- pointe vers ces publications précises.
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

-- 1. Rapports en normes locales : rejetés, avec le motif.
INSERT INTO public.interim_rejets (publication_id, version_controles, source_url, ref_revenu_total, motifs, extracteur)
SELECT p.id, '2026-12-22.1', p.source_url,
       (SELECT a.revenu_total FROM public.income_statements a
         WHERE a.code = 'BICB' AND a.type_periode = 'annuel' AND a.periode = '2024'),
       ARRAY['norme_locale : la série BICB est en IFRS depuis 2026 (comptes annuels 2025 compris) ; ce rapport 2025 est en normes bancaires locales, ses chiffres ne sont pas comparables (0307)'],
       'manuel (0307)'
  FROM public.publications p
 WHERE p.code = 'BICB'
   AND p.id IN ('38426b01-6fbb-440b-bc4c-1137e70bdd67',   -- 2e trimestre 2025
                'e77f7aa6-4155-4d47-b740-7fb1f5f716d1')   -- 3e trimestre 2025
ON CONFLICT (publication_id, version_controles) DO NOTHING;

-- 2. Périodes écrites par ces rapports : retirées.
DELETE FROM public.income_statements s
 WHERE s.code = 'BICB'
   AND s.periode IN ('2024-S1', '2024-T3', '2025-S1', '2025-T3')
   AND EXISTS (SELECT 1 FROM public.provenance_exercice pe
                WHERE pe.code = 'BICB' AND pe.periode = s.periode AND pe.table_cible = 'income_statements'
                  AND pe.publication_id IN ('38426b01-6fbb-440b-bc4c-1137e70bdd67', 'e77f7aa6-4155-4d47-b740-7fb1f5f716d1'));

DELETE FROM public.balance_sheets b
 WHERE b.code = 'BICB'
   AND b.periode IN ('2024-S1', '2024-T3', '2025-S1', '2025-T3')
   AND EXISTS (SELECT 1 FROM public.provenance_exercice pe
                WHERE pe.code = 'BICB' AND pe.periode = b.periode AND pe.table_cible = 'balance_sheets'
                  AND pe.publication_id IN ('38426b01-6fbb-440b-bc4c-1137e70bdd67', 'e77f7aa6-4155-4d47-b740-7fb1f5f716d1'));

DELETE FROM public.provenance_exercice
 WHERE code = 'BICB'
   AND publication_id IN ('38426b01-6fbb-440b-bc4c-1137e70bdd67', 'e77f7aa6-4155-4d47-b740-7fb1f5f716d1');

-- 3. Rapports IFRS S1 2026 et T3 2026 : à relire, pour leurs comparatifs 2025.
DELETE FROM public.provenance_exercice
 WHERE code = 'BICB'
   AND periode IN ('2026-S1', '2026-T3')
   AND publication_id IN ('ded41e9f-a81a-4fd1-9550-5e5933fd2dd8',   -- 1er semestre 2026 (IFRS)
                          '4b8743f7-b16a-4b11-8ecf-3f93941fcb6d');  -- 3e trimestre 2026 (IFRS)

COMMIT;
