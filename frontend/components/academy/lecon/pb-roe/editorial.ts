/**
 * Leçon 3 « P/B, ROE et rendement » — textes ajoutés par l'expérience premium.
 * AUCUN chiffre ici (test) : les valeurs viennent de lib/academy/cas/valorisation.ts,
 * injectées par {clés} quand un texte en a besoin.
 */
export const OBJECTIFS: readonly string[] = [
  'Calculer un P/B, un ROE et un rendement du dividende.',
  'Retrouver dans un vrai bilan et un vrai compte de résultat les montants qui servent aux calculs.',
  'Vérifier qu’un P/B est cohérent avec la rentabilité grâce à l’identité P/B = PER × ROE.',
  'Construire un premier diagnostic sans confondre le prix, la rentabilité et le revenu.',
];

export const CAS = 'Sonatel, exercice 2025';

export const ACCROCHE = 'Combien vaut réellement une entreprise ?';
export const CTA = 'Entrer dans le Financial Lab';

export const PANNEAU = {
  titre: 'Étude de cas · Sonatel',
  libelles: { pb: 'Le prix payé', roe: 'La rentabilité', per: 'Les années de bénéfice' },
  /** {publication} et {seance} : dates lues dans la source. */
  note: 'Calculs du cas : comptes {exercice} publiés le {publication}, cours de clôture du {seance}. Ce ne sont pas des cours en temps réel.',
};

export const PARCOURS = {
  titre: 'Votre parcours',
  /** {faits} et {total} : comptés par le composant. */
  progression: '{faits} sur {total} ateliers terminés',
  ateliers: [
    { id: 'ratios', titre: 'Comprendre les trois ratios' },
    { id: 'labo', titre: 'Simuler et calculer' },
    { id: 'comptes', titre: 'Lire les comptes' },
    { id: 'enquete', titre: 'Mener l’enquête Sonatel' },
  ],
} as const;

export const TRIO = {
  titre: 'Trois questions, une seule logique',
  mentionExemple: 'Exemple fictif :',
  ratios: [
    { sigle: 'P/B', nom: 'Le prix', question: 'Combien le marché paie-t-il pour les fonds propres de l’entreprise ?' },
    { sigle: 'ROE', nom: 'La rentabilité', question: 'Combien l’entreprise gagne-t-elle avec ces fonds propres ?' },
    { sigle: 'Rendement', nom: 'Le revenu', question: 'Combien l’actionnaire reçoit-il, rapporté au prix payé ?' },
  ],
} as const;

export const IDENTITE = {
  titre: 'Le lien à retenir, vérifié sur Sonatel : P/B = PER × ROE',
  libelles: { per: 'PER', roe: 'ROE', pb: 'P/B' },
  note: 'Comptes et cours de référence du cas. L’identité tient quand le résultat et les fonds propres portent sur le même périmètre et le même exercice : ici, la part du groupe des deux côtés.',
};

export const LAB = {
  titre: 'Laboratoire de valorisation',
  intro: 'Changez un montant : les trois ratios se recalculent, et l’explication dit pourquoi chacun bouge ou ne bouge pas.',
  unite: 'Md FCFA',
  libelles: { resultat: 'Résultat net', fondsPropres: 'Fonds propres', capitalisation: 'Capitalisation boursière' },
  aides: {
    resultat: 'Ce que l’entreprise a gagné sur l’exercice',
    fondsPropres: 'Ce qui revient aux actionnaires, au bilan',
    capitalisation: 'Cours de l’action × nombre d’actions',
  },
  sorties: { pb: 'Le prix payé pour les fonds propres', roe: 'La rentabilité des fonds propres', per: 'Les années de bénéfice payées' },
  identite: 'Vérification, PER × ROE :',
  nonInterpretable: 'Non interprétable',
  prereglages: 'Choisir un point de départ',
  prereglageExemple: 'Exemple de la leçon',
  prereglageSonatel: 'Sonatel 2025',
  badgeExemple: 'Exemple fictif',
  /** {exercice} et {seance} : lus dans la source. */
  badgeSonatel: 'Données réelles : comptes {exercice}, cours du {seance}',
  badgeModifie: 'Hypothèse modifiée : ce ne sont plus les comptes publiés',
  dernierChangement: 'Ce que votre dernier changement a fait',
  attente: 'Modifiez un montant, au curseur ou au clavier, pour voir ce qu’il change.',
  lecture: 'Lecture',
  lectures: {
    prime: 'Le marché paie plus que la valeur comptable : c’est une prime, à justifier par la rentabilité.',
    decote: 'Le marché paie moins que la valeur comptable : c’est une décote, qui s’explique souvent par une rentabilité faible.',
    pair: 'Le marché paie à peu près la valeur comptable.',
    perte: 'L’entreprise perd de l’argent : le ROE est négatif et le PER n’a pas de sens.',
  },
  note: 'Ces lectures sont des repères, pas des seuils universels : un ratio se compare dans un même secteur, et dans le temps pour une même société.',
};

