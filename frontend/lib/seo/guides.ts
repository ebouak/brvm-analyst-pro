/**
 * Pages du plan SEO « formation bourse BRVM » (2026-12-04) : une page pilier et
 * ses guides d'appui. PUR : textes fixes et structure seulement.
 *
 * RÈGLE : aucun chiffre écrit à la main dans ces textes. Les chiffres (nombre de
 * SGI, frais, taux d'impôt, cours) vivent dans des BLOCS calculés au rendu à
 * partir de la base ou du barème sourcé (`lib/tax/rates.ts`) — voir
 * `components/seo/BlocsDonnees.tsx`. Une donnée absente fait disparaître son bloc.
 *
 * Pas de doublon : « investir BRVM débutant » est déjà la cible de /debutant,
 * la liste des SGI celle de /comparateur-sgi/annuaire, l'IPO celle du cours
 * Academy. Le pilier renvoie vers ces pages au lieu de les recopier.
 *
 * Testé dans guides.test.ts (longueurs title/description, vocabulaire, liens).
 */

export type BlocDonnees =
  | 'sgi-par-pays'
  | 'frais-sgi'
  | 'fiscalite-dividendes'
  | 'fiscalite-obligations'
  | 'plus-petits-cours';

export interface Lien {
  href: string;
  label: string;
}

export interface Section {
  titre: string;
  paragraphes: string[];
  points?: string[];
  bloc?: BlocDonnees;
  liens?: Lien[];
}

export interface Faq {
  q: string;
  a: string;
}

export interface Guide {
  slug: string;
  motCle: string;
  title: string;
  h1: string;
  description: string;
  chapo: string;
  sections: Section[];
  faq: Faq[];
}

export const PILIER = {
  chemin: '/formation-bourse-brvm',
  motCle: 'formation bourse BRVM',
  title: 'Formation bourse BRVM gratuite : cours pas à pas',
  h1: 'Formation bourse BRVM : apprenez à investir pas à pas',
  description:
    "Cours gratuits pour investir à la BRVM : bases, compte-titres, SGI, dividendes, analyse d'actions et obligations, avec les données WESTBOURSE.",
} as const;

/** Parcours du pilier, dans l'ordre : débuter, compte, IPO, dividendes, analyse, obligations. */
export const PARCOURS: readonly (Lien & { resume: string })[] = [
  { href: '/formations/academy/fondations-de-l-investisseur', label: 'Les fondations de l’investisseur (cours gratuit)', resume: 'Budget, épargne de précaution, psychologie et arnaques : à poser avant tout achat.' },
  { href: '/debutant', label: 'Investir à la BRVM quand on débute', resume: 'Le marché, les actions et les indices, sur les cours réels.' },
  { href: '/formation-bourse-brvm/ouvrir-compte-titres-brvm', label: 'Ouvrir un compte-titres BRVM', resume: 'Pièces demandées, choix de la SGI, frais.' },
  { href: '/formation-bourse-brvm/sgi-brvm', label: 'Les SGI de la BRVM', resume: 'Rôle des intermédiaires agréés et comment les comparer.' },
  { href: '/formations/academy/introduction-en-bourse-ipo-brvm', label: 'IPO à la BRVM', resume: 'Introduction en bourse : conditions, souscription, prix.' },
  { href: '/formation-bourse-brvm/dividendes-brvm', label: 'Dividendes BRVM', resume: 'Dates clés, rendement et impôt selon le pays de la société.' },
  { href: '/formation-bourse-brvm/analyser-action-brvm', label: 'Analyser une action BRVM', resume: 'PER, rendement, dette et croissance, pas à pas.' },
  { href: '/formation-bourse-brvm/obligations-brvm', label: 'Obligations BRVM', resume: 'Emprunts d’État et d’entreprises : coupon, durée, risques.' },
  { href: '/lexique-bourse-brvm', label: 'Lexique de la bourse BRVM', resume: 'Les termes de la bourse régionale, expliqués simplement.' },
];

export const FAQ_PILIER: readonly Faq[] = [
  {
    q: 'La formation est-elle gratuite ?',
    a: 'Oui pour le cours « Les fondations de l’investisseur », la Leçon 0 en vidéo, le guide du simulateur de SGI et les guides de cette page, sans compte. Les quatre niveaux certifiants de l’Academy sont payants, avec une leçon d’essai offerte.',
  },
  {
    q: 'Combien faut-il pour commencer à la BRVM ?',
    a: 'De quoi acheter au moins une action, plus les frais, en respectant le dépôt minimum éventuel de la SGI choisie. Les montants relevés en base figurent dans le guide « Ouvrir un compte-titres BRVM ».',
  },
  {
    q: 'Combien de temps pour se former ?',
    a: 'Le cours gratuit compte dix leçons courtes, chacune suivie d’un quiz. Chaque leçon de l’Academy affiche sa durée de lecture estimée.',
  },
  {
    q: 'WESTBOURSE est-elle une SGI ?',
    a: 'Non. WESTBOURSE n’exécute aucun ordre et ne garde aucun titre. Elle publie des données, des cours et un comparateur des SGI agréées par l’AMF-UMOA.',
  },
];

