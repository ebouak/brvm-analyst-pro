/**
 * Mots des extraits Sonatel 2025 : onglets, textes alternatifs, explications des
 * annotations. AUCUN chiffre ici (test) hors années : les valeurs viennent de la
 * source vérifiée, la géométrie du manifeste généré par le script d'extraction.
 */
export const TEXTES_EXTRAITS: Record<string, { onglet: string; alt: string }> = {
  'compte-de-resultat': {
    onglet: 'Compte de résultat',
    alt: 'Compte de résultat consolidé de Sonatel, exercices 2025 et 2024, en millions de FCFA, tel que publié par la société.',
  },
  'bilan-actif': {
    onglet: 'Actif',
    alt: 'Actif du bilan consolidé de Sonatel, fin des exercices 2025 et 2024, en millions de FCFA.',
  },
  'bilan-passif': {
    onglet: 'Passif',
    alt: 'Passif et capitaux propres du bilan consolidé de Sonatel, fin des exercices 2025 et 2024, en millions de FCFA.',
  },
  'flux-activite': {
    onglet: 'Activité et investissement',
    alt: 'Tableau des flux de trésorerie de Sonatel, première page : activité et investissements, en millions de FCFA.',
  },
  'flux-financement': {
    onglet: 'Financement et trésorerie',
    alt: 'Tableau des flux de trésorerie de Sonatel, suite : financement et variation de la trésorerie, en millions de FCFA.',
  },
  affectation: {
    onglet: 'Affectation du résultat',
    alt: 'Projet de résolution sur l’affectation du résultat de l’exercice 2025 : dividende brut, retenue à la source, dividende net, report en réserves.',
  },
  'attestation-titre': {
    onglet: 'Le titre',
    alt: 'Page de titre de l’attestation des commissaires aux comptes sur les informations financières consolidées de Sonatel, exercice 2025.',
  },
  'attestation-perimetre': {
    onglet: 'Ce qui est contrôlé',
    alt: 'Attestation des commissaires aux comptes : périmètre du contrôle, sans les notes annexes.',
  },
  'attestation-chiffres': {
    onglet: 'Les chiffres repris',
    alt: 'Attestation des commissaires aux comptes : chiffres clés repris des tableaux, en millions de FCFA.',
  },
  'attestation-conclusion': {
    onglet: 'La conclusion',
    alt: 'Attestation des commissaires aux comptes : conclusion, aucune anomalie significative relevée.',
  },
};

