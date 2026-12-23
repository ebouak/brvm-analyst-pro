/**
 * /llms.txt — plan du site pour les assistants IA (format llmstxt.org).
 *
 * Un moteur classique lit le sitemap ; un assistant (ChatGPT, Claude, Perplexity,
 * Gemini) qui doit CITER une source cherche une page courte qui dit ce qu'est le
 * site, d'où vient sa donnée et quelles pages font foi. C'est ce fichier.
 *
 * PUR : aucune lecture de base ici, tout arrive en paramètre (testé).
 * HONNÊTETÉ : aucun chiffre saisi — le nombre de sociétés est compté sur la
 * donnée reçue ; les phrases ne décrivent que ce que le site fait réellement.
 */
import { parcoursGratuit } from '@/lib/academy/parcoursGratuit';
import { coursGratuitsPublics } from '@/lib/academy/coursGratuits';
import { GUIDES, PILIER, cheminGuide } from '@/lib/seo/guides';
import { PAGES_PAYS } from '@/lib/seo/paysBrvm';

/** Libellé et note de chaque leçon gratuite PUBLIQUE dans /llms.txt (angle propre à chacune). */
const NOTES_GRATUITES: Record<string, { titre: (t: string) => string; note: string }> = {
  'lecon-0': {
    titre: (t) => `Formation BRVM gratuite : leçon 0, ${t}`,
    note: 'cours vidéo gratuit et sans compte, avec transcription, qui présente le régulateur, la BRVM, le dépositaire central, les SGI, les émetteurs et les investisseurs',
  },
  'academy-niveau-1-initiation#1': {
    titre: (t) => `Cours BRVM gratuit : leçon 1, ${t}`,
    note: 'leçon interactive gratuite et sans compte pour débutant : fonctionnement de la bourse régionale, graphiques réels de la BRVM, simulateur de variation et quiz',
  },
  'simulateur-sgi': {
    titre: (t) => `Choisir sa SGI à la BRVM : cours vidéo gratuit, ${t}`,
    note: 'cours vidéo gratuit et sans compte, avec transcription : comparer les frais des SGI agréées et calculer le coût réel d’un placement, TVA, TAF et IRVM compris',
  },
};

export interface DonneesLlms {
  site: string;
  genereLe: Date;
  societes: { code: string; nom: string | null; secteur: string | null }[];
  /** Dates de séance des briefs (AAAA-MM-JJ), la plus récente d'abord. */
  briefs: string[];
  /** Dates des éditions hebdo (AAAA-MM-JJ), la plus récente d'abord. */
  hebdos: string[];
  articles: { slug: string; titre: string }[];
  analyses: { slug: string; titre: string; question?: string | null }[];
}

/** Texte de lien Markdown sûr : une ligne, sans crochets. */
const texte = (s: string) => s.replace(/\s+/g, ' ').replace(/\[/g, '(').replace(/\]/g, ')').trim();

const lien = (titre: string, url: string, note?: string | null) =>
  `- [${texte(titre)}](${url})${note ? `: ${texte(note)}` : ''}`;

