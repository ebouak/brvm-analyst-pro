/**
 * Leçon 4 « Analyser une banque cotée » — textes ajoutés par l'expérience premium.
 * AUCUN chiffre ici (test) hors années : les valeurs viennent de
 * lib/academy/cas/banque.ts, injectées par {clés} quand un texte en a besoin.
 */
export const OBJECTIFS: readonly string[] = [
  'Expliquer comment une banque gagne de l’argent, et ce que ce métier lui fait courir.',
  'Lire un bilan bancaire : d’où viennent les ressources, où vont les emplois.',
  'Suivre le compte de résultat du produit net bancaire au résultat net, et lire le coût du risque.',
  'Situer une banque dans la réglementation de l’UMOA sans confondre solvabilité et liquidité.',
  'Éviter les huit pièges les plus fréquents de l’analyse bancaire.',
];

export const CAS = 'Société Générale Côte d’Ivoire, exercice 2025';

export const ACCROCHE = 'Comment une banque gagne-t-elle de l’argent ?';
export const CTA = 'Ouvrir le bilan de la banque';

export const PANNEAU = {
  titre: 'Étude de cas · Société Générale Côte d’Ivoire',
  libelles: {
    pnb: 'Produit net bancaire, publié',
    rn: 'Résultat net, publié',
    coef: 'Coefficient d’exploitation, publié',
    creditsDepots: 'Crédits ÷ dépôts, calculé par WestBourse',
  },
  /** {exercice} et {luLe} : lus dans la source. */
  note: 'Comptes annuels {exercice} publiés par la banque, lus en base WestBourse le {luLe}. Aucun cours de bourse ici : une seule base, les comptes.',
};

export const PARCOURS = {
  titre: 'Votre parcours',
  /** {faits} et {total} : comptés par le composant. */
  progression: '{faits} sur {total} ateliers terminés',
  ateliers: [
    { id: 'bilan', titre: 'Lire le bilan d’une banque' },
    { id: 'cascade', titre: 'Suivre le résultat sur deux exercices' },
    { id: 'labo', titre: 'Simuler une banque' },
    { id: 'pieges', titre: 'Déjouer les huit pièges' },
  ],
} as const;

export type IdBlocTexte = 'depots' | 'autresRessources' | 'fondsPropres' | 'credits' | 'autresEmplois';

export const BILAN = {
  titre: 'Anatomie du bilan : d’où vient l’argent, où il va',
  intro: 'Le bilan {exercice} de Société Générale Côte d’Ivoire, à l’échelle. Touchez un bloc pour lire ce qu’il contient.',
  ressources: 'Ressources',
  ressourcesSous: 'qui finance la banque',
  emplois: 'Emplois',
  emploisSous: 'ce qu’elle en fait',
  total: 'Total du bilan',
  choisir: 'Choisissez un bloc du bilan pour afficher son explication.',
  contient: 'Ce qu’on y trouve',
  sansMontant: 'Le détail de ces lignes n’est pas dans la source utilisée : libellés sans montant.',
  blocs: {
    depots: {
      libelle: 'Dépôts de la clientèle',
      texte: 'L’argent confié par les particuliers, les entreprises et les institutions. C’est la ressource principale : la banque doit la rendre, à vue ou à l’échéance convenue.',
      lignes: ['Dépôts à vue', 'Dépôts à terme', 'Comptes et plans d’épargne'],
    },
    autresRessources: {
      libelle: 'Autres ressources',
      texte: 'Les emprunts auprès d’autres banques, le refinancement de la Banque centrale, et les autres dettes. Ce montant est obtenu par différence, total moins dépôts moins capitaux propres : il n’est pas publié tel quel.',
      lignes: ['Dettes interbancaires', 'Refinancement de la Banque centrale', 'Dettes représentées par un titre', 'Provisions et autres passifs'],
    },
    fondsPropres: {
      libelle: 'Capitaux propres',
      texte: 'Le capital, les réserves et le résultat mis en réserve. C’est le coussin qui absorbe les pertes. Attention : la solvabilité réglementaire retient des fonds propres effectifs, calculés selon d’autres règles.',
      lignes: ['Capital', 'Réserves', 'Report à nouveau et résultat'],
    },
    credits: {
      libelle: 'Crédits à la clientèle',
      texte: 'Le premier emploi de la banque, et sa première source de revenus. C’est aussi là que se loge l’essentiel du risque : un crédit peut ne pas être remboursé.',
      lignes: ['Crédits à court terme', 'Crédits à moyen et long terme', 'Crédits aux particuliers'],
    },
    autresEmplois: {
      libelle: 'Autres emplois',
      texte: 'Les titres détenus, la trésorerie, les placements auprès d’autres banques et les immobilisations. Ce montant est obtenu par différence, total moins crédits : il n’est pas publié tel quel.',
      lignes: ['Titres, notamment de dette publique', 'Caisse et Banque centrale', 'Prêts aux autres banques', 'Immobilisations'],
    },
  } satisfies Record<IdBlocTexte, { libelle: string; texte: string; lignes: readonly string[] }>,
  ratios: {
    titre: 'Ce que ce bilan dit en trois ratios',
    creditsDepots: 'Crédits ÷ dépôts',
    souffrance: 'Créances en souffrance',
    couverture: 'Couverture par les provisions',
  },
  legende: 'Source : comptes {exercice} publiés par Société Générale Côte d’Ivoire, en base WestBourse, lus le {luLe}. Dépôts, crédits, capitaux propres, total du bilan, taux de créances en souffrance et de couverture : publiés. « Autres » et crédits ÷ dépôts : calculés par WestBourse.',
};

