-- ════════════════════════════════════════════════════════════════════════
-- 0286_academy_lecon3_pb_roe_experience.sql
-- Leçon 3 du Niveau 2 « P/B, ROE et rendement » : expérience premium dédiée
-- « Financial Lab », phase 1 (modèle des Leçons 1 et 2, migrations 0283/0284).
-- ⚠️ À appliquer APRÈS déploiement du frontend ET validation des captures par
--    l'exploitant : un schéma qui ignore 'pb-roe' refuserait le contenu du
--    cours entier.
-- Seule la clé `experience` est ajoutée ; aucun texte ne change.
-- Retour arrière : content #- '{lessons,10,experience}'.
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

  IF (v_content->'lessons'->10->>'titre') IS DISTINCT FROM 'Leçon 3 — P/B, ROE et rendement : les ratios complémentaires' THEN
    RAISE EXCEPTION 'Migration 0286 interrompue : leçon en position 10 inattendue (%)',
      v_content->'lessons'->10->>'titre';
  END IF;

  IF coalesce(v_content->'lessons'->10->>'experience', '') <> '' THEN
    RAISE EXCEPTION 'Migration 0286 interrompue : expérience déjà posée (%)',
      v_content->'lessons'->10->>'experience';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,10,experience}', '"pb-roe"'::jsonb)
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
