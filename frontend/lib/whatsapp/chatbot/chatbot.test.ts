import { describe, it, expect, vi } from 'vitest';
import { repondreChatbot, type DepsChatbot, type Identite, type MessageLlm } from './repondre';
import { BLOC_OFFRE_PREMIER_CONTACT, codeCite, estDemandeEffacer, FENETRE_AVERTISSEMENT_MS, parleDeMarche, PIED_AVERTISSEMENT, PIED_PREMIER, piedPour, texteQuota, TEXTE_PLAFOND_INCONNU, versWhatsapp } from './textes';

const INCONNU: Identite = { palier: 'inconnu', userId: null, perso: false };
const SOURCE = JSON.stringify({ code: 'SNTS', cours: 39200, variation_pct: -1.53 });

function deps(o: Partial<DepsChatbot> = {}): DepsChatbot & { envois: string[]; lignes: MessageLlm[][]; evenements: string[] } {
  const envois: string[] = [];
  const lignes: MessageLlm[][] = [];
  const evenements: string[] = [];
  return {
    envois,
    lignes,
    evenements,
    identifier: async () => INCONNU,
    quota: async () => true,
    budget: async () => 'ok',
    historique: async () => [],
    systeme: async () => 'SYSTEME',
    llm: async () => ({ texte: 'Sonatel cote 39 200 FCFA.', sources: [SOURCE] }),
    enregistrer: async (_id, l) => {
      lignes.push(l);
    },
    envoyer: async (t) => {
      envois.push(t);
      return true;
    },
    journal: (e) => evenements.push(e),
    ...o,
  };
}

describe('textes', () => {
  it('EFFACER et variantes', () => {
    for (const t of ['EFFACER', 'efface', 'Oublie', '/supprimer', 'effacer mes messages', 'Effacer l’historique.']) expect(estDemandeEffacer(t)).toBe(true);
    for (const t of ['effacer SNTS de ma liste', 'cours SNTS', 'oublie pas le dividende']) expect(estDemandeEffacer(t)).toBe(false);
  });
  it('quotas : aucun chiffre de quota, lien selon le palier', () => {
    for (const p of ['inconnu', 'lie', 'premium'] as const) expect(texteQuota(p).replace(/https?:\/\/\S+/g, '')).not.toMatch(/\d/);
    expect(texteQuota('inconnu')).toContain('/signup?next=');
    expect(texteQuota('lie')).toContain('/pricing');
  });
  it('mise en forme WhatsApp et code cité', () => {
    expect(versWhatsapp('**gras** et ## titre')).toBe('*gras* et ## titre');
    expect(codeCite(['{"x":1}', SOURCE])).toBe('SNTS');
    expect(codeCite([])).toBeNull();
  });
});

