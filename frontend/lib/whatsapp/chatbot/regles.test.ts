import { describe, expect, it } from 'vitest';
import { QUOTA_INCONNU_DEFAUT, quotaInconnu } from './regles';
import { delaiHumain, DELAI_MAX_MS, DELAI_MIN_MS, envoyerAvecCadence } from './rythme';
import { contexteProduitWhatsapp, faitsProduit } from './produit';
import { chiffresEtrangers } from './chiffres';

describe('quotaInconnu (drapeau whatsapp_chatbot.quota_free)', () => {
  it('lit la valeur du drapeau', () => {
    expect(quotaInconnu(2)).toBe(2);
    expect(quotaInconnu('3')).toBe(3);
  });
  it('repli à 1 : absent, nul, zéro, négatif, décimal, absurde', () => {
    for (const v of [null, undefined, 0, -1, 1.5, NaN, 'abc', 100_000, {}]) expect(quotaInconnu(v)).toBe(QUOTA_INCONNU_DEFAUT);
    expect(QUOTA_INCONNU_DEFAUT).toBe(1);
  });
});

describe('cadence d’envoi', () => {
  it('délai aléatoire borné à 1,5 - 3,5 s', () => {
    expect(delaiHumain(() => 0)).toBe(DELAI_MIN_MS);
    expect(delaiHumain(() => 1)).toBe(DELAI_MAX_MS);
    expect(delaiHumain(() => 0.5)).toBe(2500);
    expect(delaiHumain(() => -3)).toBe(DELAI_MIN_MS);
    expect(delaiHumain(() => 9)).toBe(DELAI_MAX_MS);
    for (let i = 0; i < 200; i++) {
      const d = delaiHumain();
      expect(d).toBeGreaterThanOrEqual(1500);
      expect(d).toBeLessThanOrEqual(3500);
    }
  });
  it('« écrit… », pause, fin de saisie, puis envoi, dans cet ordre', async () => {
    const ordre: string[] = [];
    const ok = await envoyerAvecCadence({
      indiquerSaisie: async (a) => void ordre.push(a ? 'saisie_on' : 'saisie_off'),
      attendre: async (ms) => void ordre.push(`pause_${ms}`),
      alea: () => 0,
      envoyer: async () => {
        ordre.push('envoi');
        return true;
      },
    });
    expect(ok).toBe(true);
    expect(ordre).toEqual(['saisie_on', 'pause_1500', 'saisie_off', 'envoi']);
  });
  it('un échec de l’indicateur de saisie n’empêche jamais l’envoi', async () => {
    let envoye = false;
    const ok = await envoyerAvecCadence({
      indiquerSaisie: async () => {
        throw new Error('WAHA');
      },
      attendre: async () => undefined,
      envoyer: async () => (envoye = true),
    });
    expect(ok).toBe(true);
    expect(envoye).toBe(true);
  });
  it('passerelle sans indicateur (Meta) : pause puis envoi, le résultat de l’envoi est rendu', async () => {
    const ok = await envoyerAvecCadence({ attendre: async () => undefined, envoyer: async () => false });
    expect(ok).toBe(false);
  });
});

describe('fiche produit', () => {
  it('reprend la fiche de l’email, sans la recopier, et interdit tout montant inventé', () => {
    const c = contexteProduitWhatsapp();
    expect(c).toContain(faitsProduit()[0]);
    expect(c).toContain('AUCUN bloc fixe');
    expect(c).toContain('/pricing');
    // Aucun prix écrit dans la fiche : un tarif ne vient que du site.
    expect(faitsProduit()[0]).not.toMatch(/\d[\d\s]*\s?(FCFA|XOF|€)/);
  });
  it('les nombres de la fiche passent le verrou des chiffres, un autre non', () => {
    expect(chiffresEtrangers('La formation compte 4 niveaux et offre 1 mois Premium.', faitsProduit())).toEqual([]);
    expect(chiffresEtrangers('La formation coûte 49 000 FCFA.', faitsProduit())).toEqual(['49 000']);
  });
});