export const CASCADE = {
  titre: 'Du produit net bancaire au résultat net',
  /** {annee} : l'exercice affiché. */
  titreExercice: 'Exercice {annee}, en milliards de FCFA',
  intro: 'Comparez les deux exercices : l’activité grandit, mais le coût du risque grandit plus vite.',
  choisir: 'Exercice affiché',
  libelles: {
    pnb: 'Produit net bancaire',
    frais: 'Frais généraux et amortissements',
    rbe: 'Résultat brut d’exploitation',
    risque: 'Coût du risque',
    autres: 'Impôt et autres éléments, par différence',
    rn: 'Résultat net',
  },
  variations: {
    titre: 'D’un exercice à l’autre',
    poste: 'Poste',
    variation: 'Variation',
  },
  noteArrondi: 'Écart d’arrondi du document :',
  legende:
    'Source : comptes {avant} et {apres} publiés par Société Générale Côte d’Ivoire, en base WestBourse, lus le {luLe}. Produit net bancaire, résultat brut d’exploitation, coût du risque et résultat net : publiés. Frais généraux (produit net bancaire moins résultat brut d’exploitation), ligne « impôt et autres » et variations : calculés par WestBourse. La source ne donne pas de résultat avant impôt : la cascade n’en affiche pas.',
  diagnostic: {
    titre: 'Le diagnostic de l’analyste',
    puces: ['Activité en hausse', 'Risque en hausse', 'Bénéfice stable'],
    texte:
      'Le produit net bancaire progresse, mais les frais progressent plus vite et le coût du risque bien plus vite encore : le résultat net reste à peu près au niveau de l’exercice précédent. Il reste à comprendre d’où vient la hausse du coût du risque : quelques gros dossiers, ou une dégradation plus large du portefeuille ? Les créances en souffrance et la couverture aident à y répondre. Analyse d’exercices passés, sans recommandation d’achat ou de vente.',
  },
};

export const LAB = {
  titre: 'Laboratoire de performance bancaire',
  intro: 'Une banque fictive. Changez un montant : les indicateurs se recalculent, et l’explication dit ce que votre dernier changement a fait.',
  badge: 'Données fictives',
  prereglages: 'Choisir une banque fictive',
  noms: { equilibree: 'Banque fictive équilibrée', tension: 'Banque fictive sous tension' },
  unite: 'Md FCFA',
  groupes: {
    bilan: 'Le bilan',
    risque: 'Le risque de crédit',
    resultat: 'Le compte de résultat',
  },
  libelles: {
    depots: 'Dépôts de la clientèle',
    credits: 'Crédits à la clientèle',
    tauxSouffrance: 'Taux de créances en souffrance',
    couverture: 'Taux de couverture',
    pnb: 'Produit net bancaire',
    frais: 'Frais généraux',
    coutRisque: 'Coût du risque',
    tauxImpot: 'Taux d’impôt pédagogique',
  },
  sorties: {
    creditsDepots: 'Crédits ÷ dépôts',
    encoursSouffrance: 'Encours en souffrance',
    provisions: 'Provisions constituées',
    coefficient: 'Coefficient d’exploitation',
    rbe: 'Résultat brut d’exploitation',
    coutRisqueCredits: 'Coût du risque ÷ crédits',
    resultatAvantImpot: 'Résultat avant impôt',
    impot: 'Impôt',
    resultatNet: 'Résultat net',
  },
  nonInterpretable: 'Non interprétable',
  dernierChangement: 'Ce que votre dernier changement a fait',
  attente: 'Modifiez un montant, au curseur ou au clavier, pour voir ce qu’il change.',
  note: 'Simulation simplifiée : un seul taux d’impôt, sans report de pertes ; le coût du risque est saisi à part, alors que dans la réalité il dépend des créances en souffrance et de leur couverture. Le ratio crédits ÷ dépôts n’est pas un ratio réglementaire. Aucune de ces banques n’existe.',
};

export const PIEGES = {
  verifier: 'À vérifier',
};

export const MEMO = {
  titre: 'Fiche mémo : analyser une banque cotée',
  titreQuestions: 'L’essentiel',
  titreOrdre: 'Les formules',
  libelles: {
    pnb: 'Produit net bancaire',
    rn: 'Résultat net',
    coef: 'Coefficient d’exploitation',
    roe: 'ROE de clôture, calculé',
    risqueCredits: 'Coût du risque ÷ crédits, calculé',
    souffrance: 'Créances en souffrance',
    couverture: 'Couverture',
  },
  source: 'Cas étudié : Société Générale Côte d’Ivoire, comptes {exercice} publiés par la banque, base WestBourse lue le {luLe}.',
};

export const LIENS_CAS: readonly { label: string; href: string }[] = [
  { label: 'La fiche Société Générale Côte d’Ivoire sur WestBourse', href: '/societes/SGBC' },
];
