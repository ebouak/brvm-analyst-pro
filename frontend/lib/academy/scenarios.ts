/**
 * Scénarios historiques BRVM « à l'aveugle » — module PUR et testé.
 *
 * Chaque chiffre, date et événement provient exclusivement des sources
 * vérifiées du dépôt :
 *  - lib/academy/contenus/niveau2/sources/sonatel-2025.json
 *  - lib/academy/contenus/niveau2/sources/parcours-resultats.json
 *  - lib/academy/contenus/niveau3/sources/rsi-brvm-2026-11-24.json
 *  - lib/academy/contenus/niveau3/sources/liquidite-2026-11-23.json
 *
 * Principe pédagogique : l'apprenant décide SANS connaître le nom de la société
 * ni la date exacte, indique son niveau de certitude (50 / 70 / 90 %), puis
 * découvre les faits réels.
 */

export type NiveauConfiance = 50 | 70 | 90;

export interface FaitChiffre {
  label: string;
  valeur: string;
}

export interface ScenarioAveugle {
  id: string;
  categorie: 'Opérations sur titres' | 'Liquidité & technique' | 'Construction de portefeuille' | 'Lecture des comptes';
  difficulte: 'Débutant' | 'Intermédiaire' | 'Avancé';
  titreAveugle: string;
  contexte: string;
  indices: FaitChiffre[];
  question: string;
  options: { id: string; libelle: string; explication: string }[];
  bonneOptionId: string;
  revelation: {
    code: string;
    societe: string;
    date: string;
    resume: string;
    chiffresCles: FaitChiffre[];
    lecon: string;
    source: string;
    lienLecon: string;
    lienLeconLabel: string;
  };
}

