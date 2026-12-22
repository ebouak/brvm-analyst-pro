-- Opt-out dédié pour le brief quotidien personnalisé du portefeuille
-- (/api/cron/portfolio-digest). Même patron que 0272 (academy_relances) et
-- 0299 (academy_bilan) : actif par défaut, retirable dans notification_prefs.
ALTER TABLE public.notification_prefs
  ADD COLUMN IF NOT EXISTS portfolio_digest boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.notification_prefs.portfolio_digest IS
  'Brief portefeuille quotidien par e-mail (route /api/cron/portfolio-digest). Vrai par défaut, retirable par l''utilisateur.';