describe('repondreChatbot', () => {
  it('réponse vérifiée : envoyée avec le pied au premier échange, mémorisée', async () => {
    const d = deps();
    expect(await repondreChatbot('cours de sonatel ?', d)).toBe('repondu');
    // Contact sans compte : l'offre formation + inscription suit, une fois.
    expect(d.envois).toEqual([`Sonatel cote 39 200 FCFA.${PIED_PREMIER}${BLOC_OFFRE_PREMIER_CONTACT}`]);
    expect(d.lignes[0]).toEqual([
      { role: 'user', content: 'cours de sonatel ?' },
      { role: 'assistant', content: `Sonatel cote 39 200 FCFA.${BLOC_OFFRE_PREMIER_CONTACT}` },
    ]);
  });
  it('conversation en cours : plus de pied complet, mais l’avertissement court sous un cours', async () => {
    const d = deps({ historique: async () => [{ role: 'user', content: 'bonjour' }] });
    await repondreChatbot('et le cours ?', d);
    expect(d.envois[0]).toBe(`Sonatel cote 39 200 FCFA.${PIED_AVERTISSEMENT}${BLOC_OFFRE_PREMIER_CONTACT}`);
    expect(d.envois[0]).not.toContain('EFFACER');
  });
  it('quota atteint : texte fixe, aucun appel IA', async () => {
    const llm = vi.fn();
    const d = deps({ quota: async () => false, llm });
    expect(await repondreChatbot('question', d)).toBe('limite');
    expect(d.envois).toEqual([texteQuota('inconnu')]);
    expect(llm).not.toHaveBeenCalled();
  });
  it('note vocale : quota déjà pris, pas redemandé', async () => {
    const quota = vi.fn(async () => false);
    const d = deps({ quota });
    expect(await repondreChatbot('question', d, { quotaDejaPris: true })).toBe('repondu');
    expect(quota).not.toHaveBeenCalled();
  });
  it('sous-plafond des inconnus : texte fixe ; plafond global ou erreur : console', async () => {
    const a = deps({ budget: async () => 'plafond_inconnu' });
    expect(await repondreChatbot('q', a)).toBe('limite');
    expect(a.envois).toEqual([TEXTE_PLAFOND_INCONNU]);
    expect(await repondreChatbot('q', deps({ budget: async () => 'refuse' }))).toBe('console');
    expect(
      await repondreChatbot(
        'q',
        deps({
          budget: async () => {
            throw new Error('x');
          },
        }),
      ),
    ).toBe('console');
  });
  it('échec de tous les fournisseurs : console, rien envoyé', async () => {
    const d = deps({ llm: async () => ({ texte: null, sources: [] }) });
    expect(await repondreChatbot('q', d)).toBe('console');
    expect(d.envois).toEqual([]);
  });
  it('chiffre étranger : une réécriture, acceptée si propre', async () => {
    const llm = vi
      .fn()
      .mockResolvedValueOnce({ texte: 'Le PER vaut 9,5 et le cours 39 200 FCFA.', sources: [SOURCE] })
      .mockResolvedValueOnce({ texte: 'Le cours est de 39 200 FCFA.', sources: [] });
    const d = deps({ llm, historique: async () => [{ role: 'assistant', content: 'x' }] });
    expect(await repondreChatbot('q', d)).toBe('repondu');
    expect(d.envois).toEqual([`Le cours est de 39 200 FCFA.${PIED_AVERTISSEMENT}${BLOC_OFFRE_PREMIER_CONTACT}`]);
    expect(d.evenements).toContain('chiffre_etranger');
    expect(llm.mock.calls[1]![0].at(-1).content).toContain('9,5');
  });
  it('chiffre étranger deux fois : réponse sans chiffre avec lien vers la valeur', async () => {
    const llm = vi.fn().mockResolvedValue({ texte: 'Le PER vaut 9,5.', sources: [SOURCE] });
    const d = deps({ llm, historique: async () => [{ role: 'assistant', content: 'x' }] });
    await repondreChatbot('q', d);
    expect(d.envois[0]).toContain('/societes/SNTS');
    expect(d.envois[0]).not.toMatch(/9,5/);
    expect(d.evenements).toContain('chiffre_etranger_repli');
  });
  it('données personnelles masquées avant l’IA et en mémoire', async () => {
    const llm = vi.fn(async () => ({ texte: 'Bien noté.', sources: [] }));
    const d = deps({ llm });
    await repondreChatbot('mon mail a.b@c.com, rappelez le 0102030405', d);
    const envoye = JSON.stringify(llm.mock.calls[0]);
    expect(envoye).not.toContain('a.b@c.com');
    expect(envoye).not.toContain('0102030405');
    expect(JSON.stringify(d.lignes)).not.toContain('a.b@c.com');
  });
  it('envoi impossible : console', async () => {
    expect(await repondreChatbot('q', deps({ envoyer: async () => false }))).toBe('console');
  });
});

const T0 = Date.UTC(2026, 10, 29, 12, 0, 0);
const h = (heures: number): MessageLlm => ({ role: 'assistant', content: 'x', at: T0 - heures * 3600_000 });

