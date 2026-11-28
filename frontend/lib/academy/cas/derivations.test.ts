import { describe, expect, it } from 'vitest';
import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import {
  blocsBilan,
  carteDividende,
  cascadeFlux,
  cascadeResultat,
  indicateursBilan,
  indicateursResultat,
  sommeDesFluxM,
} from './derivations';
import { formaterChiffre, formaterSigne } from './chiffre';

const R = donnees.ratios_calcules;
const ind = (liste: ReturnType<typeof indicateursResultat>, id: string) => liste.find((i) => i.id === id)!;

describe('dérivations Sonatel 2025 : rien de saisi, tout recoupé', () => {
  it('indicateurs du compte de résultat = ratios déjà consignés dans la source', () => {
    const r = indicateursResultat();
    expect(ind(r, 'ca').variation!.valeur).toBe(R.croissance_chiffre_affaires_pct);
    expect(ind(r, 'marge').chiffre.valeur).toBe(R.marge_exploitation_pct);
    expect(ind(r, 'ca').chiffre).toMatchObject({ valeur: 1923.122, categorie: 'publie', unite: 'Md FCFA' });
    expect(formaterChiffre(ind(r, 'ca').chiffre)).toMatch(/^1\s923,1 Md FCFA$/);
    expect(formaterSigne(ind(r, 'rn').variation!)).toMatch(/^\+5,1 %$/);
  });

  it('indicateurs du bilan : dettes financières calculées = ratio consigné', () => {
    const b = indicateursBilan();
    expect(Math.round(ind(b, 'dettes').chiffre.valeur * 10) / 10).toBe(R.dettes_financieres_md);
    expect(ind(b, 'dettes').chiffre.categorie).toBe('calcule');
    expect(Math.round(ind(b, 'dispo').chiffre.valeur * 10) / 10).toBe(R.tresorerie_md);
  });

  it('cascade des flux : les quatre flux font exactement la variation nette publiée', () => {
    expect(sommeDesFluxM()).toBe(donnees.flux_de_tresorerie['Variation nette de trésorerie'][0]);
  });

  it('cascade des flux : l’arrondi du communiqué (un million) est montré, pas absorbé', () => {
    const c = cascadeFlux();
    expect(c.ecartM).toBe(1);
    expect(c.etapes[0].valeurM).toBe(460360);
    expect(c.etapes.at(-1)!.valeurM).toBe(536105);
  });

  it('cascade du résultat : charges déduites (calculées), écart d’arrondi d’un million', () => {
    const c = cascadeResultat();
    const charges = c.etapes.find((e) => e.id === 'charges')!;
    expect(charges.chiffre.categorie).toBe('calcule');
    expect(charges.valeurM).toBe(669792 - 1923122);
    expect(c.etapes.filter((e) => e.chiffre.categorie === 'publie')).toHaveLength(5);
    expect(c.ecartM).toBe(-1);
  });

  it('bilan : l’actif fait le total publié, l’arrondi du passif est montré', () => {
    const { actif, passif, totalM, ecartPassifM } = blocsBilan();
    expect(totalM).toBe(3270175);
    expect(actif.reduce((s, b) => s + b.valeurM, 0)).toBe(totalM);
    // Arrondi du communiqué : part du groupe + minoritaires = total des capitaux propres − 1.
    const cp = donnees.bilan_passif;
    expect(cp['Total capitaux propres'][0] - cp['Capitaux propres part du groupe'][0] - cp['Capitaux propres des minoritaires'][0]).toBe(1);
    expect(ecartPassifM).toBe(1);
    expect(passif.reduce((s, b) => s + b.valeurM, 0) + ecartPassifM).toBe(totalM);
    expect(Math.round(((passif[0].valeurM + passif[1].valeurM) / totalM) * 1000) / 10).toBe(R.fonds_propres_sur_total_bilan_pct);
  });

  it('dividende : publié par action d’avant le fractionnement, le reste calculé et dit', () => {
    const d = carteDividende();
    expect(d.brut).toMatchObject({ valeur: 1933, categorie: 'publie' });
    expect(d.net).toMatchObject({ valeur: 1740, categorie: 'publie' });
    expect(d.brutApresFractionnement).toMatchObject({ valeur: 193.3, categorie: 'calcule' });
    expect(d.netApresFractionnement).toMatchObject({ valeur: 174, categorie: 'calcule' });
    expect(d.montantTotal.valeur).toBe(193.3);
    expect(d.tauxDistribution.valeur).toBe(R.taux_de_distribution_pct);
    expect(Math.round(d.reliquat.valeur * 10) / 10).toBe(53.3);
  });
});