export const GUIDES: readonly Guide[] = [
  {
    slug: 'ouvrir-compte-titres-brvm',
    motCle: 'ouvrir un compte-titres BRVM',
    title: 'Ouvrir un compte-titres BRVM : documents, SGI et frais',
    h1: 'Comment ouvrir un compte-titres à la BRVM ?',
    description:
      'Pièces à fournir, choix de la SGI, frais et dépôt minimum : les étapes pour ouvrir un compte-titres BRVM depuis l’UEMOA ou l’étranger.',
    chapo:
      'À la BRVM, on n’achète pas une action directement : on passe par une SGI, une société de gestion et d’intermédiation agréée par l’AMF-UMOA, qui ouvre votre compte-titres et transmet vos ordres.',
    sections: [
      {
        titre: 'Les quatre étapes',
        paragraphes: ['L’ouverture suit le même schéma dans les huit pays de l’UEMOA.'],
        points: [
          'Choisir une SGI agréée, en comparant ses frais et son dépôt minimum.',
          'Remplir la convention d’ouverture de compte et le questionnaire de connaissance client.',
          'Fournir les pièces demandées par la SGI.',
          'Alimenter le compte, puis passer un premier ordre.',
        ],
      },
      {
        titre: 'Les pièces généralement demandées',
        paragraphes: [
          'La liste exacte est fixée par chaque SGI. On vous demande en général une pièce d’identité en cours de validité, un justificatif de domicile récent et les coordonnées du compte bancaire qui recevra le produit de vos ventes et vos dividendes. Une personne morale fournit en plus ses statuts et la preuve des pouvoirs de son représentant.',
        ],
      },
      {
        titre: 'Ce que coûte un compte-titres',
        paragraphes: [
          'Trois postes reviennent chez toutes les SGI : le courtage prélevé sur chaque ordre, les droits de garde des titres et le dépôt minimum demandé à l’ouverture. Les écarts entre SGI sont réels ; les fourchettes ci-dessous viennent des barèmes relevés en base.',
        ],
        bloc: 'frais-sgi',
        liens: [{ href: '/comparateur-sgi/simuler', label: 'Simuler le coût d’un ordre dans chaque SGI' }],
      },
      {
        titre: 'Le premier achat',
        paragraphes: [
          'Les actions se négocient à l’unité : le ticket d’entrée est le cours d’une action, plus les frais. Voici les cours les plus bas de la dernière séance.',
        ],
        bloc: 'plus-petits-cours',
      },
    ],
    faq: [
      { q: 'Peut-on ouvrir un compte-titres en ligne ?', a: 'Certaines SGI proposent une ouverture à distance, avec envoi des pièces par voie électronique. Renseignez-vous auprès de la SGI ; l’annuaire WESTBOURSE renvoie vers le site de chacune.' },
      { q: 'Combien de temps prend l’ouverture ?', a: 'Le délai dépend de la SGI et de la complétude du dossier. Un dossier complet évite les allers-retours.' },
      { q: 'Peut-on avoir des comptes dans plusieurs SGI ?', a: 'Oui. Rien n’interdit de détenir plusieurs comptes-titres, par exemple pour comparer les services.' },
    ],
  },
  {
    slug: 'sgi-brvm',
    motCle: 'liste des SGI BRVM',
    title: 'SGI BRVM : liste, rôle et frais de courtage',
    h1: 'Les SGI de la BRVM : rôle, liste et comment choisir',
    description:
      'Qu’est-ce qu’une SGI, combien en compte chaque pays de l’UEMOA et comment comparer leurs frais : le guide des intermédiaires agréés de la BRVM.',
    chapo:
      'Les SGI, sociétés de gestion et d’intermédiation, sont les seules habilitées à passer des ordres à la BRVM. Elles sont agréées par l’AMF-UMOA, le régulateur du marché financier régional.',
    sections: [
      {
        titre: 'Le rôle d’une SGI',
        paragraphes: [
          'Une SGI ouvre et tient votre compte-titres, transmet vos ordres d’achat et de vente à la bourse, encaisse pour vous dividendes et coupons, et vous adresse vos relevés. Les titres sont enregistrés au Dépositaire central, le DC/BR.',
        ],
      },
      {
        titre: 'Combien de SGI par pays',
        paragraphes: ['Décompte tiré de l’annuaire WESTBOURSE, établi à partir des sources officielles de la BRVM.'],
        bloc: 'sgi-par-pays',
        liens: [{ href: '/comparateur-sgi/annuaire', label: 'Voir l’annuaire complet des SGI' }],
      },
      {
        titre: 'Comment choisir',
        paragraphes: ['Quatre critères, à peser selon votre usage.'],
        points: [
          'Le coût : courtage par ordre, droits de garde, frais de tenue de compte.',
          'Le dépôt minimum demandé à l’ouverture.',
          'Le service : ordres en ligne, relevés, réactivité.',
          'La proximité, si vous préférez un interlocuteur dans votre pays.',
        ],
        bloc: 'frais-sgi',
        liens: [{ href: '/comparateur-sgi/trouver', label: 'Trouver la SGI adaptée à votre profil' }],
      },
    ],
    faq: [
      { q: 'Quelle SGI choisir ?', a: 'Celle dont les frais et le service correspondent à votre usage : qui passe peu d’ordres regarde d’abord les droits de garde, qui en passe souvent regarde le courtage. Le comparateur WESTBOURSE met les barèmes côte à côte.' },
      { q: 'Une SGI d’un autre pays peut-elle acheter toutes les actions ?', a: 'Oui. La BRVM est une bourse commune aux huit pays de l’UEMOA : une SGI agréée accède à toutes les sociétés cotées, quel que soit son pays.' },
    ],
  },
  {
    slug: 'dividendes-brvm',
    motCle: 'dividendes BRVM',
    title: 'Dividendes BRVM : rendement, calendrier et fiscalité',
    h1: 'Dividendes BRVM : comment toucher des revenus réguliers',
    description:
      'Fonctionnement des dividendes à la BRVM : dates de détachement et de paiement, rendement, impôt retenu à la source selon le pays de la société.',
    chapo:
      'Une partie des sociétés cotées à la BRVM verse chaque année une part de son bénéfice à ses actionnaires : le dividende. Trois notions suffisent pour s’y retrouver.',
    sections: [
      {
        titre: 'Les dates qui comptent',
        paragraphes: [
          'L’assemblée générale vote le dividende. La BRVM publie ensuite un avis qui fixe la date de détachement et la date de paiement.',
          'Pour toucher le dividende, il faut détenir l’action avant la date de détachement. Ce jour-là, le cours s’ajuste en principe du montant détaché : acheter la veille pour vendre le lendemain ne crée pas de gain automatique.',
        ],
        liens: [{ href: '/calendrier', label: 'Calendrier des paiements et des assemblées générales' }],
      },
      {
        titre: 'Le rendement',
        paragraphes: [
          'Le rendement rapporte le dividende au cours de l’action. Un rendement élevé peut venir d’un dividende généreux comme d’un cours qui a chuté : il se lit avec la régularité des versements et les résultats de la société.',
        ],
      },
      {
        titre: 'L’impôt sur les dividendes',
        paragraphes: [
          'L’impôt (IRVM) est retenu à la source avant le versement, au taux du pays de la société qui paie, et non du pays de l’actionnaire. Barème en vigueur, avec la source de chaque taux :',
        ],
        bloc: 'fiscalite-dividendes',
        liens: [{ href: '/fiscalite', label: 'Simuler l’impôt sur vos dividendes' }],
      },
    ],
    faq: [
      { q: 'Quand les dividendes sont-ils versés ?', a: 'Une fois par an pour la plupart des sociétés, après l’assemblée générale qui approuve les comptes. La date exacte figure dans l’avis publié par la BRVM.' },
      { q: 'Les dividendes sont-ils imposés ?', a: 'Oui, par une retenue à la source au taux du pays de la société émettrice. Le montant crédité sur votre compte est déjà net de cet impôt.' },
    ],
  },
  {
    slug: 'analyser-action-brvm',
    motCle: 'analyser une action BRVM',
    title: 'Analyser une action BRVM : PER, rendement et ratios',
    h1: 'Comment analyser une action de la BRVM ?',
    description:
      'Méthode simple pour lire une action BRVM : PER, rendement du dividende, dette et croissance des résultats, avec les données WESTBOURSE.',
    chapo:
      'Analyser une action, c’est confronter son prix à ce que la société produit. Quatre lectures suffisent pour une première approche ; aucune ne se lit seule.',
    sections: [
      {
        titre: 'Le PER : combien d’années de bénéfice payez-vous ?',
        paragraphes: [
          'Le PER divise le cours par le bénéfice par action. Un PER bas peut signaler une action bon marché, ou un bénéfice que le marché croit en recul. Il se compare d’abord aux sociétés du même secteur.',
        ],
        liens: [{ href: '/formations/academy/comprendre-le-per-et-la-valorisation-a-la-brvm', label: 'Cours : comprendre le PER à la BRVM' }],
      },
      {
        titre: 'Le rendement du dividende',
        paragraphes: ['Dividende divisé par le cours. Il se lit avec la régularité des versements sur plusieurs années.'],
        liens: [{ href: '/formation-bourse-brvm/dividendes-brvm', label: 'Guide des dividendes BRVM' }],
      },
      {
        titre: 'La dette et les fonds propres',
        paragraphes: [
          'Une société très endettée peut voir son bénéfice fondre quand les taux montent ou que l’activité ralentit. Pour une banque, la lecture est différente : on regarde la rentabilité des fonds propres et la qualité du portefeuille de crédits.',
        ],
      },
      {
        titre: 'La croissance des résultats',
        paragraphes: [
          'Un bénéfice qui progresse sur plusieurs exercices soutient le dividende et la valorisation. Les comptes publiés de chaque société sont repris sur sa fiche.',
        ],
        liens: [
          { href: '/societes', label: 'Fiches des sociétés cotées' },
          { href: '/formations/academy/etudes-de-cas-reels-brvm', label: 'Cours : quatre cas réels analysés' },
        ],
      },
    ],
    faq: [
      { q: 'Quel est un bon PER à la BRVM ?', a: 'Il n’existe pas de seuil universel : un PER se juge par rapport au secteur, à la croissance attendue et à la liquidité du titre.' },
      { q: 'Où trouver les comptes d’une société cotée ?', a: 'Les sociétés publient leurs états financiers, repris par la BRVM. WESTBOURSE les présente sur la fiche de chaque société, avec la source.' },
    ],
  },
  {
    slug: 'obligations-brvm',
    motCle: 'obligations BRVM',
    title: 'Obligations BRVM : investir dans les emprunts',
    h1: 'Investir dans les obligations à la BRVM',
    description:
      'Emprunts d’État et d’entreprises cotés à la BRVM : coupon, durée, remboursement, risques et fiscalité des intérêts.',
    chapo:
      'Une obligation est un prêt : vous prêtez à un État ou à une entreprise, qui vous verse un intérêt, le coupon, puis rembourse le capital à l’échéance.',
    sections: [
      {
        titre: 'Coupon, durée, amortissement',
        paragraphes: [
          'Le coupon est fixé à l’émission. Le capital est remboursé soit en une fois à l’échéance, soit par tranches au fil des années : c’est l’amortissement. Plus la durée est longue, plus le prix de l’obligation réagit aux variations de taux.',
        ],
      },
      {
        titre: 'Les risques',
        paragraphes: [
          'Le risque principal est que l’émetteur ne paie pas à temps. Vient ensuite la liquidité : sur le marché secondaire de la BRVM, beaucoup d’obligations s’échangent peu, et revendre avant l’échéance peut prendre du temps.',
        ],
      },
      {
        titre: 'L’impôt sur les intérêts',
        paragraphes: ['Barème en vigueur, par pays de l’émetteur, avec la source de chaque taux :'],
        bloc: 'fiscalite-obligations',
      },
    ],
    faq: [
      { q: 'Comment souscrire à un emprunt obligataire ?', a: 'Pendant la période de souscription, par l’intermédiaire d’une SGI, qui transmet votre demande. Une fois l’obligation cotée, elle s’achète en bourse comme une action.' },
    ],
  },
  {
    slug: 'cours-brvm-pdf',
    motCle: 'cours BRVM PDF',
    title: 'Cours BRVM PDF gratuit : le guide de l’investisseur',
    h1: 'Le guide BRVM gratuit en PDF',
    description:
      'Le guide WESTBOURSE pour investir à la BRVM, imprimable en PDF : les bases, le compte-titres, les dividendes, l’analyse et les obligations.',
    chapo:
      'Tous les guides de la formation rassemblés sur une seule page imprimable. Utilisez le bouton « Enregistrer en PDF » pour la garder hors ligne.',
    sections: [],
    faq: [],
  },
];

export const guide = (slug: string): Guide | undefined => GUIDES.find((g) => g.slug === slug);
export const cheminGuide = (slug: string) => `${PILIER.chemin}/${slug}`;