describe('avertissement « pas un conseil en investissement »', () => {
  it('réponse sans marché, échange récent : aucun pied', () => {
    expect(piedPour({ texte: 'Avec plaisir.', sources: [], premierEchange: false, echangeRecent: true })).toBe('');
  });
  it('chiffre, outil ou code de valeur : avertissement court', () => {
    expect(piedPour({ texte: 'Le cours est de 39 200 FCFA.', sources: [], premierEchange: false, echangeRecent: true })).toBe(PIED_AVERTISSEMENT);
    expect(piedPour({ texte: 'Voici la fiche.', sources: ['{"code":"SNTS"}'], premierEchange: false, echangeRecent: true })).toBe(PIED_AVERTISSEMENT);
    expect(piedPour({ texte: 'SNTS est une valeur du secteur télécoms.', sources: [], premierEchange: false, echangeRecent: true })).toBe(PIED_AVERTISSEMENT);
  });
  it('sigles et liens ne sont ni une société ni un chiffre', () => {
    expect(parleDeMarche('Tapez AIDE ou voir https://www.westbourse.com/pricing pour la BRVM et le PER.', [])).toBe(false);
  });
  it('au moins une fois par 24 h : sans échange récent, avertissement même sans marché', () => {
    expect(piedPour({ texte: 'Avec plaisir.', sources: [], premierEchange: false, echangeRecent: false })).toBe(PIED_AVERTISSEMENT);
  });
  it('premier échange : pied complet, jamais doublé', () => {
    const p = piedPour({ texte: 'Le cours est de 39 200 FCFA.', sources: [], premierEchange: true, echangeRecent: false });
    expect(p).toBe(PIED_PREMIER);
    expect(p).toContain('pas un conseil en investissement');
  });
  it('bout en bout : réponse neutre, historique de 30 h : avertissement ; de 2 h : rien', async () => {
    const neutre = async () => ({ texte: 'Avec plaisir.', sources: [] });
    const vieux = deps({ llm: neutre, maintenant: () => T0, historique: async () => [h(30)] });
    await repondreChatbot('merci', vieux);
    expect(vieux.envois[0]).toBe(`Avec plaisir.${PIED_AVERTISSEMENT}${BLOC_OFFRE_PREMIER_CONTACT}`);
    const recent = deps({ llm: neutre, maintenant: () => T0, historique: async () => [h(2)] });
    await repondreChatbot('merci', recent);
    expect(recent.envois[0]).toBe(`Avec plaisir.${BLOC_OFFRE_PREMIER_CONTACT}`);
    expect(FENETRE_AVERTISSEMENT_MS).toBe(86_400_000);
  });
  it('l’horodatage de la mémoire n’est jamais transmis au fournisseur d’IA', async () => {
    const llm = vi.fn(async (_m: MessageLlm[]) => ({ texte: 'Avec plaisir.', sources: [] }));
    await repondreChatbot('merci', deps({ llm, maintenant: () => T0, historique: async () => [h(2)] }));
    expect(JSON.stringify(llm.mock.calls[0]![0])).not.toContain('"at"');
  });
});

describe('fiche produit et verrou des chiffres', () => {
  it('un nombre de la fiche (« 4 niveaux ») passe le verrou sans réécriture', async () => {
    const llm = vi.fn(async () => ({ texte: 'La formation compte 4 niveaux.', sources: [] }));
    const d = deps({ llm });
    expect(await repondreChatbot('c’est quoi la formation ?', d)).toBe('repondu');
    expect(llm).toHaveBeenCalledTimes(1);
    expect(d.evenements).not.toContain('chiffre_etranger');
  });
  it('un prix inventé reste refusé', async () => {
    const llm = vi.fn(async () => ({ texte: 'La formation coûte 49 000 FCFA.', sources: [] }));
    const d = deps({ llm });
    await repondreChatbot('combien ?', d);
    expect(d.evenements).toContain('chiffre_etranger_repli');
    expect(d.envois[0]).not.toContain('49 000');
  });
});

