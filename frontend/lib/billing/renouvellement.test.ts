import { describe, expect, it } from 'vitest';
import { etatRenouvellement, finDePause, offresPour, validerDemande } from './renouvellement';

describe('offresPour', () => {
  it('prix : la formule inférieure d’abord (Platinium)', () => {
    expect(offresPour('prix', 'platinium')[0]).toEqual({ type: 'formule_inferieure', formule: 'premium' });
  });
  it('autre raison : la pause d’abord ; Premium n’a pas de formule inférieure', () => {
    expect(offresPour('temps', 'platinium').map((o) => o.type)).toEqual(['pause', 'pause', 'formule_inferieure']);
    expect(offresPour('prix', 'premium').every((o) => o.type === 'pause')).toBe(true);
    expect(offresPour(null, 'premium')).toHaveLength(2);
  });
});

describe('finDePause', () => {
  it('un ou deux mois plus tard, fin de mois bornée', () => {
    expect(finDePause(new Date('2026-11-28T10:00:00Z'), 1)).toBe('2026-12-28');
    expect(finDePause(new Date('2026-11-28T10:00:00Z'), 2)).toBe('2027-01-28');
    expect(finDePause(new Date('2026-01-31T10:00:00Z'), 1)).toBe('2026-02-28');
  });
});

describe('etatRenouvellement', () => {
  it('inactif, actif, en pause', () => {
    expect(etatRenouvellement(null, '2026-11-28')).toBe('inactif');
    expect(etatRenouvellement({ actif: false, pause_jusqu_au: null }, '2026-11-28')).toBe('inactif');
    expect(etatRenouvellement({ actif: true, pause_jusqu_au: null }, '2026-11-28')).toBe('actif');
    expect(etatRenouvellement({ actif: true, pause_jusqu_au: '2026-12-28' }, '2026-11-28')).toBe('en_pause');
    expect(etatRenouvellement({ actif: true, pause_jusqu_au: '2026-11-01' }, '2026-11-28')).toBe('actif');
  });
});

describe('validerDemande', () => {
  it('accepte les actions connues, raison et commentaire facultatifs', () => {
    expect(validerDemande({ action: 'activer' })).toEqual({ ok: true, demande: { action: 'activer' } });
    expect(validerDemande({ action: 'desactiver', raison: 'prix', commentaire: '  trop cher  ' })).toEqual({
      ok: true,
      demande: { action: 'desactiver', raison: 'prix', commentaire: 'trop cher' },
    });
    expect(validerDemande({ action: 'pause', mois: 2 })).toEqual({
      ok: true,
      demande: { action: 'pause', mois: 2, raison: null, commentaire: null },
    });
  });
  it('refuse le reste', () => {
    expect(validerDemande(null).ok).toBe(false);
    expect(validerDemande({ action: 'supprimer' }).ok).toBe(false);
    expect(validerDemande({ action: 'pause', mois: 6 }).ok).toBe(false);
    expect(validerDemande({ action: 'desactiver', raison: 'inconnue' }).ok).toBe(false);
    expect(validerDemande({ action: 'desactiver', commentaire: 'x'.repeat(501) }).ok).toBe(false);
  });
});
