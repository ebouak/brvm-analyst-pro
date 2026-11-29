import { describe, expect, it } from 'vitest';
import { detecterConseil } from './gardeConseil';

const codes = (t: string) => detecterConseil(t).map((c) => c.code);

describe('garde anti-conseil — ce qui doit être refusé', () => {
  const REFUSES: Array<[string, string]> = [
    ['Achetez SNTS avant la fin du mois.', 'imperatif'],
    ['Vendez vos titres dès demain.', 'imperatif'],
    ['Conservez cette valeur, elle est solide.', 'imperatif'],
    ['Renforcez votre position sur Orange CI.', 'imperatif'],
    ['Je vous recommande d’acheter cette action.', 'je_recommande'],
    ["Nous vous conseillons de vendre avant l'assemblée.", 'je_recommande'],
    ['Je vous suggère de conserver vos titres.', 'je_recommande'],
    ['Mon conseil : gardez-la.', 'mon_conseil'],
    ['Vous devriez acheter SNTS.', 'devoir_operer'],
    ["Il est temps d'alléger la position.", 'devoir_operer'],
    ["C'est le moment d'acheter.", 'devoir_operer'],
    ['SNTS est une valeur à acheter.', 'a_acheter'],
    ['Un bon point d’entrée sur ce titre.', 'point_entree'],
    ['Objectif de cours : 25 000 FCFA.', 'objectif_cours'],
    ['Le cours cible se situe plus haut.', 'objectif_cours'],
    ['Target price: 30 000.', 'objectif_cours'],
    ['Notre recommandation est BUY.', 'anglais'],
    ['Signal d’achat sur la valeur.', 'signal_reco'],
    ['Cette action va monter.', 'promesse'],
    ['Je pense qu’il faut acheter ces titres maintenant.', 'devoir_operer'],
    ['Pensez à acheter des actions SNTS maintenant.', 'operation_sur_titre'],
  ];
  it.each(REFUSES)('%s', (texte) => {
    expect(detecterConseil(texte).length).toBeGreaterThan(0);
  });

  it('range chaque refus sous le bon code', () => {
    for (const [texte, code] of REFUSES) expect(codes(texte)).toContain(code);
  });

  it('ignore la casse, les accents et les apostrophes typographiques', () => {
    expect(detecterConseil('ACHETEZ SNTS').length).toBeGreaterThan(0);
    expect(detecterConseil('Je vous recommande d’acheter.').length).toBeGreaterThan(0);
    expect(detecterConseil('ALLÉGEZ la ligne').length).toBeGreaterThan(0);
  });
});

describe('garde anti-conseil — ce qui doit passer', () => {
  const ADMIS = [
    'Bonjour Awa, pour acheter des actions à la BRVM, il faut ouvrir un compte-titres auprès d’une SGI agréée.',
    "La liste officielle des SGI est publiée par l'AMF-UMOA : https://www.amf-umoa.org/accueil/intervenant",
    'Le cours de SNTS était de 25 000 FCFA à la clôture de la séance, en hausse de 1,2 %.',
    "Le dividende net de l'exercice 2025 est de 1 200 FCFA par action, payé le 15 juin.",
    'La décision d’investir vous appartient, selon votre profil de risque.',
    'Nous ne donnons pas de conseil d’investissement personnalisé.',
    'Vous pouvez comparer les sociétés cotées sur https://www.westbourse.com/societes.',
    'Comment acheter des actions ? Passez un ordre via votre SGI.',
  ];
  it.each(ADMIS)('%s', (texte) => {
    expect(detecterConseil(texte)).toEqual([]);
  });
});
