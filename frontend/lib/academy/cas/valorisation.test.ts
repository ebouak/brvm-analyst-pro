import { describe, expect, it } from 'vitest';
import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import {
  calculerRatios,
  casSonatelValorisation,
  etapesEnquete,
  expliquerVariation,
  lecturePosition,
  missionsSonatel,
  verifierSaisie,
} from './valorisation';

const R = donnees.ratios_calcules;

describe('calculerRatios', () => {
  it('reproduit l’exemple fictif de la leçon : 60 / 40 / 8', () => {
    const r = calculerRatios({ resultat: 8, fondsPropres: 40, capitalisation: 60 });
    expect(r.pb).toBeCloseTo(1.5, 10);
    expect(r.roe).toBeCloseTo(0.2, 10);
    expect(r.per).toBeCloseTo(7.5, 10);
    expect(r.identite).toBeCloseTo(1.5, 10); // P/B = PER × ROE
    expect(r.raisons).toEqual({});
  });
  it('fonds propres nuls ou négatifs : ni P/B ni ROE', () => {
    for (const fondsPropres of [0, -10]) {
      const r = calculerRatios({ resultat: 8, fondsPropres, capitalisation: 60 });
      expect(r.pb).toBeNull();
      expect(r.roe).toBeNull();
      expect(r.raisons.pb).toBe('fonds-propres-non-positifs');
      expect(r.raisons.roe).toBe('fonds-propres-non-positifs');
      expect(r.per).toBeCloseTo(7.5, 10);
      expect(r.identite).toBeNull();
    }
  });
  it('résultat nul ou négatif : pas de PER, mais un ROE (négatif = perte)', () => {
    const r = calculerRatios({ resultat: -4, fondsPropres: 40, capitalisation: 60 });
    expect(r.per).toBeNull();
    expect(r.raisons.per).toBe('resultat-non-positif');
    expect(r.roe).toBeCloseTo(-0.1, 10);
    expect(r.pb).toBeCloseTo(1.5, 10);
    expect(calculerRatios({ resultat: 0, fondsPropres: 40, capitalisation: 60 }).per).toBeNull();
  });
  it('capitalisation nulle : ni P/B ni PER ; entrée illisible : donnée manquante', () => {
    const r = calculerRatios({ resultat: 8, fondsPropres: 40, capitalisation: 0 });
    expect(r.pb).toBeNull();
    expect(r.per).toBeNull();
    expect(r.raisons.pb).toBe('capitalisation-non-positive');
    expect(r.roe).toBeCloseTo(0.2, 10);
    const n = calculerRatios({ resultat: Number.NaN, fondsPropres: 40, capitalisation: 60 });
    expect(n.roe).toBeNull();
    expect(n.per).toBeNull();
    expect(n.raisons.roe).toBe('donnee-manquante');
  });
});

describe('expliquerVariation', () => {
  const base = { resultat: 8, fondsPropres: 40, capitalisation: 60 };
  const expl = (apres: typeof base) => expliquerVariation(base, apres, calculerRatios(base), calculerRatios(apres));
  it('résultat en hausse : ROE monte, PER baisse, P/B inchangé', () => {
    const e = expl({ ...base, resultat: 10 });
    expect(e.entree).toBe('resultat');
    expect(e.ratios).toEqual({ pb: 'stable', roe: 'hausse', per: 'baisse' });
    expect(e.phrase).toMatch(/P\/B ne bouge pas : il ne dépend pas du résultat/);
  });
  it('fonds propres en hausse : P/B et ROE baissent, PER inchangé', () => {
    const e = expl({ ...base, fondsPropres: 50 });
    expect(e.entree).toBe('fondsPropres');
    expect(e.ratios).toEqual({ pb: 'baisse', roe: 'baisse', per: 'stable' });
    expect(e.phrase).toMatch(/PER ne bouge pas/);
  });
  it('capitalisation en baisse : P/B et PER baissent, ROE inchangé', () => {
    const e = expl({ ...base, capitalisation: 48 });
    expect(e.entree).toBe('capitalisation');
    expect(e.ratios).toEqual({ pb: 'baisse', roe: 'stable', per: 'baisse' });
    expect(e.phrase).toMatch(/ROE ne bouge pas/);
  });
  it('un ratio qui disparaît est dit, plusieurs entrées changées = nouvelles hypothèses', () => {
    const e = expl({ ...base, resultat: -2 });
    expect(e.ratios.per).toBe('indisponible');
    expect(e.phrase).toMatch(/PER n’a plus de sens/);
    const m = expl({ resultat: 342, fondsPropres: 1160.7, capitalisation: 4040 });
    expect(m.entree).toBeNull();
    expect(m.phrase).toMatch(/Nouvelles hypothèses/);
    expect(expl(base).phrase).toBe('');
  });
});

