-- ════════════════════════════════════════════════════════════════════════
-- 0288_academy_lecon4_banque_experience.sql
-- Leçon 4 du Niveau 2 « Analyser une banque cotée » : expérience premium dédiée,
-- phase 1 (modèle des Leçons 1 à 3, migrations 0283/0284/0286).
-- ⚠️ À appliquer APRÈS déploiement du frontend ET validation des captures par
--    l'exploitant, et APRÈS 0287 (contenu enrichi) : un schéma qui ignore
--    'banque' refuserait le contenu du cours entier, et l'expérience attend les
--    douze sections de 0287 (sans elles, les ateliers se détachent proprement
--    mais la leçon perd l'essentiel de son intérêt).
-- Seule la clé `experience` est ajoutée ; aucun texte ne change.
-- Retour arrière : content #- '{lessons,11,experience}'.
-- ════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_content jsonb;
BEGIN
  SELECT content INTO v_content
  FROM public.academy_courses
  WHERE slug = 'academy-niveau-2-fondamental'
  FOR UPDATE;

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'Cours academy-niveau-2-fondamental introuvable';
  END IF;

  IF (v_content->'lessons'->11->>'titre') IS DISTINCT FROM 'Leçon 4 — Analyser une banque cotée' THEN
    RAISE EXCEPTION 'Migration 0288 interrompue : leçon en position 11 inattendue (%)',
      v_content->'lessons'->11->>'titre';
  END IF;

  IF jsonb_array_length(v_content->'lessons'->11->'sections') <> 12 THEN
    RAISE EXCEPTION 'Migration 0288 interrompue : 0287 (contenu enrichi) n''est pas appliquée (% sections)',
      jsonb_array_length(v_content->'lessons'->11->'sections');
  END IF;

  IF coalesce(v_content->'lessons'->11->>'experience', '') <> '' THEN
    RAISE EXCEPTION 'Migration 0288 interrompue : expérience déjà posée (%)',
      v_content->'lessons'->11->>'experience';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,11,experience}', '"banque"'::jsonb)
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