export const SCENARIOS_AVEUGLES: readonly ScenarioAveugle[] = [
  {
    id: 'fractionnement-snts',
    categorie: 'Opérations sur titres',
    difficulte: 'Débutant',
    titreAveugle: 'Valeur A : un cours divisé par 10 du jour au lendemain',
    contexte:
      'Une société télécom très liquide de la BRVM affiche ce matin un cours et un dividende par action dix fois plus faibles que la veille. Aucune alerte sur les bénéfices n’a été publiée.',
    indices: [
      { label: 'Dividende net par action (avant)', valeur: '1 740 FCFA' },
      { label: 'Dividende brut par action (avant)', valeur: '1 933 FCFA' },
      { label: 'Dividende net par action (après)', valeur: '174 FCFA' },
      { label: 'Retenue IRVM', valeur: '10 %' },
    ],
    question: 'Quelle est votre première décision rationnelle ?',
    options: [
      {
        id: 'vendre',
        libelle: 'Vendre immédiatement pour limiter une perte de 90 %',
        explication:
          'Vendre sur la seule division du cours sans vérifier le nombre de titres fait confondre un événement technique neutre avec un effondrement économique.',
      },
      {
        id: 'verifier-ost',
        libelle: 'Vérifier s’il s’agit d’un fractionnement du nombre d’actions avant toute action',
        explication:
          'Exact : quand le nombre de titres est multiplié par 10, le cours et les montants par action sont divisés par 10. La valeur totale de votre ligne ne change pas.',
      },
      {
        id: 'renforcer-aveugle',
        libelle: 'Acheter massivement parce que l’action est devenue « 10 fois moins chère »',
        explication:
          'Un cours unitaire plus bas ne rend pas la société moins chère : le PER et la capitalisation restent inchangés tant que les bénéfices ne bougent pas.',
      },
    ],
    bonneOptionId: 'verifier-ost',
    revelation: {
      code: 'SNTS',
      societe: 'Sonatel Sénégal',
      date: '26 octobre 2026',
      resume:
        'Sonatel a réalisé un fractionnement par 10 de son action. La valeur économique de l’entreprise et le rendement en % n’ont pas changé.',
      chiffresCles: [
        { label: 'Résultat consolidé 2025', valeur: '413,59 Md FCFA' },
        { label: 'Dividende brut après split', valeur: '193,3 FCFA' },
        { label: 'Dividende net après split', valeur: '174 FCFA' },
      ],
      lecon:
        'Avant de déclarer un krach ou une anomalie de ratio (PER, BPA, dividende), cherchez toujours une opération sur titres récente (fractionnement, regroupement, augmentation de capital).',
      source: 'Source : comptes 2025 publiés & données de marché BRVM (sonatel-2025.json)',
      lienLecon: '/formations/academy/academy-niveau-2-fondamental',
      lienLeconLabel: 'Ouvrir le Niveau 2 (Analyse fondamentale)',
    },
  },
  {
    id: 'rsi-fige-semc',
    categorie: 'Liquidité & technique',
    difficulte: 'Intermédiaire',
    titreAveugle: 'Valeur B : un RSI 14 immobile à 46,4 depuis des semaines',
    contexte:
      'Vous consultez une valeur industrielle peu échangée de la BRVM (classe de liquidité D). Son indicateur RSI 14, calculé avec le lissage de Wilder, affiche exactement 46,4 séance après séance.',
    indices: [
      { label: 'Classe de liquidité', valeur: 'D (les moins liquides)' },
      { label: 'Indicateur affiché', valeur: 'RSI 14 = 46,4' },
      { label: 'Méthode de calcul', valeur: 'Lissage de Wilder' },
      { label: 'Variation récente du cours', valeur: '0 % (prix identique)' },
    ],
    question: 'Comment interpréter ce RSI à 46,4 ?',
    options: [
      {
        id: 'equilibre',
        libelle: 'Le marché est parfaitement équilibré entre acheteurs et vendeurs',
        explication:
          'Non : l’équilibre suppose des échanges qui se compensent. Ici, un prix figé traduit plutôt un manque d’activité.',
      },
      {
        id: 'absence-marche',
        libelle: 'C’est potentiellement un RSI figé par l’absence d’échanges : ne pas le lire comme un signal',
        explication:
          'Exact : avec le lissage de Wilder, un cours inchangé fait décroître hausse et baisse moyennes du même facteur. Le RSI conserve donc indéfiniment sa dernière valeur.',
      },
      {
        id: 'achat-neutre',
        libelle: 'Acheter au mieux car le titre n’est ni en surachat ni en survente',
        explication:
          'Un ordre « au mieux » sur une valeur de classe D expose à un fort écart de prix ou à une exécution défavorable faute de profondeur au carnet.',
      },
    ],
    bonneOptionId: 'absence-marche',
    revelation: {
      code: 'SEMC',
      societe: 'Eviosys Packaging SIEM CI',
      date: 'Relevé du 24 novembre 2026',
      resume:
        'SEMC est restée sans échange depuis le 15 septembre 2026, figeant son RSI à 46,4. Un autre exemple observé le même jour : SICC (Sicor CI), figé à 56,3.',
      chiffresCles: [
        { label: 'SEMC (classe D)', valeur: 'RSI figé à 46,4' },
        { label: 'SICC (classe D)', valeur: 'RSI figé à 56,3' },
        { label: 'Dernier échange observé', valeur: '15 septembre 2026' },
      ],
      lecon:
        'À la BRVM, aucun indicateur technique (RSI, MACD, moyennes) ne doit être lu sans vérifier d’abord la liquidité et les séances sans échange.',
      source: 'Source : mesure historique BRVM 2021–2026 (rsi-brvm-2026-11-24.json)',
      lienLecon: '/formations/academy/academy-niveau-3-technique',
      lienLeconLabel: 'Ouvrir le Niveau 3 (Analyse technique)',
    },
  },
  {
    id: 'concentration-ontbf',
    categorie: 'Construction de portefeuille',
    difficulte: 'Débutant',
    titreAveugle: 'Portefeuille X (1 valeur) vs Portefeuille Y (5 valeurs)',
    contexte:
      'En novembre 2021, deux épargnants investissent exactement 1 000 000 FCFA sur la BRVM et encaissent leurs dividendes sans les réinvestir. Le premier mise tout sur une seule action télécom ; le second répartit la somme à parts égales sur cinq valeurs de secteurs et pays différents.',
    indices: [
      { label: 'Capital initial (chaque portefeuille)', valeur: '1 000 000 FCFA' },
      { label: 'Horizon observé', valeur: 'Nov. 2021 → Nov. 2026 (5 ans)' },
      { label: 'Portefeuille X', valeur: '100 % sur 1 valeur télécom' },
      { label: 'Portefeuille Y', valeur: '20 % × 5 valeurs diversifiées' },
    ],
    question: 'À votre avis, quel est le résultat le plus fidèle à la réalité observée ?',
    options: [
      {
        id: 'x-gagne',
        libelle: 'Le portefeuille concentré (X) a nettement battu le panier diversifié (Y)',
        explication:
          'Non : sur cette période réelle de 5 ans, la baisse du cours de l’unique valeur du portefeuille X a presque annulé l’ensemble de ses dividendes.',
      },
      {
        id: 'egalite',
        libelle: 'Les deux finissent à peu près au même niveau grâce aux dividendes',
        explication:
          'Pas du tout : les dividendes ont amorti la baisse de X (+4,5 % au total), tandis que le panier diversifié Y a presque triplé.',
      },
      {
        id: 'y-gagne',
        libelle: 'Le panier diversifié (Y) a très largement surperformé le titre unique (X)',
        explication:
          'Exact : la diversification n’efface pas le risque de marché, mais elle évite qu’un seul titre à la peine ne bloque tout votre capital pendant 5 ans.',
      },
    ],
    bonneOptionId: 'y-gagne',
    revelation: {
      code: 'ONTBF',
      societe: 'Onatel Burkina Faso vs panier SNTS, SGBC, CIEC, SOGC, TTLS',
      date: '20 nov. 2021 → 20 nov. 2026',
      resume:
        'La totalité sur ONTBF n’a rapporté que +4,5 % en 5 ans (dividendes compris). Le panier équilibré de 5 valeurs a atteint 2 949 710 FCFA (+195 %, soit +24,2 %/an).',
      chiffresCles: [
        { label: 'X : 100 % ONTBF (253 titres)', valeur: '1 044 756 FCFA (+4,5 %)' },
        { label: 'X : dividendes nets reçus', valeur: '331 658 FCFA' },
        { label: 'Y : panier 5 valeurs', valeur: '2 949 710 FCFA (+195 %)' },
        { label: 'Y : dividendes nets reçus', valeur: '536 010 FCFA' },
      ],
      lecon:
        'Même une société connue qui verse un dividende régulier peut faire stagner un portefeuille concentré. Les performances passées ne préjugent pas des performances futures.',
      source: 'Source : parcours reconstitués sur cours & dividendes réels (parcours-resultats.json)',
      lienLecon: '/formations/academy/academy-niveau-2-fondamental',
      lienLeconLabel: 'Revoir le module portefeuille (Niveau 2)',
    },
  },
  {
    id: 'tresorerie-nette-snts',
    categorie: 'Lecture des comptes',
    difficulte: 'Avancé',
    titreAveugle: 'Valeur C : « 402,7 Md FCFA de dettes financières »',
    contexte:
      'Un résumé trouvé en ligne présente une grande société télécom de la BRVM comme « endettée à hauteur de 402,7 Md FCFA ». Avant d’écarter le titre, vous ouvrez le bilan consolidé 2025 publié par la société.',
    indices: [
      { label: 'Dettes financières (bilan 2025)', valeur: '402,7 Md FCFA' },
      { label: 'Trésorerie disponible (bilan 2025)', valeur: '536,1 Md FCFA' },
      { label: 'Trésorerie d’exploitation 2025', valeur: '681,6 Md FCFA' },
      { label: 'Flux dispo. après investissements', valeur: '392,4 Md FCFA' },
    ],
    question: 'Quelle est la lecture exacte de la situation financière de cette société ?',
    options: [
      {
        id: 'endettee',
        libelle: 'Elle est en difficulté car 402,7 Md de dette est considérable',
        explication:
          'Regarder la dette brute sans la trésorerie induit une erreur classique : l’entreprise dispose de plus de cash qu’elle n’a de dettes financières.',
      },
      {
        id: 'tresorerie-nette',
        libelle: 'Elle est en trésorerie nette positive de 133,4 Md FCFA',
        explication:
          'Exact : 536,1 Md de trésorerie moins 402,7 Md de dettes financières donnent +133,4 Md FCFA de trésorerie nette. Elle peut rembourser toute sa dette financière avec son cash.',
      },
      {
        id: 'impossible',
        libelle: 'Impossible de conclure sans connaître le cours de l’action',
        explication:
          'La dette nette (ou trésorerie nette) se lit directement au bilan ; elle ne dépend pas du cours de bourse.',
      },
    ],
    bonneOptionId: 'tresorerie-nette',
    revelation: {
      code: 'SNTS',
      societe: 'Sonatel Sénégal',
      date: 'Comptes consolidés 2025',
      resume:
        'Contrairement à une fiche tierce erronée qui parlait de dette nette, Sonatel affiche une trésorerie nette positive de 133,4 Md FCFA à fin 2025.',
      chiffresCles: [
        { label: 'Dettes financières', valeur: '402,7 Md FCFA' },
        { label: 'Trésorerie', valeur: '536,1 Md FCFA' },
        { label: 'Trésorerie nette', valeur: '+133,4 Md FCFA' },
        { label: 'Fonds propres / Total bilan', valeur: '42,8 %' },
      ],
      lecon:
        'Un résumé secondaire peut confondre dette brute et dette nette. Un chiffre engageant une décision se recoupe toujours dans le communiqué ou les états financiers publiés par l’émetteur.',
      source: 'Source : communiqué officiel 2025 vérifié (sonatel-2025.json)',
      lienLecon: '/formations/academy/academy-niveau-2-fondamental',
      lienLeconLabel: 'Ouvrir « Lire un rapport annuel »',
    },
  },
];

