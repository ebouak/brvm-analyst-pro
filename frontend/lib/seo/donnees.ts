import 'server-only';
import { cache } from 'react';
import { createPublicClient } from '@/lib/supabase/public';
import { chargerSgi } from '@/lib/sgi-frais/chargement';
import { slugSgi } from '@/lib/sgi-frais/identite';
import { fourchettesFrais, plusPetitsCours, sgiParPays, type CoursSeance, type FourchettesFrais } from './agregats';
import type { PaysUemoa } from '@/lib/tax/rates';

/**
 * Données des pages SEO (pilier, guides, pages pays), lues à la clé publique :
 * ces pages sont servies sans session. Chaque lecture qui échoue rend `null` ou
 * une liste vide — le bloc concerné disparaît, la page reste servie.
 */

export interface SgiResume {
  nom: string;
  slug: string;
  pays: PaysUemoa;
  /** Le barème relevé mentionne une plateforme de bourse en ligne (même règle que l'annuaire). */
  enLigne: boolean;
}

export interface DonneesSeo {
  sgi: SgiResume[];
  sgiParPays: { pays: PaysUemoa; n: number }[];
  frais: FourchettesFrais | null;
  seance: string | null;
  plusPetits: (CoursSeance & { nom: string | null })[];
  /** Cours de la dernière séance et désignation, par code. */
  cours: Map<string, { cours: number | null; nom: string | null }>;
}

export const donneesSeo = cache(async (): Promise<DonneesSeo> => {
  const db = createPublicClient();

  const [sgiRes, derniere, noms] = await Promise.all([
    chargerSgi().catch(() => null),
    db.from('brvm_actions_daily').select('date_marche').order('date_marche', { ascending: false }).limit(1).maybeSingle(),
    db.from('brvm_instruments').select('code, designation').eq('type', 'action'),
  ]);

  const nomDe = new Map<string, string>(
    ((noms.data ?? []) as { code: string; designation: string | null }[])
      .filter((r) => r.designation)
      .map((r) => [r.code, r.designation as string]),
  );

  const seance = (derniere.data as { date_marche: string } | null)?.date_marche ?? null;
  let lignes: { code: string; cours_jour: number | string | null }[] = [];
  if (seance) {
    const { data } = await db.from('brvm_actions_daily').select('code, cours_jour').eq('date_marche', seance);
    lignes = (data ?? []) as typeof lignes;
  }

  const cours = new Map<string, { cours: number | null; nom: string | null }>();
  for (const l of lignes) {
    const v = l.cours_jour == null ? null : Number(l.cours_jour);
    cours.set(l.code, { cours: v != null && Number.isFinite(v) && v > 0 ? v : null, nom: nomDe.get(l.code) ?? null });
  }
  for (const [code, nom] of nomDe) if (!cours.has(code)) cours.set(code, { cours: null, nom });

  const directory = sgiRes?.directory ?? [];
  const enLigne = new Set(
    (sgiRes?.frais ?? []).filter((f) => f.notes?.toLowerCase().includes('bourse en ligne')).map((f) => f.sgiNom),
  );
  return {
    sgi: directory
      .filter((s) => s.pays)
      .map((s) => ({ nom: s.nom, slug: slugSgi(s), pays: s.pays as PaysUemoa, enLigne: enLigne.has(s.nom) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    sgiParPays: sgiParPays(directory),
    frais: sgiRes ? fourchettesFrais(sgiRes.frais) : null,
    seance,
    plusPetits: plusPetitsCours(lignes).map((c) => ({ ...c, nom: nomDe.get(c.code) ?? null })),
    cours,
  };
});
