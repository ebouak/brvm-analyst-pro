-- 0303 — Copies de publications écartées par la porte anti-jumeaux.
--
-- Contexte : `publications` reçoit désormais deux sources (BDFIN et les pages
-- « rapports des sociétés cotées » de www.brvm.org). Une trentaine de
-- consommateurs traitent chaque LIGNE comme un document distinct ; un même
-- PDF présent deux fois y serait relu et payé deux fois, compté ou annoncé deux
-- fois. La porte (scraper/src/publications/sens.ts, appliquée dans
-- repository.upsertPublicationsDetail) n'insère donc pas un document déjà
-- présent sous l'autre source. Cette table garde la trace de la copie écartée :
-- quelle URL, sous quel libellé, rattachée à quelle publication conservée.
--
-- Aucune donnée personnelle. Lecture et écriture : service_role seul (RLS sans
-- policy, droits retirés à anon et authenticated — les TROIS rôles, cf. 0093).
-- Conservation : suit la publication (ON DELETE CASCADE).
--
-- Reprise : trois rapports SICOR saisis à la main depuis brvm.org le
-- 2026-11-10 existaient déjà sous BDFIN. Aucune table ne les référence
-- (provenance, rejets, agrégats, événements, notations : vérifié le
-- 2026-12-22, et revérifié par la garde du DELETE). Ils sont consignés ici
-- comme copies, puis retirés.

CREATE TABLE IF NOT EXISTS public.publication_copies (
  publication_id   uuid        NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  source           text        NOT NULL,
  source_url       text        NOT NULL,
  libelle          text,
  date_publication date,
  motif            text        NOT NULL CHECK (motif IN ('meme_url', 'meme_cle')),
  vu_le            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (publication_id, source_url)
);

COMMENT ON TABLE public.publication_copies IS
  'Copie d''une publication écartée par la porte anti-jumeaux (même document sous une autre source). Écriture : scraper (service_role).';

ALTER TABLE public.publication_copies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.publication_copies FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.publication_copies TO service_role;

BEGIN;

-- Les trois jumeaux SICOR (copie brvm.org → original BDFIN), relevés le
-- 2026-12-22 : rapports annuels 2022 et 2023 (même titre), et rapport annuel
-- daté du 2026-06-12 (même date, même nom de fichier « exercice 2025 », titre
-- « Exercice 2024 » des deux côtés — clé contestée, donc invisible à la porte).
CREATE TEMP TABLE _jumeaux_sicor (copie uuid PRIMARY KEY, original uuid NOT NULL) ON COMMIT DROP;
INSERT INTO _jumeaux_sicor VALUES
  ('01aa4980-1bfa-4ff3-865c-124fed6af13a', '6a421af4-6c88-4027-9507-8519392c08df'),
  ('85b22aa9-b981-4001-9a93-5b8d29104d4e', '863983ce-6529-42a3-ab5d-7b0aced6a9fd'),
  ('48f5f0c2-9d8f-4060-9cb4-d942e852be00', 'ff2d0569-bd91-4471-9e75-e03c71de6d94');

-- Consignées vers leur original (qui doit être SICC, BDFIN, même date)…
INSERT INTO public.publication_copies (publication_id, source, source_url, libelle, date_publication, motif)
SELECT b.id, c.source, c.source_url, c.libelle, c.date_publication, 'meme_cle'
  FROM _jumeaux_sicor j
  JOIN public.publications c ON c.id = j.copie AND c.code = 'SICC' AND c.source = 'brvm.org'
  JOIN public.publications b ON b.id = j.original AND b.code = 'SICC' AND b.source = 'bdfin'
   AND b.date_publication = c.date_publication
ON CONFLICT DO NOTHING;

-- …puis retirées, seulement si rien ne les référence et si la copie est consignée.
DELETE FROM public.publications c
 USING _jumeaux_sicor j
 WHERE c.id = j.copie
   AND c.code = 'SICC' AND c.source = 'brvm.org'
   AND EXISTS (SELECT 1 FROM public.publication_copies k WHERE k.source_url = c.source_url)
   AND NOT EXISTS (SELECT 1 FROM public.provenance_exercice p WHERE p.publication_id = c.id)
   AND NOT EXISTS (SELECT 1 FROM public.interim_rejets r WHERE r.publication_id = c.id)
   AND NOT EXISTS (SELECT 1 FROM public.indicateur_source i WHERE i.publication_id = c.id OR i.document_url = c.source_url)
   AND NOT EXISTS (SELECT 1 FROM public.market_events e WHERE e.source_url = c.source_url)
   AND NOT EXISTS (SELECT 1 FROM public.notations_publiees n WHERE n.source_url = c.source_url);

COMMIT;
