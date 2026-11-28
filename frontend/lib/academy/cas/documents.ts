import manifeste from './sonatel-2025.extraits.json';
import type { Chiffre } from './chiffre';
import { EXERCICE_SONATEL, valeurSonatel2025 } from './sonatel2025';
import { TEXTES_ANNOTATIONS, TEXTES_EXTRAITS } from './sonatel2025Textes';

/**
 * Extraits authentiques du communiqué Sonatel « Résultats financiers 2025 ».
 * Géométrie et vérification : sonatel-2025.extraits.json, GÉNÉRÉ par
 * scripts/academy/extraits_sonatel_2025.py (chaque chiffre annoté y est comparé
 * au PDF). Ce n'est PAS le rapport annuel complet : pas de notes annexes.
 */
export const SOURCE_SONATEL_2025 = {
  document: 'Groupe Sonatel : Résultats financiers 2025',
  publieLe: '2026-02-16',
  url: manifeste.source.url,
  sha256: manifeste.source.sha256,
  pages: manifeste.source.pages,
} as const;

export const IDS_EXTRAITS = [
  'compte-de-resultat',
  'bilan-actif',
  'bilan-passif',
  'flux-activite',
  'flux-financement',
  'affectation',
  'attestation-titre',
  'attestation-perimetre',
  'attestation-chiffres',
  'attestation-conclusion',
] as const;
export type IdExtrait = (typeof IDS_EXTRAITS)[number];

export interface ZoneAnnotee {
  id: string;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface AnnotationDocument extends ZoneAnnotee {
  numero: number;
  titre: string;
  texte: string;
  chiffre: Chiffre | null;
}

export interface ExtraitDocument {
  id: IdExtrait;
  fichier: string;
  vignette: string | null;
  largeur: number;
  hauteur: number;
  pagePdf: number;
  onglet: string;
  alt: string;
  legende: string;
  annotations: AnnotationDocument[];
}

interface AnnotationBrute extends ZoneAnnotee {
  donnee?: [string, string];
  valeurPdf?: number;
  unite?: string;
  perimetre?: string;
}

interface ExtraitBrut {
  pagePdf: number;
  fichier: string;
  vignette: string | null;
  largeur: number;
  hauteur: number;
  annotations: AnnotationBrute[];
}

const BRUTS = manifeste.extraits as unknown as Record<string, ExtraitBrut>;

const DATE_PUBLICATION = new Date(`${SOURCE_SONATEL_2025.publieLe}T00:00:00Z`).toLocaleDateString('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Chiffre d'une annotation, lu dans la source vérifiée ; null s'il ne concorde pas avec le PDF. */
function chiffreDe(a: AnnotationBrute): Chiffre | null {
  if (!a.donnee || a.valeurPdf === undefined || !a.unite) return null;
  const valeur = valeurSonatel2025(a.donnee[0], a.donnee[1]);
  if (valeur === null || valeur !== a.valeurPdf) return null;
  return { valeur, unite: a.unite, categorie: 'publie', exercice: EXERCICE_SONATEL, perimetre: a.perimetre };
}

export function extrait(id: IdExtrait): ExtraitDocument {
  const brut = BRUTS[id];
  const textes = TEXTES_EXTRAITS[id];
  if (!brut || !textes) throw new Error(`Extrait inconnu : ${id}`);
  return {
    id,
    fichier: brut.fichier,
    vignette: brut.vignette,
    largeur: brut.largeur,
    hauteur: brut.hauteur,
    pagePdf: brut.pagePdf,
    onglet: textes.onglet,
    alt: textes.alt,
    legende: `Extrait du communiqué « ${SOURCE_SONATEL_2025.document} », publié le ${DATE_PUBLICATION}, page ${brut.pagePdf} du PDF.`,
    annotations: brut.annotations.map((a, i) => {
      const t = TEXTES_ANNOTATIONS[a.id];
      if (!t) throw new Error(`Annotation sans texte : ${a.id}`);
      return {
        id: a.id,
        x: a.x,
        y: a.y,
        largeur: a.largeur,
        hauteur: a.hauteur,
        numero: i + 1,
        titre: t.titre,
        texte: t.texte,
        chiffre: chiffreDe(a),
      };
    }),
  };
}

/** Annotations brutes du manifeste (tests et vérifications). */
export function annotationsBrutes(id: IdExtrait): readonly AnnotationBrute[] {
  return BRUTS[id]?.annotations ?? [];
}

export function idsDuManifeste(): string[] {
  return Object.keys(BRUTS);
}
