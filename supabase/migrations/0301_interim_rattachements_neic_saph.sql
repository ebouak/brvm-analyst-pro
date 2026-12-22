-- ══════════════════════════════════════════════════════════════════════════════
-- 0301_interim_rattachements_neic_saph.sql
-- Deux publications dont le PDF ne correspond pas au libellé, et un semestre
-- faux qui en découle. Constat et preuves du 2026-12-22 (PDF officiels lus).
--
-- 1. NEIC — « Rapport d'activités - 3e trimestre 2026 - NEI-CEDA CI »
--    (645f14db…) pointait vers le PDF du 1ER SEMESTRE 2026, comme la ligne du
--    semestre (2858e8d7…). Le vrai rapport du 3e trimestre est publié par la
--    BRVM : brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf
--    (CA 3 156 962 631, RN 90 197 799 au 30/09/2026). Seule l'URL change :
--    dedupe_hash est conservé, le collecteur (ignoreDuplicates) ne réécrira pas
--    la ligne.
--
-- 2. SAPH (SPHC) — « Rapport d'activités - 1er semestre 2026 - SAPH CI »
--    (2dc6cff5…) pointe vers « 20261013 - Rapport d'activités - 3e trimestre
--    2026 - SAPH CI.pdf », dont le titre est « RAPPORT D'ACTIVITE AU 30
--    SEPTEMBRE 2026 » (Jan-Sept 2026 : CA 232 474 M, RN 9 703 M). Le fichier
--    fait foi : le libellé est réaligné sur son contenu (dedupe_hash conservé).
--
-- 3. SAPH 2026-S1 en base = ces chiffres de NEUF MOIS (232 474 000 000 /
--    9 703 000 000), extraits le 2026-10-19 depuis le PDF ci-dessus (seule
--    income_statements, aucune ligne de bilan). Le vrai semestre (publication
--    df9a9fec…, « arrêté semestriel au 30 juin 2026 ») vaut CA 138 173 M et
--    RN 2 206 M. La ligne fausse et sa provenance sont RETIRÉES : un trou
--    déclaré vaut mieux qu'un chiffre faux. Le passage suivant de `interim`
--    lit le vrai rapport (il n'est plus masqué par la ligne mal étiquetée, plus
--    récente) et réécrit 2026-S1 sous les nouveaux garde-fous. Valeurs
--    retirées gardées ici pour mémoire.
--
-- Chaque modification est CONDITIONNÉE à l'état constaté : si la ligne a déjà
-- changé, elle n'est pas touchée.
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

-- 1. NEIC T3 2026 : le bon document.
UPDATE public.publications
   SET source_url = 'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf'
 WHERE id = '645f14db-3d15-4e2d-b588-0e9bfcc74ab6'
   AND code = 'NEIC'
   AND source_url = 'https://bfin.brvm.org/0/Communiques_emetteurs/20261030%20-%20Rapport%20d''activit%C3%A9s%20-%201er%20semestre%202026%20-%20NEI-CEDA%20CI.pdf';

-- 2. SAPH : le libellé suit le contenu du fichier.
UPDATE public.publications
   SET libelle = 'Rapport d''activités - 3e trimestre 2026 - SAPH CI'
 WHERE id = '2dc6cff5-480d-4f68-aa07-51d74eadc463'
   AND code = 'SPHC'
   AND libelle = 'Rapport d''activités - 1er semestre 2026 - SAPH CI'
   AND source_url LIKE '%3e%20trimestre%202026%20-%20SAPH%20CI.pdf';

-- 3. SAPH 2026-S1 : retirer les chiffres de neuf mois rangés en semestre.
DELETE FROM public.provenance_exercice
 WHERE code = 'SPHC'
   AND periode = '2026-S1'
   AND publication_id = '2dc6cff5-480d-4f68-aa07-51d74eadc463'
   AND confiance = 'extrait';

DELETE FROM public.income_statements
 WHERE code = 'SPHC'
   AND periode = '2026-S1'
   AND type_periode = 'semestriel'
   AND revenu_total = 232474000000
   AND resultat_net = 9703000000;

COMMIT;