export interface ReponseScenario {
  optionId: string;
  confiance: NiveauConfiance;
  correct: boolean;
  reponduLe: string;
}

export type EtatScenarios = Record<string, ReponseScenario>;

export interface BilanCalibration {
  repondus: number;
  total: number;
  reussis: number;
  tauxReussitePct: number;
  confianceMoyennePct: number;
  /** Écart (confiance moyenne - réussite réelle) : > 15 = légère surconfiance. */
  ecartCalibration: number;
}

export function calculerBilanCalibration(
  scenarios: readonly ScenarioAveugle[],
  etat: EtatScenarios,
): BilanCalibration {
  const reponses = scenarios
    .map((s) => etat[s.id])
    .filter((r): r is ReponseScenario => Boolean(r));
  const repondus = reponses.length;
  const total = scenarios.length;
  if (repondus === 0) {
    return {
      repondus: 0,
      total,
      reussis: 0,
      tauxReussitePct: 0,
      confianceMoyennePct: 0,
      ecartCalibration: 0,
    };
  }
  const reussis = reponses.filter((r) => r.correct).length;
  const tauxReussitePct = Math.round((reussis / repondus) * 100);
  const confianceMoyennePct = Math.round(
    reponses.reduce((acc, r) => acc + r.confiance, 0) / repondus,
  );
  return {
    repondus,
    total,
    reussis,
    tauxReussitePct,
    confianceMoyennePct,
    ecartCalibration: confianceMoyennePct - tauxReussitePct,
  };
}

export function parseEtatScenarios(raw: string | null | undefined): EtatScenarios {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: EtatScenarios = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const o = v as Record<string, unknown>;
      if (typeof o.optionId !== 'string' || typeof o.correct !== 'boolean') continue;
      const conf = o.confiance === 50 || o.confiance === 70 || o.confiance === 90 ? o.confiance : 70;
      out[k] = {
        optionId: o.optionId,
        confiance: conf,
        correct: o.correct,
        reponduLe: typeof o.reponduLe === 'string' ? o.reponduLe : new Date(0).toISOString(),
      };
    }
    return out;
  } catch {
    return {};
  }
}