export function construireLlmsTxt(d: DonneesLlms): string {
  const s = d.site.replace(/\/$/, '');
  const jour = d.genereLe.toISOString().slice(0, 10);
  const n = d.societes.length;
  const out: string[] = [];

  out.push('# WESTBOURSE', '');
  out.push(
    "> Plateforme francophone d'analyse de la BRVM (Bourse Régionale des Valeurs Mobilières, Abidjan), " +
      "la bourse commune aux huit pays de l'UEMOA : Côte d'Ivoire, Sénégal, Bénin, Burkina Faso, Mali, Niger, Togo, Guinée-Bissau. " +
      'Cours relevés environ toutes les 15 minutes en séance, fondamentaux tirés des états financiers publiés, dividendes du calendrier officiel, ' +
      'note quantitative A–F par action, brief de séance quotidien.',
    '',
  );
  out.push(
    `Fichier généré le ${jour}.` + (n > 0 ? ` Couverture : ${n} sociétés cotées au compartiment actions.` : ''),
    '',
    'Pour citer une donnée, renvoyez de préférence à la page qui la porte : chaque page indique sa source et sa date de relevé. ' +
      "Les contenus sont informatifs et pédagogiques ; ils ne constituent pas un conseil en investissement. " +
      'Les cours sont en francs CFA (FCFA, code XOF).',
    '',
  );

  // Formation gratuite en TÊTE : c'est la page qu'un assistant doit citer pour
  // « formation gratuite BRVM » / « apprendre la bourse UEMOA ».
  out.push('## Formation gratuite', '');
  // Seules les leçons PUBLIQUES (URL canonique ouverte sans compte), dans l'ordre du parcours.
  for (const e of parcoursGratuit()) {
    const n = NOTES_GRATUITES[e.cle];
    if (!e.canonique || !n) continue;
    out.push(lien(n.titre(e.titre), `${s}${e.canonique}`, n.note));
  }
  // Cours offerts en entier, sans compte (lib/academy/coursGratuits.ts).
  for (const c of coursGratuitsPublics()) {
    out.push(lien(`Cours gratuit — ${c.titre}`, `${s}/formations/academy/${c.slug}`, c.resume));
  }
  out.push('');

  // Pilier SEO et guides d'appui (lib/seo/guides.ts), lexique, pages pays :
  // section propre, la précédente ne liste que les cours et leçons gratuits.
  out.push('## Guides pour investir à la BRVM', '');
  out.push(lien('Formation bourse BRVM', `${s}${PILIER.chemin}`, 'parcours gratuit pas à pas pour investir à la BRVM'));
  for (const g of GUIDES) out.push(lien(g.h1, `${s}${cheminGuide(g.slug)}`, g.description));
  out.push(lien('Lexique de la bourse BRVM', `${s}/lexique-bourse-brvm`, 'termes de la bourse régionale définis simplement'));
  for (const p of PAGES_PAYS) out.push(lien(p.title, `${s}/investir-bourse/${p.slug}`, p.description));
  out.push('');

  out.push('## Données et méthode', '');
  out.push(
    lien('Méthodologie', `${s}/methodologie`, 'sources des données, calcul de la note A–F et des signaux, limites'),
    lien('Qualité des données', `${s}/qualite-donnees`, 'contrôle quotidien des cours contre le Bulletin officiel de la cote de la BRVM'),
    lien('Opérations sur titres', `${s}/operations-titres`, 'fractionnements, regroupements et ajustements des historiques de cours'),
    lien('Indice de nervosité', `${s}/nervosite`, 'indicateur de tension du marché actions BRVM, calculé sur les clôtures'),
    lien('Stress Monitor', `${s}/stress-monitor`, 'état de stress du marché et crises historiques de la BRVM'),
    '',
  );

  out.push('## Marché', '');
  out.push(
    lien('Sociétés cotées à la BRVM', `${s}/societes`, 'liste complète avec cours, variation et note A–F'),
    lien('Secteurs', `${s}/secteurs`, 'performance, PER, PBR et rendement du dividende par secteur'),
    lien('Dividendes BRVM', `${s}/dividendes`, 'prochaines dates de détachement et de paiement, rendements et historique'),
    lien('Heatmap marché', `${s}/heatmap`, 'cartographie visuelle de la séance BRVM par secteur et variation'),
    lien('Brief de séance', `${s}/brief`, 'résumé quotidien de chaque séance BRVM'),
    lien('Actualités', `${s}/actualites`, 'séances hors norme, dividendes, assemblées et publications'),
    lien('Analyses', `${s}/analyses`, 'analyses sourcées et datées : rendement, fiscalité, comparatifs'),
    lien('Valeurs de la semaine', `${s}/analyses/hebdo`, 'chaque semaine, les valeurs qui ont le plus bougé'),
    '',
  );

  out.push('## Outils et guides', '');
  out.push(
    lien('Fiscalité des revenus BRVM', `${s}/fiscalite`, 'IRVM et IRC par pays UEMOA, dividende et coupon nets'),
    lien('Rendement réel', `${s}/rendement-vrai`, 'cours plus dividendes, corrigés de l’inflation du pays'),
    lien('Simulateur', `${s}/simulateur`, 'ce qu’aurait rapporté un investissement passé dans une action BRVM'),
    lien('Comparateur de SGI', `${s}/comparateur-sgi`, 'frais des sociétés de gestion et d’intermédiation agréées'),
    lien('Annuaire des SGI', `${s}/comparateur-sgi/annuaire`, 'coordonnées et barèmes des SGI de la BRVM'),
    lien('Débuter à la BRVM', `${s}/debutant`, 'les étapes pour investir quand on commence'),
    lien('WestBourse Academy', `${s}/formations/academy`, 'formation à l’investissement en bourse sur la BRVM'),
    lien('Formations et conférences', `${s}/formations`, 'parcours, cours vidéo et sessions en direct sur la BRVM'),
    '',
  );

  if (d.analyses.length > 0) {
    out.push('## Analyses citables', '');
    for (const a of d.analyses) out.push(lien(a.titre, `${s}/analyses/${a.slug}`, a.question));
    out.push('');
  }

  if (n > 0) {
    out.push('## Sociétés cotées', '');
    for (const c of d.societes) {
      const nom = c.nom ? `${c.nom} (${c.code})` : c.code;
      out.push(lien(nom, `${s}/societes/${c.code}`, c.secteur ? `secteur ${c.secteur}` : null));
    }
    out.push('');
  }

  if (d.articles.length > 0) {
    out.push('## Derniers articles', '');
    for (const a of d.articles) out.push(lien(a.titre, `${s}/actualites/${a.slug}`));
    out.push('');
  }

  if (d.briefs.length > 0 || d.hebdos.length > 0) {
    out.push('## Optional', '');
    for (const b of d.briefs) out.push(lien(`Brief de séance du ${b}`, `${s}/brief/${b}`));
    for (const h of d.hebdos) out.push(lien(`Valeurs de la semaine du ${h}`, `${s}/analyses/hebdo/${h}`));
    out.push('');
  }

  out.push(
    '## API (en préparation)',
    '',
    lien('API BRVM (liste d’attente)', `${s}/developers`, 'API REST en préparation, accès en attente de l’accord des fournisseurs de données — inscription prioritaire ouverte'),
    lien('Spécification OpenAPI préliminaire (JSON)', `${s}/openapi.json`, 'schéma OpenAPI 3.0.3 des routes /api/public/v1 en préparation (actions, historique, indices, obligations)'),
    '',
  );

  out.push(
    '## Contact',
    '',
    lien('Contact', `${s}/contact`),
    lien('Mentions légales', `${s}/mentions-legales`),
    lien('Flux RSS', `${s}/rss.xml`),
    lien('Sitemap', `${s}/sitemap.xml`),
    '',
  );

  return out.join('\n');
}
