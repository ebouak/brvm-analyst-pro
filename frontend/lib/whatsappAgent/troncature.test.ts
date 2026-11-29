import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/redacteur', () => ({
  redacteursDisponibles: async () => [
    { fournisseur: 'premier', cle: 'k1', url: 'https://llm.test/1', modele: 'm1' },
    { fournisseur: 'second', cle: 'k2', url: 'https://llm.test/2', modele: 'm2' },
  ],
  parametresFournisseur: () => ({}),
  accepteOutils: () => true,
  CASCADE_REDACTION: [],
}));

import { reponseTronquee } from './troncature';
import { callAgentLlm, type TraceAgentLlm } from './callAgentLlm';

const reponse = (content: string | null, finish_reason: string, tool_calls?: unknown) =>
  new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content, ...(tool_calls ? { tool_calls } : {}) }, finish_reason }] }), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe('reponseTronquee', () => {
  it('seul finish_reason « length » est une troncature', () => {
    expect(reponseTronquee('length')).toBe(true);
    for (const f of ['stop', 'tool_calls', 'content_filter', '', null, undefined]) expect(reponseTronquee(f)).toBe(false);
  });
});

describe('callAgentLlm : réponse tronquée', () => {
  it('un fournisseur dont la réponse est coupée est abandonné, le suivant répond', async () => {
    const appels: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        appels.push(url);
        return url.endsWith('/1') ? reponse('Sonatel cote 39 200 FCFA et la séan', 'length') : reponse('Sonatel cote 39 200 FCFA.', 'stop');
      }),
    );
    const trace: TraceAgentLlm = { fournisseur: null, outils: [] };
    const texte = await callAgentLlm([{ role: 'user', content: 'cours ?' }], undefined, { trace });
    expect(texte).toBe('Sonatel cote 39 200 FCFA.');
    expect(appels).toEqual(['https://llm.test/1', 'https://llm.test/2']);
    expect(trace.fournisseur).toBe('second');
  });

  it('tous les fournisseurs coupés : null, jamais de texte tronqué', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reponse('texte coupé au mil', 'length')));
    expect(await callAgentLlm([{ role: 'user', content: 'q' }])).toBeNull();
  });

  it('arguments d’outil coupés (length avec tool_calls) : fournisseur abandonné, outil non exécuté', async () => {
    const executer = vi.fn(async () => ({ ok: true }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/1')
          ? reponse(null, 'length', [{ id: 'a', type: 'function', function: { name: 'cours_valeur', arguments: '{"code":"SN' } }])
          : reponse('Réponse complète.', 'stop'),
      ),
    );
    const texte = await callAgentLlm([{ role: 'user', content: 'q' }], { definitions: [], executer });
    expect(texte).toBe('Réponse complète.');
    expect(executer).not.toHaveBeenCalled();
  });

  it('la trace liste les outils appelés par le fournisseur retenu', async () => {
    let tour = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        tour++ === 0
          ? reponse(null, 'tool_calls', [{ id: 'a', type: 'function', function: { name: 'cours_valeur', arguments: '{"code":"SNTS"}' } }])
          : reponse('Sonatel cote 39 200 FCFA.', 'stop'),
      ),
    );
    const trace: TraceAgentLlm = { fournisseur: null, outils: [] };
    const texte = await callAgentLlm([{ role: 'user', content: 'q' }], { definitions: [], executer: async () => ({ cours: 39200 }) }, { trace });
    expect(texte).toBe('Sonatel cote 39 200 FCFA.');
    expect(trace).toEqual({ fournisseur: 'premier', outils: ['cours_valeur'] });
  });
});
