import { describe, it, expect, vi } from 'vitest';
import { aUnLecteurPdf, lirePdfJson, type Lecteur } from '../src/interim/lecturePdf.js';

const ok = (modele: string): Lecteur => async () => ({ brut: { periodes: [] }, modele });
const vide: Lecteur = async () => null;
const panne = (msg: string): Lecteur => async () => { throw new Error(msg); };
const deux = { anthropic: 'cle-a', gemini: 'cle-g' };

describe('lirePdfJson', () => {
  it('lit avec Claude en premier et préfixe le fournisseur', async () => {
    const gemini = vi.fn(ok('gemini-3.8-flash'));
    const r = await lirePdfJson('u', 's', 'c', deux, { claude: ok('claude-opus-5-5'), gemini });
    expect(r?.modele).toBe('claude:claude-opus-5-5');
    expect(gemini).not.toHaveBeenCalled();
  });

  it('retombe sur Gemini si Claude est en panne', async () => {
    const r = await lirePdfJson('u', 's', 'c', deux, { claude: panne('HTTP 529'), gemini: ok('gemini-3.8-flash') });
    expect(r?.modele).toBe('gemini:gemini-3.8-flash');
  });

  it('retombe sur Gemini si Claude ne peut pas lire (PDF trop lourd)', async () => {
    const r = await lirePdfJson('u', 's', 'c', deux, { claude: vide, gemini: ok('gemini-3.8-flash') });
    expect(r?.modele).toBe('gemini:gemini-3.8-flash');
  });

  it('lève la dernière erreur quand aucun lecteur ne répond — jamais un succès vide', async () => {
    // Cas réel jusqu'au 2026-12-05 : Gemini répondait 402 à chaque appel.
    await expect(lirePdfJson('u', 's', 'c', deux, { claude: panne('HTTP 500'), gemini: panne('Gemini HTTP 402') }))
      .rejects.toThrow('gemini : Gemini HTTP 402');
  });

  it('rend null quand un lecteur a répondu sans pouvoir lire', async () => {
    expect(await lirePdfJson('u', 's', 'c', deux, { claude: vide, gemini: panne('HTTP 402') })).toBeNull();
  });

  it('saute un lecteur sans clé', async () => {
    const claude = vi.fn(ok('claude-opus-5-5'));
    const r = await lirePdfJson('u', 's', 'c', { anthropic: null, gemini: 'cle-g' }, { claude, gemini: ok('gemini-3.8-flash') });
    expect(claude).not.toHaveBeenCalled();
    expect(r?.modele).toBe('gemini:gemini-3.8-flash');
  });

  it('lève sans aucune clé', async () => {
    await expect(lirePdfJson('u', 's', 'c', { anthropic: null, gemini: null }, { claude: vide, gemini: vide }))
      .rejects.toThrow(/aucune clé de lecture PDF/);
    expect(aUnLecteurPdf({ anthropic: null, gemini: null })).toBe(false);
  });
});
