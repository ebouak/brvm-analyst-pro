import { describe, expect, it } from 'vitest';
import { formaterAlerteRepli, formaterRapportIA, LIMITE_MESSAGE } from './rapport';

describe('formaterRapportIA', () => {
  const base = { palier: 'inconnu' as const, question: 'cours de sonatel ?', reponse: 'Sonatel cote 39 200 FCFA.', fournisseur: 'deepseek', outils: ['cours_valeur', 'cours_valeur', 'palmares_seance'] };

  it('canal, palier, fournisseur, outils (dédoublonnés), question et réponse', () => {
    const t = formaterRapportIA(base);
    expect(t).toContain('canal WhatsApp');
    expect(t).toContain('Utilisateur : inconnu');
    expect(t).toContain('Fournisseur IA : deepseek');
    expect(t).toContain('Outils appelés : cours_valeur, palmares_seance');
    expect(t).toContain('Question : cours de sonatel ?');
    expect(t).toContain('Réponse : Sonatel cote 39 200 FCFA.');
  });

  it('paliers lisibles et valeurs par défaut', () => {
    expect(formaterRapportIA({ ...base, palier: 'premium', fournisseur: null, outils: [] })).toMatch(/Utilisateur : Premium[\s\S]*Fournisseur IA : inconnu[\s\S]*Outils appelés : aucun/);
    expect(formaterRapportIA({ ...base, palier: 'lie' })).toContain('Utilisateur : lié');
  });

  it('masque e-mail, téléphone, identifiant WhatsApp et longues suites de chiffres', () => {
    const t = formaterRapportIA({
      ...base,
      question: 'mon mail a.b@c.com, rappelez le 0102030405 ou +225 07 12 34 56 78, id 2250712345678@c.us et 33743657271@lid',
      reponse: 'Je note le 22507123456789 de 987654321.',
    });
    for (const fuite of ['a.b@c.com', '0102030405', '07 12 34 56 78', '2250712345678', '33743657271', '22507123456789', '987654321', '@c.us', '@lid']) {
      expect(t).not.toContain(fuite);
    }
    expect(t).toContain('[adresse masquée]');
    expect(t).toContain('[identifiant masqué]');
  });

  it('un montant en FCFA n’est pas pris pour un téléphone', () => {
    expect(formaterRapportIA({ ...base, reponse: 'Volume : 12 500 000 titres.' })).toContain('12 500 000');
  });

  it('tronque chaque texte et reste sous 3 500 caractères', () => {
    const long = 'mot '.repeat(2000);
    const t = formaterRapportIA({ ...base, question: long, reponse: long, outils: Array.from({ length: 80 }, (_, i) => `outil_${i}`) });
    expect(t.length).toBeLessThanOrEqual(LIMITE_MESSAGE);
    expect(t).toContain('…');
    expect(t).toContain('Réponse : ');
  });
});

describe('formaterAlerteRepli', () => {
  it('dit le motif et renvoie à la console, sans donnée personnelle', () => {
    const t = formaterAlerteRepli('llm_echec', 'lie');
    expect(t).toContain('aucun fournisseur IA');
    expect(t).toContain('(lié)');
    expect(t).toContain('/admin/contact');
    expect(formaterAlerteRepli('erreur_interne')).not.toContain('(');
  });
  it('un motif distinct par cause', () => {
    const motifs = (['plafond_global', 'budget_indisponible', 'llm_echec', 'envoi_echec', 'erreur_interne'] as const).map((m) => formaterAlerteRepli(m));
    expect(new Set(motifs).size).toBe(5);
  });
});