export const ATELIER = {
  titre: 'Atelier : lire les comptes, puis refaire les calculs',
  intro:
    'Avant de lire le cas corrigé, faites le travail de l’analyste : trouvez les bons montants dans les documents publiés par Sonatel, puis calculez les ratios vous-même.',
  verifier: 'Vérifier',
  source: 'Consulter le document original',
};

export const MISSIONS = {
  'fonds-propres': {
    titre: 'Les fonds propres du P/B',
    consigne:
      'Sur ce bilan publié, quel montant retenez-vous pour le P/B de Sonatel ? Le cours de bourse rémunère les actionnaires de Sonatel.',
    explications: {
      'cp-groupe': 'Exact : les capitaux propres part du groupe reviennent aux actionnaires de Sonatel, ceux que le cours de bourse rémunère.',
      'cp-total': 'Ce total inclut les intérêts minoritaires des filiales, qui appartiennent à d’autres actionnaires que ceux de Sonatel.',
      'cp-minoritaires': 'C’est la part des autres actionnaires des filiales : elle ne revient pas aux actionnaires de Sonatel.',
      'passif-total': 'C’est le total du bilan : il additionne les fonds propres et toutes les dettes.',
    } as Record<string, string>,
  },
  resultat: {
    titre: 'Le résultat du ROE',
    consigne:
      'Sur ce compte de résultat, quel bénéfice rapportez-vous aux capitaux propres part du groupe pour un ROE cohérent ?',
    explications: {
      'cr-groupe': 'Exact : même périmètre des deux côtés, la part qui revient aux actionnaires de Sonatel.',
      'cr-net': 'Ce résultat inclut la part des minoritaires : le rapporter aux capitaux propres part du groupe mélangerait deux périmètres.',
      'cr-exploitation': 'C’est le résultat avant les charges financières et l’impôt : il ne revient pas tel quel aux actionnaires.',
      'cr-minoritaires': 'C’est la part du résultat qui revient aux actionnaires minoritaires des filiales.',
    } as Record<string, string>,
  },
};

export const ENQUETE = {
  titre: 'Enquête : refaites les calculs de Sonatel',
  intro:
    'La feuille d’analyste reprend les montants trouvés dans les documents. Calculez les quatre ratios : arrondissez au dixième, au centième pour le P/B.',
  feuille: 'Feuille d’analyste',
  saisie: 'Votre résultat',
  verifier: 'Vérifier',
  voir: 'Voir le calcul',
  juste: 'Exact.',
  faux: 'Pas tout à fait : reprenez l’opération, la feuille donne les deux montants.',
  illisible: 'Tapez un nombre, avec une virgule si besoin.',
  progression: '{faits} calculs sur {total}',
  note: 'Comptes {exercice} et cours de clôture du {seance}, figés pour l’exercice. Les blocs « données réelles » de la leçon donnent les ratios du jour.',
  lignes: {
    cours: 'Cours de clôture de référence',
    actions: 'Nombre d’actions',
    capitalisation: 'Capitalisation',
    fondsPropres: 'Capitaux propres part du groupe',
    resultat: 'Résultat net part du groupe',
    dividende: 'Dividende brut par action nouvelle',
  },
  etapes: {
    roe: { titre: 'Le ROE', question: 'Résultat net part du groupe ÷ capitaux propres part du groupe, en pourcentage.' },
    pb: { titre: 'Le P/B', question: 'Capitalisation ÷ capitaux propres part du groupe.' },
    per: { titre: 'Le PER', question: 'Capitalisation ÷ résultat net part du groupe.' },
    rendement: { titre: 'Le rendement brut', question: 'Dividende brut par action ÷ cours, en pourcentage.' },
  },
  controle: {
    titre: 'Contrôle de cohérence',
    texte: 'Le PER multiplié par le ROE redonne le P/B : les trois ratios reposent sur les mêmes montants et le même cours.',
  },
  diagnostic: {
    titre: 'Le diagnostic de l’analyste',
    texte:
      'Sonatel dégage une rentabilité élevée sur les fonds propres de ses actionnaires. La bourse paie nettement plus que la valeur comptable, et cette prime se lit avec le ROE : l’identité P/B = PER × ROE montre qu’elle tient en grande partie à cette rentabilité. Une seule année ne suffit pas : il reste à vérifier la régularité des bénéfices sur plusieurs exercices, le poids des investissements, la structure du bilan et la part qui revient aux minoritaires des filiales. Analyse d’un exercice passé, sans recommandation d’achat ou de vente.',
  },
};

export const MEMO = {
  titre: 'Fiche mémo : P/B, ROE et rendement',
  titreQuestions: 'L’essentiel',
  titreOrdre: 'Les formules',
  source: 'Cas étudié : Sonatel, comptes consolidés 2025, part du groupe, au cours de clôture de référence.',
  libelles: { pb: 'P/B, part du groupe', roe: 'ROE, part du groupe', per: 'PER, part du groupe', rendement: 'Rendement brut du dividende' },
};

export const LIENS_CAS: readonly { label: string; href: string }[] = [
  { label: 'La fiche Sonatel sur WestBourse', href: '/societes/SNTS' },
];