describe('compte rendu et alertes à l’exploitant', () => {
  it('rapporte la réponse envoyée : palier, fournisseur, outils, texte masqué', async () => {
    const rapporter = vi.fn();
    const llm = async () => ({ texte: 'Sonatel cote 39 200 FCFA.', sources: [SOURCE], fournisseur: 'deepseek', outils: ['cours_valeur'] });
    const d = deps({ llm, rapporter });
    await repondreChatbot('cours de sonatel ? mon mail a.b@c.com', d);
    expect(rapporter).toHaveBeenCalledTimes(1);
    const r = rapporter.mock.calls[0]![0];
    expect(r).toMatchObject({ palier: 'inconnu', fournisseur: 'deepseek', outils: ['cours_valeur'], reponse: 'Sonatel cote 39 200 FCFA.' });
    expect(r.question).not.toContain('a.b@c.com');
  });
  it('pas de compte rendu quand rien n’est parti', async () => {
    const rapporter = vi.fn();
    await repondreChatbot('q', deps({ rapporter, envoyer: async () => false }));
    await repondreChatbot('q', deps({ rapporter, llm: async () => ({ texte: null, sources: [] }) }));
    expect(rapporter).not.toHaveBeenCalled();
  });
  it('un rapporteur qui lève ne casse pas la réponse', async () => {
    const d = deps({
      rapporter: () => {
        throw new Error('Telegram');
      },
    });
    expect(await repondreChatbot('q', d)).toBe('repondu');
  });
  it.each([
    ['plafond global', { budget: async () => 'refuse' as const }, 'plafond_global'],
    ['budget illisible', { budget: async () => 'erreur' as const }, 'budget_indisponible'],
    ['aucun fournisseur', { llm: async () => ({ texte: null, sources: [] }) }, 'llm_echec'],
    ['envoi refusé', { envoyer: async () => false }, 'envoi_echec'],
  ])('repli console (%s) : alerte, sans texte utilisateur', async (_n, surcharge, motif) => {
    const alerter = vi.fn();
    const d = deps({ ...surcharge, alerter });
    expect(await repondreChatbot('mon secret 0102030405', d)).toBe('console');
    expect(alerter).toHaveBeenCalledTimes(1);
    expect(alerter.mock.calls[0]![0]).toBe(motif);
    expect(alerter.mock.calls[0]![1]).toContain('/admin/contact');
    expect(alerter.mock.calls[0]![1]).not.toContain('0102030405');
  });
  it('quota ou sous-plafond atteint : texte fixe à l’utilisateur, pas d’alerte', async () => {
    const alerter = vi.fn();
    await repondreChatbot('q', deps({ quota: async () => false, alerter }));
    await repondreChatbot('q', deps({ budget: async () => 'plafond_inconnu', alerter }));
    expect(alerter).not.toHaveBeenCalled();
  });
  it('une alerte qui lève ne change pas l’issue', async () => {
    const d = deps({
      llm: async () => ({ texte: null, sources: [] }),
      alerter: () => {
        throw new Error('Telegram');
      },
    });
    expect(await repondreChatbot('q', d)).toBe('console');
  });
});

describe('offre au premier contact (formation + inscription)', () => {
  it('proposée à un contact sans compte qui ne l’a pas encore reçue, jamais deux fois', async () => {
    const { offrePremierContact, MARQUEUR_OFFRE } = await import('./textes');
    expect(offrePremierContact('inconnu', [])).toContain(MARQUEUR_OFFRE);
    expect(offrePremierContact('inconnu', [{ role: 'assistant', content: 'Tapez AIDE' }])).toContain('/signup');
    expect(offrePremierContact('inconnu', [{ role: 'assistant', content: `… ${MARQUEUR_OFFRE}` }])).toBe('');
  });
  it('jamais proposée à un compte lié ou Premium', async () => {
    const { offrePremierContact } = await import('./textes');
    expect(offrePremierContact('lie', [])).toBe('');
    expect(offrePremierContact('premium', [])).toBe('');
  });
  it('ni prix ni chiffre de gain dans l’offre', async () => {
    const { BLOC_OFFRE_PREMIER_CONTACT } = await import('./textes');
    expect(BLOC_OFFRE_PREMIER_CONTACT).not.toMatch(/FCFA|€|%|\d{3,}/);
  });
});
