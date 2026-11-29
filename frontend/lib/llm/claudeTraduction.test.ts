import { describe, expect, it } from 'vitest';
import { depuisClaude, versClaude, type MessageCompat } from './claudeTraduction';

describe('versClaude', () => {
  it('sort les consignes système dans `system` et garde la conversation', () => {
    const r = versClaude([
      { role: 'system', content: 'Règle A' },
      { role: 'system', content: 'Règle B' },
      { role: 'user', content: 'Bonjour' },
      { role: 'assistant', content: 'Bonjour !' },
      { role: 'user', content: 'Cours de SNTS ?' },
    ]);
    expect(r.system).toBe('Règle A\n\nRègle B');
    expect(r.messages).toEqual([
      { role: 'user', content: 'Bonjour' },
      { role: 'assistant', content: [{ type: 'text', text: 'Bonjour !' }] },
      { role: 'user', content: 'Cours de SNTS ?' },
    ]);
    expect(r.tools).toBeUndefined();
  });

  it('traduit appels et résultats d’outils, et fusionne les résultats consécutifs', () => {
    const fil: MessageCompat[] = [
      { role: 'user', content: 'Portefeuille et SNTS' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'a1', type: 'function', function: { name: 'mon_portefeuille', arguments: '{}' } },
          { id: 'a2', type: 'function', function: { name: 'cours_valeur', arguments: '{"code":"SNTS"}' } },
        ],
      },
      { role: 'tool', tool_call_id: 'a1', content: '{"lignes":[]}' },
      { role: 'tool', tool_call_id: 'a2', content: '{"cours":25000}' },
    ];
    const r = versClaude(fil);
    expect(r.messages[1]).toEqual({
      role: 'assistant',
      content: [
        { type: 'tool_use', id: 'a1', name: 'mon_portefeuille', input: {} },
        { type: 'tool_use', id: 'a2', name: 'cours_valeur', input: { code: 'SNTS' } },
      ],
    });
    expect(r.messages[2]).toEqual({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 'a1', content: '{"lignes":[]}' },
        { type: 'tool_result', tool_use_id: 'a2', content: '{"cours":25000}' },
      ],
    });
    expect(r.messages).toHaveLength(3);
  });

  it('renvoie à Claude ses propres blocs sans retouche (réflexion comprise)', () => {
    const blocs = [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'tool_use', id: 't1', name: 'cours_valeur', input: { code: 'SNTS' } },
    ];
    const r = versClaude([
      { role: 'user', content: 'SNTS ?' },
      { role: 'assistant', content: null, claude_blocs: blocs, tool_calls: [] },
      { role: 'tool', tool_call_id: 't1', content: '{}' },
    ]);
    expect(r.messages[1]).toEqual({ role: 'assistant', content: blocs });
  });

  it('traduit les définitions d’outils', () => {
    const r = versClaude([{ role: 'user', content: 'x' }], [
      {
        type: 'function',
        function: { name: 'cours_valeur', description: 'Cours', parameters: { type: 'object', properties: {}, required: [] } },
      },
    ]);
    expect(r.tools).toEqual([
      { name: 'cours_valeur', description: 'Cours', input_schema: { type: 'object', properties: {}, required: [] } },
    ]);
  });

  it('omet un tour d’assistant vide et tolère des arguments illisibles', () => {
    const r = versClaude([
      { role: 'user', content: 'a' },
      { role: 'assistant', content: '' },
      { role: 'user', content: 'b' },
      { role: 'assistant', content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'f', arguments: '{oups' } }] },
    ]);
    expect(r.messages[0]).toEqual({ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] });
    expect(r.messages[1]).toEqual({ role: 'assistant', content: [{ type: 'tool_use', id: 'x', name: 'f', input: {} }] });
  });
});

describe('depuisClaude', () => {
  it('rend le texte et un arrêt normal, en ignorant la réflexion', () => {
    const r = depuisClaude(
      [
        { type: 'thinking', thinking: '', signature: 's' },
        { type: 'text', text: 'Bonjour. ' },
        { type: 'text', text: 'Voici.' },
      ],
      'end_turn',
    );
    expect(r).toMatchObject({ ok: true, finish_reason: 'stop', message: { role: 'assistant', content: 'Bonjour. Voici.' } });
  });

  it('traduit un appel d’outil et garde les blocs d’origine', () => {
    const blocs = [{ type: 'tool_use', id: 't1', name: 'cours_valeur', input: { code: 'SNTS' } }];
    const r = depuisClaude(blocs, 'tool_use');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.finish_reason).toBe('tool_calls');
    expect(r.message.tool_calls).toEqual([
      { id: 't1', type: 'function', function: { name: 'cours_valeur', arguments: '{"code":"SNTS"}' } },
    ]);
    expect(r.message.claude_blocs).toEqual(blocs);
    expect(r.message.content).toBeNull();
  });

  it('signale une réponse coupée comme « length »', () => {
    expect(depuisClaude([{ type: 'text', text: 'Début' }], 'max_tokens')).toMatchObject({ ok: true, finish_reason: 'length' });
  });

  it('fait échouer un refus, pour passer au fournisseur suivant', () => {
    expect(depuisClaude([], 'refusal')).toEqual({ ok: false, motif: 'refus' });
  });
});
