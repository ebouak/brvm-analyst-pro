-- ══════════════════════════════════════════════════════════════════════════════
-- 0305_publications_t3_libelles_et_copies.sql
-- Les cinq cas « à vérifier » du collecteur brvm.org (passage à blanc du
-- 2026-12-22), tranchés sur les PDF officiels téléchargés des deux sources.
--
-- 1. Deux libellés BDFIN contredits par leur fichier ET par le document.
--    BERNABE (f362a305…) « 3er semestre 2026 » et FILTISAC (1d3ce828…)
--    « 3e semestre 2026 » : les fichiers s'appellent « 3e trimestre 2026 », le
--    contenu est arrêté au 30 septembre 2026, et brvm.org publie le MÊME
--    fichier (identique octet pour octet) sous « 3e trimestre 2026 ». Un
--    « 3e semestre » n'existe pas : ces deux rapports n'ont jamais été lus par
--    `interim` (aucune provenance, aucun rejet, aucune ligne T3 2026 pour ces
--    sociétés). Le libellé est réaligné sur le document, comme SAPH en 0301 ;
--    dedupe_hash est conservé, la collecte BDFIN (ignoreDuplicates) ne
--    réécrira pas la ligne.
--
-- 2. Quatre copies brvm.org consignées dans publication_copies, motif
--    'meme_fichier' (nouveau) : contenu identique octet pour octet, vérifié par
--    SHA-256 le 2026-12-22. Ni 'meme_url' (URL différentes) ni 'meme_cle'
--    (pour VIVO, la clé de sens ne se lit pas : un document couvre deux
--    trimestres) ne décrivent cette preuve.
--      - BERNABE T3 2026 (brvm.org)            → f362a305…
--      - FILTISAC T3 2026 du 2026-11-02         → 1d3ce828…
--      - VIVO ENERGY « 4ème trimestre 2025 »    → b1705d03… (rapport commun T4 2025 + T1 2026)
--      - VIVO ENERGY « 1er trimestre 2026 »     → b1705d03… (même fichier, suffixe _0)
--
-- Le 5e cas, FILTISAC « 3e trimestre 2026 - (Annule et remplace le précédent) »
-- du 2026-11-05, est un AUTRE document (commentaire de la direction réécrit,
-- tableau complété ; mêmes chiffres) absent de BDFIN : il n'est pas touché ici.
-- Le collecteur l'insère par la voie normale (porte anti-jumeaux comprise).
--
-- Aucune donnée personnelle. Chaque modification est CONDITIONNÉE à l'état
-- constaté : une ligne déjà changée n'est pas touchée.
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

ALTER TABLE public.publication_copies DROP CONSTRAINT IF EXISTS publication_copies_motif_check;
ALTER TABLE public.publication_copies
  ADD CONSTRAINT publication_copies_motif_check CHECK (motif IN ('meme_url', 'meme_cle', 'meme_fichier'));

-- 1. Libellés réalignés sur le document.
UPDATE public.publications
   SET libelle = 'Rapport d''activités - 3e trimestre 2026 - BERNABE CI'
 WHERE id = 'f362a305-c6dd-423c-99cc-cce459513c04'
   AND code = 'BNBC'
   AND libelle = 'Rapport d''activités - 3er semestre 2026 - BERNABE CI'
   AND source_url LIKE '%3e%20trimestre%202026%20-%20BERNABE%20CI.pdf';

UPDATE public.publications
   SET libelle = 'Rapport d''activités - 3e trimestre 2026 - FILTISAC CI'
 WHERE id = '1d3ce828-6e57-4b53-950c-9b6ace18c34e'
   AND code = 'FTSC'
   AND libelle = 'Rapport d''activités - 3e semestre 2026 - FILTISAC CI'
   AND source_url LIKE '%3e%20trimestre%202026%20-%20FILTISAC%20CI.pdf';