export const TEXTES_ANNOTATIONS: Record<string, { titre: string; texte: string }> = {
  'cr-ca': { titre: 'Chiffre d’affaires', texte: 'Tout ce que le groupe a facturé sur l’année. La première ligne, et la plus regardée.' },
  'cr-exploitation': {
    titre: 'Résultat d’exploitation',
    texte: 'Ce que rapporte l’activité elle-même, avant la dette et l’impôt. C’est la ligne à comparer d’une année sur l’autre.',
  },
  'cr-financier': { titre: 'Résultat financier', texte: 'Le coût de la dette et les autres produits et charges financiers.' },
  'cr-impot': { titre: 'Impôt sur les sociétés', texte: 'L’impôt dû sur les bénéfices de l’année.' },
  'cr-net': {
    titre: 'Résultat net de l’ensemble consolidé',
    texte: 'Le bénéfice de tout le groupe, filiales comprises. La société l’a elle-même surligné.',
  },
  'cr-groupe': {
    titre: 'Part du groupe',
    texte: 'La part du bénéfice qui revient aux actionnaires de Sonatel. C’est elle qui sert au bénéfice par action.',
  },
  'cr-minoritaires': {
    titre: 'Part des minoritaires',
    texte: 'La part qui revient aux autres actionnaires des filiales du Mali, de Guinée, de Bissau et de Sierra Leone.',
  },
  'actif-non-courant': {
    titre: 'Actif non courant',
    texte: 'Ce que le groupe garde plus d’un an : réseaux, licences, participations.',
  },
  disponibilites: {
    titre: 'Disponibilités',
    texte: 'L’argent en banque et les placements mobilisables tout de suite, à la date de clôture.',
  },
  'actif-total': { titre: 'Total de l’actif', texte: 'La taille du bilan. Il est toujours égal au total du passif.' },
  'cp-groupe': {
    titre: 'Capitaux propres, part du groupe',
    texte: 'Ce qui appartient aux actionnaires de Sonatel une fois toutes les dettes payées.',
  },
  'cp-minoritaires': {
    titre: 'Capitaux propres des minoritaires',
    texte: 'La part des filiales détenue par d’autres actionnaires.',
  },
  'cp-total': { titre: 'Total des capitaux propres', texte: 'La somme des deux. À mettre en face des dettes financières.' },
  'dettes-fin-nc': {
    titre: 'Dettes financières à plus d’un an',
    texte: 'Les emprunts à rembourser au-delà de l’année qui suit.',
  },
  'dettes-fin-c': {
    titre: 'Dettes financières à moins d’un an',
    texte: 'Les emprunts à rembourser dans l’année. Avec les précédentes, elles forment l’endettement financier.',
  },
  'passif-total': { titre: 'Total du passif', texte: 'Égal au total de l’actif : le bilan est équilibré.' },
  'flux-resultat': {
    titre: 'Point de départ : le résultat net',
    texte: 'Le tableau part du bénéfice, puis corrige tout ce qui n’a été ni encaissé ni payé.',
  },
  'flux-exploitation': {
    titre: 'Flux des activités d’exploitation',
    texte: 'L’argent réellement dégagé par l’activité. On l’attend positif, et proche du résultat ou au-dessus.',
  },
  'flux-acquisitions': {
    titre: 'Investissements de l’année',
    texte: 'Ce que le groupe a dépensé en réseaux, équipements et logiciels.',
  },
  'flux-investissement': { titre: 'Flux d’investissement', texte: 'Le solde des investissements, des cessions et des placements.' },
  'flux-financement': {
    titre: 'Flux de financement',
    texte: 'Emprunts reçus, remboursements et dividendes versés au cours de l’année.',
  },
  'flux-change': {
    titre: 'Effet des taux de change',
    texte: 'La conversion en francs CFA de la trésorerie des filiales qui utilisent une autre monnaie.',
  },
  'flux-variation': {
    titre: 'Variation nette de trésorerie',
    texte: 'Le bilan de l’année : de combien la trésorerie a augmenté ou diminué.',
  },
  'flux-ouverture': {
    titre: 'Trésorerie à l’ouverture',
    texte: 'Le point de départ, repris du bilan de l’année précédente.',
  },
  'flux-cloture': {
    titre: 'Trésorerie à la clôture',
    texte: 'Le point d’arrivée. On le retrouve à l’identique dans les disponibilités du bilan.',
  },
  'div-brut': {
    titre: 'Dividende brut par action',
    texte: 'Proposé à l’assemblée générale, par action d’avant le fractionnement d’octobre.',
  },
  'div-retenue': {
    titre: 'Retenue à la source',
    texte: 'L’impôt sur le revenu des valeurs mobilières, prélevé avant le versement.',
  },
  'div-net': {
    titre: 'Dividende net par action',
    texte: 'Ce que l’actionnaire reçoit réellement, par action d’avant le fractionnement.',
  },
  'div-reliquat': {
    titre: 'Report en réserves',
    texte: 'La part du bénéfice de Sonatel SA qui n’est pas distribuée et reste dans l’entreprise.',
  },
  'att-titre': {
    titre: 'Ce que dit le titre',
    texte: 'Une attestation sur des informations financières, pas le rapport qui certifie les comptes. Le titre le dit déjà.',
  },
  'att-controle': {
    titre: 'Ce qui a été contrôlé',
    texte: 'Les tableaux publiés : compte de résultat, bilan, flux, variation des capitaux propres.',
  },
  'att-notes': {
    titre: 'Ce qui ne l’a pas été ici',
    texte: 'Les notes annexes ne font pas partie de cette attestation : elle ne remplace pas le rapport de certification complet.',
  },
  'att-cp': {
    titre: 'Capitaux propres repris',
    texte: 'Le même montant que dans le bilan : les commissaires citent les chiffres clés des tableaux.',
  },
  'att-actif': { titre: 'Total de l’actif repris', texte: 'Identique au total du bilan publié.' },
  'att-ca': { titre: 'Chiffre d’affaires repris', texte: 'Identique à la première ligne du compte de résultat.' },
  'att-conclusion': {
    titre: 'La conclusion',
    texte: 'Aucune anomalie significative relevée. C’est la phrase à chercher en premier : une réserve s’écrirait ici.',
  },
};
