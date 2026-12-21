-- 0296 — leads_brvm : plus aucune écriture publique (audit 2026-12-05).
--
-- 0045 ouvrait l'INSERT à anon et authenticated avec `with check (true)`. La
-- route /api/leads, elle, valide le lead, fixe la source, horodate le
-- consentement CÔTÉ SERVEUR et limite à 3 envois / 10 min par IP. Avec la clé
-- publique, n'importe qui pouvait insérer directement dans la table et
-- contourner tout cela : faux consentements, statut et source arbitraires,
-- volume illimité dans l'inbox admin et la liste des prospects du CRM.
--
-- Tous les lecteurs et rédacteurs légitimes passent par service_role
-- (route /api/leads, lib/admin/leads.ts, app/admin/leads/actions.ts,
-- lib/crm/charger.ts, suppression de compte) : rien ne change pour eux.

drop policy if exists "Soumission d'un lead (anon + authenticated)" on public.leads_brvm;

revoke all on table public.leads_brvm from anon, authenticated;
