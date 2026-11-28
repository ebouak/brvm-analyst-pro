/**
 * Leçon 2 « Le PER » — textes ajoutés par l'expérience premium. AUCUN chiffre ici
 * (test) : les valeurs viennent de lib/academy/cas/per.ts, par {clés} au besoin.
 */
export const OBJECTIFS: readonly string[] = [
  'Calculer un bénéfice par action, un PER et un rendement bénéficiaire.',
  'Lire un PER comme un nombre d’années de bénéfices payées.',
  'Refaire pas à pas le PER de Sonatel avec ses vrais comptes.',
  'Reconnaître les situations où le PER trompe.',
];

export const CAS = 'Sonatel, exercice 2025';

export const ANNOTATION_HERO =
  'La ligne qui sert au bénéfice par action : le résultat net qui revient aux actionnaires de Sonatel.';

export const LIENS_CAS: readonly { label: string; href: string }[] = [
  { label: 'La fiche Sonatel sur WestBourse', href: '/societes/SNTS' },
];

export const CALCULATEUR = {
  titre: 'Faites le calcul',
  notePerte: 'Le bénéfice est négatif : le PER n’a pas de sens, il ne se lit surtout pas comme un PER « très bas ».',
};

export const DOCUMENT = { titre: 'Le document : d’où viennent les deux bénéfices' };

export const PAS_A_PAS = {
  titre: 'Le PER de Sonatel, pas à pas',
  note:
    'Calcul figé au cours de clôture de la séance indiquée. Le bloc « données réelles » de la section donne le PER du jour, lu en base : il a pu changer depuis.',
};

export const REGLE = {
  titre: 'Où se situe le PER de Sonatel ?',
  note: 'Une position, pas un verdict : un PER se compare dans un même secteur, et dans le temps pour une même société.',
  reperes: ['PER sur la part du groupe', 'PER sur le résultat consolidé'] as const,
};

export const TITRE_EXERCICES = 'Mises en situation';

export const EXERCICES: readonly {
  id: string;
  titre: string;
  question: string;
  choix: readonly string[];
  correct: number;
  explication: string;
}[] = [
  {
    id: 'exceptionnel',
    titre: 'Un bénéfice gonflé',
    question:
      'Cette année, une plus-value de cession a gonflé le bénéfice d’une société : son PER paraît soudain très bas. Que faire ?',
    choix: [
      'Acheter : un PER bas est une affaire.',
      'Recalculer le PER sur le bénéfice courant, sans la plus-value.',
      'Rien : le PER neutralise déjà les éléments exceptionnels.',
    ],
    correct: 1,
    explication:
      'Une plus-value ne se répète pas. Sur le bénéfice courant, le PER retrouve sa vraie valeur, souvent plus haute.',
  },
  {
    id: 'perte',
    titre: 'Une perte',
    question: 'Une société publie une perte ; le PER calculé est négatif. Comment le lire ?',
    choix: ['Comme un PER très bas, donc attractif.', 'Il n’a pas de sens : on ne lit pas de PER sur une perte.', 'Comme un PER très élevé.'],
    correct: 1,
    explication: 'Le PER rapporte le prix à un bénéfice. Sans bénéfice, il ne mesure plus rien : on regarde d’autres repères.',
  },
  {
    id: 'valeur',
    titre: 'Le piège de la valeur',
    question: 'Un PER bas, alors que les bénéfices baissent d’année en année. Est-ce une affaire ?',
    choix: [
      'Oui, le marché se trompe forcément.',
      'Pas forcément : le prix intègre peut-être la baisse attendue ; il faut l’expliquer d’abord.',
      'Oui, dès que le dividende est élevé.',
    ],
    correct: 1,
    explication: 'Un PER bas demande une explication avant d’être une opportunité : des bénéfices qui reculent le rendent trompeur.',
  },
  {
    id: 'secteurs',
    titre: 'Deux secteurs',
    question: 'Une banque affiche un PER plus bas qu’un distributeur. Laquelle est la moins chère ?',
    choix: ['La banque, sans hésiter.', 'On ne peut pas conclure : les PER « normaux » diffèrent d’un secteur à l’autre.', 'Le distributeur.'],
    correct: 1,
    explication: 'Le PER se compare dans un même secteur. Entre secteurs, les niveaux habituels ne sont pas les mêmes.',
  },
  {
    id: 'actions',
    titre: 'Le nombre d’actions qui change',
    question:
      'Le bénéfice par action de Sonatel était de {bpa_avant} avant le fractionnement ; il est de {bpa_apres} après. Le bénéfice a-t-il baissé ?',
    choix: [
      'Oui, nettement.',
      'Non : il y a dix fois plus d’actions, le même bénéfice se partage en dix fois plus de parts.',
      'On ne peut pas savoir.',
    ],
    correct: 1,
    explication: 'Un fractionnement ne change ni le bénéfice ni le PER : il divise le cours et le bénéfice par action d’autant.',
  },
];

export const MEMO = {
  titre: 'Fiche mémo : le PER',
  titreQuestions: 'L’essentiel',
  titreOrdre: 'Les formules',
  source: 'Cas étudié : Sonatel, comptes consolidés 2025, au cours de clôture de référence.',
};
