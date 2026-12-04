/**
 * Pays des sociétés cotées et pages « Investir en bourse au … » (plan SEO du 2026-12-04).
 *
 * Le pays d'une action se lit dans son CODE BRVM, dont la dernière lettre désigne le
 * pays de cotation (convention BRVM) : SNTS → Sénégal, BOABF → Burkina Faso, ETIT → Togo.
 * La colonne `brvm_instruments.pays` est, elle, incohérente (« CI » et « Côte d'Ivoire »
 * coexistent, SVOC n'en a pas) : on ne s'y fie pas. Testé dans paysBrvm.test.ts contre
 * les pays connus en base.
 *
 * PUR : aucune dépendance serveur.
 */
import brvmSectors from '@/lib/brvmSectors.json';
import { PAYS_LABELS, type PaysUemoa } from '@/lib/tax/rates';

/** Pays de cotation d'une action d'après son code, ou `null` si le code ne suit pas la convention. */
export function paysDuCode(code: string): PaysUemoa | null {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{3,6}$/.test(c)) return null;
  if (c.endsWith('BF')) return 'BF';
  const fin: Record<string, PaysUemoa> = { C: 'CI', S: 'SN', B: 'BJ', T: 'TG', M: 'ML', N: 'NE' };
  return fin[c[c.length - 1]!] ?? null;
}

/** Codes des sociétés cotées (référentiel curé), groupés par pays. */
export function societesParPays(codes: readonly string[] = Object.keys(brvmSectors)): Record<PaysUemoa, string[]> {
  const out = { BJ: [], BF: [], CI: [], GW: [], ML: [], NE: [], SN: [], TG: [] } as Record<PaysUemoa, string[]>;
  for (const code of [...codes].sort()) {
    const p = paysDuCode(code);
    if (p) out[p].push(code);
  }
  return out;
}

export interface PagePays {
  /** Segment d'URL : /investir-bourse/<slug>. */
  slug: string;
  pays: PaysUemoa | null;
  /** Nom affiché. */
  libelle: string;
  /** Préposition + nom pour les titres (« au Sénégal », « en Côte d'Ivoire »). */
  dans: string;
  motCle: string;
  title: string;
  description: string;
  langue: 'fr' | 'pt';
}

const page = (slug: string, pays: PaysUemoa, dans: string, title: string, description: string): PagePays => ({
  slug,
  pays,
  libelle: PAYS_LABELS[pays],
  dans,
  motCle: `investir en bourse ${dans}`,
  title,
  description,
  langue: 'fr',
});

export const PAGES_PAYS: readonly PagePays[] = [
  page('cote-d-ivoire', 'CI', "en Côte d'Ivoire", "Investir en bourse en Côte d'Ivoire : guide BRVM",
    "Sociétés ivoiriennes cotées, SGI agréées en Côte d'Ivoire, impôt sur les dividendes et premiers pas pour investir à la BRVM."),
  page('senegal', 'SN', 'au Sénégal', 'Investir en bourse au Sénégal : SGI, compte et actions',
    'Sociétés sénégalaises cotées à la BRVM, SGI agréées au Sénégal, fiscalité des dividendes et étapes pour ouvrir un compte-titres.'),
  page('burkina-faso', 'BF', 'au Burkina Faso', 'Investir en bourse au Burkina Faso : le guide BRVM',
    'Sociétés burkinabè cotées, SGI agréées au Burkina Faso, impôt sur les dividendes et premiers pas pour investir à la BRVM.'),
  page('mali', 'ML', 'au Mali', 'Investir en bourse au Mali : acheter des actions BRVM',
    'Société malienne cotée, SGI agréées au Mali, fiscalité des dividendes et étapes pour acheter des actions de la BRVM.'),
  page('benin', 'BJ', 'au Bénin', 'Investir en bourse au Bénin : SGI et premiers pas BRVM',
    'Sociétés béninoises cotées, SGI agréées au Bénin, taux d’impôt sur les dividendes et étapes pour investir à la BRVM.'),
  page('togo', 'TG', 'au Togo', 'Investir en bourse au Togo : le guide BRVM',
    'Sociétés cotées au Togo, SGI agréées au Togo, fiscalité des dividendes et étapes pour ouvrir un compte-titres à la BRVM.'),
  page('niger', 'NE', 'au Niger', 'Investir en bourse au Niger : débuter à la BRVM',
    'Société nigérienne cotée, SGI agréées au Niger, impôt sur les dividendes et étapes pour investir à la BRVM.'),
  {
    slug: 'guine-bissau',
    pays: 'GW',
    libelle: 'Guiné-Bissau',
    dans: 'na Guiné-Bissau',
    motCle: 'investir na bolsa BRVM',
    title: 'Investir na BRVM a partir da Guiné-Bissau',
    description:
      'Como investir na Bolsa Regional (BRVM) a partir da Guiné-Bissau: SGI autorizadas, impostos sobre dividendos e primeiros passos.',
    langue: 'pt',
  },
  {
    slug: 'depuis-l-etranger',
    pays: null,
    libelle: 'Diaspora',
    dans: 'depuis l’étranger',
    motCle: 'investir à la BRVM depuis la France',
    title: 'Investir à la BRVM depuis la France ou l’étranger',
    description:
      'Investir à la BRVM depuis l’Europe ou l’étranger : SGI qui ouvrent des comptes à distance, documents, fiscalité et frais.',
    langue: 'fr',
  },
];

export const pagePays = (slug: string): PagePays | undefined => PAGES_PAYS.find((p) => p.slug === slug);
