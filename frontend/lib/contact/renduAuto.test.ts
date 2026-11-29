import { describe, expect, it } from 'vitest';
import { renduReponse } from './rendu';

const ORIGINE = 'Texte choisi par un tiers : https://exemple.invalid/promo CONTENU-INTRUS';
const base = { reponse: 'Bonjour,\n\nVoici la réponse.', messageOrigine: ORIGINE, recuLe: '2026-09-28T09:00:00Z' };

describe('réponse automatique : le message d’origine n’est pas cité', () => {
  const r = renduReponse({ ...base, automatique: true });
  it('ni dans la version texte ni dans la version HTML', () => {
    for (const s of [r.text, r.html]) {
      expect(s).not.toContain('CONTENU-INTRUS');
      expect(s).not.toContain('exemple.invalid');
      expect(s).not.toContain('Votre message du');
    }
  });
  it('une ligne neutre situe l’échange, avec la date', () => {
    for (const s of [r.text, r.html]) expect(s).toContain('Vous nous avez écrit le 28/09/2026 via le formulaire de contact.');
  });
  it('mention automatique, avertissement et signature restent', () => {
    for (const s of [r.text, r.html]) {
      expect(s).toContain("conseil d'investissement");
      expect(s).toContain("L'équipe WESTBOURSE");
      expect(s).toContain('rédigée automatiquement');
    }
  });
});

describe('console : chemin inchangé', () => {
  it('cite toujours le message et n’ajoute aucune mention automatique', () => {
    const r = renduReponse(base);
    expect(r.text).toContain('Votre message du 28/09/2026 :');
    expect(r.text).toContain('CONTENU-INTRUS');
    expect(r.html).toContain('CONTENU-INTRUS');
    expect(r.text).not.toContain('rédigée automatiquement');
    expect(r.text).not.toContain('Vous nous avez écrit le');
    expect(renduReponse({ ...base, automatique: false }).text).toBe(r.text);
  });
});