describe('lecturePosition', () => {
  it('prime, décote, pair, perte ; rien sans P/B', () => {
    expect(lecturePosition(calculerRatios({ resultat: 8, fondsPropres: 40, capitalisation: 60 }))).toEqual({ prix: 'prime', perte: false });
    expect(lecturePosition(calculerRatios({ resultat: 2, fondsPropres: 40, capitalisation: 28 }))).toEqual({ prix: 'decote', perte: false });
    expect(lecturePosition(calculerRatios({ resultat: 2, fondsPropres: 40, capitalisation: 40.4 })).prix).toBe('pair');
    expect(lecturePosition(calculerRatios({ resultat: -2, fondsPropres: 40, capitalisation: 60 })).perte).toBe(true);
    expect(lecturePosition(calculerRatios({ resultat: 8, fondsPropres: -1, capitalisation: 60 })).prix).toBeNull();
  });
});

describe('verifierSaisie', () => {
  it('pourcentage : « 29,5 », « 29,5 % » et « 0,295 » sont justes', () => {
    for (const s of ['29,5', '29,5 %', '29.5%', '0,295']) expect(verifierSaisie(s, 29.46, { tolerance: 0.15, pourcentage: true }), s).toBe('juste');
    expect(verifierSaisie('35', 29.46, { tolerance: 0.15, pourcentage: true })).toBe('faux');
  });
  it('ratio : « 3,48 », « 3,48 fois », « 3,48x » ; vide ou texte = illisible', () => {
    for (const s of ['3,48', '3,48 fois', '3,48x', ' 3,5 ']) expect(verifierSaisie(s, 3.4806, { tolerance: 0.02 }), s).toBe('juste');
    expect(verifierSaisie('2,6', 3.4806, { tolerance: 0.02 })).toBe('faux');
    for (const s of ['', 'trois', '3,4,8']) expect(verifierSaisie(s, 3.4806, { tolerance: 0.02 }), s).toBe('illisible');
  });
});

describe('cas Sonatel (comptes 2025, cours de référence)', () => {
  const c = casSonatelValorisation();
  it('retrouve les ratios de la source vérifiée', () => {
    expect(c.pb.valeur).toBe(R.pb_part_du_groupe);
    expect(c.roe.valeur).toBe(R.roe_part_du_groupe_pct);
    expect(c.per.valeur).toBe(R.per_part_du_groupe);
    expect(c.rendementBrut.valeur).toBe(R.rendement_brut_pct);
    expect(c.rendementNet.valeur).toBe(R.rendement_net_pct);
    expect(c.capitalisation.valeur).toBe(R.capitalisation_md);
    expect(c.identite.valeur).toBe(R.pb_part_du_groupe);
  });
  it('chaque chiffre dit sa nature, et la date est celle de la source', () => {
    expect(c.date).toBe(donnees.cours_reference.date);
    expect(c.cours.categorie).toBe('publie');
    expect(c.fondsPropresGroupe.categorie).toBe('publie');
    expect(c.resultatGroupe.categorie).toBe('publie');
    for (const k of ['pb', 'roe', 'per', 'rendementBrut', 'rendementNet', 'capitalisation', 'dividendeBrut'] as const) expect(c[k].categorie).toBe('calcule');
    expect(c.dividendeBrut.valeur).toBe(donnees.titres.par_action_apres_fractionnement.dividende_brut);
    expect(c.dividendeNet.valeur).toBe(donnees.titres.par_action_apres_fractionnement.dividende_net);
  });
  it('entrées du laboratoire en Md FCFA, cohérentes avec les ratios', () => {
    const r = calculerRatios(c.entrees);
    expect(Math.round(r.pb! * 100) / 100).toBe(R.pb_part_du_groupe);
    expect(Math.round(r.roe! * 1000) / 10).toBe(R.roe_part_du_groupe_pct);
  });
});

describe('missions de lecture et enquête', () => {
  it('chaque choix est une ligne du document, avec sa valeur publiée ; une seule bonne réponse', () => {
    for (const m of missionsSonatel()) {
      expect(m.choix.filter((x) => x.zone === m.correct)).toHaveLength(1);
      for (const x of m.choix) expect(x.chiffre.categorie).toBe('publie');
    }
    const [fp, rn] = missionsSonatel();
    expect(fp.choix.find((x) => x.zone === fp.correct)!.chiffre.valeur).toBe(donnees.bilan_passif['Capitaux propres part du groupe'][0]);
    expect(rn.choix.find((x) => x.zone === rn.correct)!.chiffre.valeur).toBe(
      donnees.compte_de_resultat['Résultat net part du groupe (propriétaires de la maison mère)'][0],
    );
  });
  it('les quatre calculs de l’enquête acceptent la valeur de la source', () => {
    const e = etapesEnquete();
    expect(e.map((x) => x.id)).toEqual(['roe', 'pb', 'per', 'rendement']);
    const attendu = { roe: '29,5', pb: '3,48', per: '11,8', rendement: '4,8' } as const;
    for (const x of e) expect(verifierSaisie(attendu[x.id], x.attendu, x), x.id).toBe('juste');
  });
});
