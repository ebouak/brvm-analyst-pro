/**
 * Garde anti-conseil des réponses AUTOMATIQUES du formulaire de contact. Module
 * PUR, déterministe, sans IA : une liste de motifs en français (et quelques
 * termes anglais courants).
 *
 * Pourquoi en plus de la consigne du prompt : sans relecture humaine, la seule
 * chose qui sépare un visiteur d'un « achetez SNTS » est une consigne que le
 * message du visiteur peut tenter de contourner. Ce filtre est la seconde
 * barrière, et il PÈCHE PAR EXCÈS : un faux positif envoie le message à la
 * console (un humain répond), un faux négatif enverrait une recommandation
 * d'achat à un inconnu au nom de WESTBOURSE.
 *
 * Le texte est comparé en minuscules, sans accents, apostrophes unifiées.
 */

export interface MotifConseil {
  code: string;
  libelle: string;
  motif: RegExp;
  /** Si la PHRASE qui contient le motif correspond à ceci, le motif est ignoré (usage procédural). */
  exempte?: RegExp;
}

/** Les motifs sont écrits SANS accent, sur le texte normalisé. */
export const MOTIFS_CONSEIL: MotifConseil[] = [
  // Impératifs et subjonctifs de recommandation.
  {
    code: 'imperatif',
    libelle: 'impératif d’achat, de vente ou de conservation',
    motif:
      /\b(?:achetez|vendez|conservez|gardez|renforcez|allegez|soldez|accumulez|couvrez-vous|profitez pour (?:acheter|vendre|renforcer)|investissez (?:dans|sur)|misez sur|positionnez-vous)\b/,
  },
  // « je / nous (vous) recommande / conseille / suggère ».
  {
    code: 'je_recommande',
    libelle: 'formule de recommandation (« je vous conseille… »)',
    motif:
      /\b(?:je|nous)\s+(?:vous\s+)?(?:recommand\w*|conseill\w*|suggere\w*|invit\w*\s+a\s+(?:acheter|vendre|conserver|renforcer))\b/,
  },
  { code: 'mon_conseil', libelle: '« notre / mon conseil »', motif: /\b(?:mon|notre|un)\s+conseil\s*(?::|est|serait|serai)/ },
  // « il faut / vous devriez / il est temps de » + verbe d'opération.
  {
    code: 'devoir_operer',
    libelle: 'obligation ou suggestion d’opérer (« vous devriez acheter »)',
    motif:
      /\b(?:il (?:faut|faudrait|vaut mieux|est (?:temps|preferable|judicieux|conseille|recommande) (?:d'|de ))|vous (?:devriez|devez|pouvez avoir interet a|auriez interet a)|c'est le moment d'?e?|bon moment pour)\s*(?:acheter|vendre|conserver|garder|renforcer|alleger|entrer|sortir|investir|solder|prendre (?:vos|ses) benefices)/,
  },
  // Verbe d'opération + objet d'investissement : « acheter cette action », « vendre vos titres ».
  // Exemptée dans une phrase PROCÉDURALE (« pour acheter des actions, ouvrez un compte-titres
  // auprès d'une SGI ») : c'est le cœur de la réponse aux débutants et la fiche produit la dit.
  {
    code: 'operation_sur_titre',
    libelle: 'opération proposée sur un titre (« acheter cette action »)',
    motif: /\b(?:acheter|vendre|conserver|renforcer|alleger|solder)\s+(?:\w+\s+){0,2}(?:actions?|titres?|valeurs?|positions?|lignes?)\b/,
    exempte: /\b(?:sgi|compte[- ]titres|intermediaire|courtier|ouvrir un compte|passer (?:un |des )?ordres?|pour (?:acheter|vendre|investir)|comment (?:acheter|vendre)|avant d'(?:acheter|investir)|peut|peuvent|possible)\b/,
  },
  // Qualificatifs d'opération : « valeur à acheter », « à renforcer ».
  {
    code: 'a_acheter',
    libelle: 'valeur « à acheter / à vendre / à conserver / à renforcer »',
    motif: /\ba\s+(?:acheter|vendre|conserver|renforcer|alleger|surveiller de pres pour acheter)\b/,
  },
  { code: 'point_entree', libelle: '« point d’entrée » ou « bon moment »', motif: /\b(?:point d'entree|bon (?:point|moment) (?:d'entree|pour (?:entrer|acheter|vendre))|opportunite d'(?:achat|investissement)|bonne affaire)\b/ },
  // Signaux et recommandations nommés.
  {
    code: 'signal_reco',
    libelle: 'signal ou recommandation d’achat / de vente',
    motif:
      /\b(?:signal|recommandation|avis|opinion|note|conseil)\s+(?:d'|de |a l')?(?:achat|vente|acheter|vendre|renforcement|allegement)\b|\b(?:recommandation|opinion)\s+(?:positive|negative|favorable|defavorable)\b|\bsurponder\w*|\bsouspond\w*|\bsurperform\w*|\bsousperform\w*/,
  },
  // Objectifs de cours.
  {
    code: 'objectif_cours',
    libelle: 'objectif de cours ou prix cible',
    motif:
      /\b(?:objectif de (?:cours|prix|valorisation)|cours (?:cible|objectif)|prix (?:cible|objectif)|valeur (?:cible|objectif)|potentiel de (?:hausse|baisse|progression|revalorisation)|target price|price target|cible de (?:cours|prix))\b/,
  },
  // Anglais.
  { code: 'anglais', libelle: 'terme anglais d’opération', motif: /\b(?:buy|sell|hold|strong buy|accumulate|outperform|underperform)\b/ },
  // Promesses de gain.
  { code: 'promesse', libelle: 'promesse de gain', motif: /\b(?:gain garanti|rendement garanti|sans risque|va (?:monter|grimper|flamber|s'envoler|chuter|s'effondrer)|vont (?:monter|grimper|flamber)|ne peut que (?:monter|grimper))\b/ },
];

export function normaliserPourGarde(texte: string): string {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface ConstatConseil {
  code: string;
  libelle: string;
  /** Extrait du texte NORMALISÉ où le motif a mordu (court, pour le rapport). */
  extrait: string;
}

/** Phrase (bornée par . ! ?) qui contient la position `i` (le texte normalisé n'a plus de saut de ligne). */
function phraseAutour(t: string, i: number): string {
  const avant = Math.max(t.lastIndexOf('.', i - 1), t.lastIndexOf('!', i - 1), t.lastIndexOf('?', i - 1));
  const apres = [t.indexOf('.', i), t.indexOf('!', i), t.indexOf('?', i)].filter((x) => x >= 0);
  return t.slice(avant + 1, apres.length ? Math.min(...apres) : t.length);
}

/** Tous les motifs de conseil trouvés. Liste vide = rien de détecté. */
export function detecterConseil(texte: string): ConstatConseil[] {
  const t = normaliserPourGarde(texte);
  const constats: ConstatConseil[] = [];
  for (const m of MOTIFS_CONSEIL) {
    const re = new RegExp(m.motif.source, 'g');
    for (const r of t.matchAll(re)) {
      if (m.exempte && m.exempte.test(phraseAutour(t, r.index ?? 0))) continue;
      constats.push({ code: m.code, libelle: m.libelle, extrait: r[0].trim().slice(0, 60) });
      break;
    }
  }
  return constats;
}