-- 1 bis. Les événements dérivés suivent (leçon de 0302 : l'empreinte d'un
--   événement contient son titre). Sans cela, events.yml créerait un SECOND
--   événement pour chaque document (ils sont dans la fenêtre de 180 jours) et
--   dossiers/runEnvoi pourrait ré-annoncer le rapport aux porteurs. Même id,
--   même created_at ; formule sha256(source_type|event_date|title|source_url)
--   vérifiée contre ces deux lignes avant écriture.
UPDATE public.market_events e
   SET title = 'Rapport d''activités - 3e trimestre 2026 - BERNABE CI',
       dedupe_hash = encode(sha256(convert_to(
         e.source_type || '|' || e.event_date::text || '|' ||
         'Rapport d''activités - 3e trimestre 2026 - BERNABE CI' || '|' || e.source_url, 'UTF8')), 'hex')
 WHERE e.id = 'f80d8451-a656-4a88-a998-1b794336e6e8'
   AND e.instrument_code = 'BNBC'
   AND e.source_type = 'publication'
   AND e.title = 'Rapport d''activités - 3er semestre 2026 - BERNABE CI'
   AND e.source_url LIKE '%3e%20trimestre%202026%20-%20BERNABE%20CI.pdf'
   AND NOT EXISTS (
     SELECT 1 FROM public.market_events x
      WHERE x.dedupe_hash = encode(sha256(convert_to(
        e.source_type || '|' || e.event_date::text || '|' ||
        'Rapport d''activités - 3e trimestre 2026 - BERNABE CI' || '|' || e.source_url, 'UTF8')), 'hex'));

UPDATE public.market_events e
   SET title = 'Rapport d''activités - 3e trimestre 2026 - FILTISAC CI',
       dedupe_hash = encode(sha256(convert_to(
         e.source_type || '|' || e.event_date::text || '|' ||
         'Rapport d''activités - 3e trimestre 2026 - FILTISAC CI' || '|' || e.source_url, 'UTF8')), 'hex')
 WHERE e.id = 'd5a8425d-33ce-4bbc-9bc4-9420fd32d96c'
   AND e.instrument_code = 'FTSC'
   AND e.source_type = 'publication'
   AND e.title = 'Rapport d''activités - 3e semestre 2026 - FILTISAC CI'
   AND e.source_url LIKE '%3e%20trimestre%202026%20-%20FILTISAC%20CI.pdf'
   AND NOT EXISTS (
     SELECT 1 FROM public.market_events x
      WHERE x.dedupe_hash = encode(sha256(convert_to(
        e.source_type || '|' || e.event_date::text || '|' ||
        'Rapport d''activités - 3e trimestre 2026 - FILTISAC CI' || '|' || e.source_url, 'UTF8')), 'hex'));

-- 2. Copies consignées vers leur original (qui doit exister, BDFIN, même société).
INSERT INTO public.publication_copies (publication_id, source, source_url, libelle, date_publication, motif)
SELECT b.id, 'brvm.org', c.url, c.libelle, c.date_publication::date, 'meme_fichier'
  FROM (VALUES
    ('f362a305-c6dd-423c-99cc-cce459513c04'::uuid, 'BNBC',
     'https://www.brvm.org/sites/default/files/20261027_-_rapport_dactivites_-_3e_trimestre_2026_-_bernabe_ci.pdf',
     'BERNABE CI : Rapport d''activités - 3e trimestre 2026', '2026-10-27'),
    ('1d3ce828-6e57-4b53-950c-9b6ace18c34e'::uuid, 'FTSC',
     'https://www.brvm.org/sites/default/files/20261102_-_rapport_dactivites_-_3e_trimestre_2026_-_filtisac_ci.pdf',
     'FILTISAC CI : Rapport d''activités - 3e trimestre 2026', '2026-11-02'),
    ('b1705d03-e7ac-4db3-b12e-774e937b1fba'::uuid, 'SHEC',
     'https://www.brvm.org/sites/default/files/20260505_-_rapport_dactivite_-_4eme_trimestre_2025_et_du_1er_trimestre_2026_-_vivo_energy_ci.pdf',
     'VIVO ENERGY CI : Rapport d''activité - 4ème trimestre 2025', '2026-05-05'),
    ('b1705d03-e7ac-4db3-b12e-774e937b1fba'::uuid, 'SHEC',
     'https://www.brvm.org/sites/default/files/20260505_-_rapport_dactivite_-_4eme_trimestre_2025_et_du_1er_trimestre_2026_-_vivo_energy_ci_0.pdf',
     'VIVO ENERGY CI : Rapport d''activité - 1er trimestre 2026', '2026-05-05')
  ) AS c(original, code, url, libelle, date_publication)
  JOIN public.publications b ON b.id = c.original AND b.code = c.code AND b.source = 'bdfin'
ON CONFLICT DO NOTHING;

COMMIT;
