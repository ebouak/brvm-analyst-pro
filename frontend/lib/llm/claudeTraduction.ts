/**
 * Traduction entre le format de conversation commun à la cascade (Chat
 * Completions : DeepSeek, Gemini, Grok, OpenAI) et l'API Messages de Claude.
 *
 * POURQUOI UNE TRADUCTION PLUTÔT QU'UN POINT D'ACCÈS « COMPATIBLE OPENAI ».
 * Claude passe par le SDK officiel (@anthropic-ai/sdk), comme le diagnostic
 * depuis le 2026-10-07. Traduire ici, aux deux bords, laisse intactes les
 * boucles d'outils de `rediger` et de `callAgentLlm` : elles continuent de
 * manipuler des `choices[0].message` et des `finish_reason`.
 *
 * LA RÉFLEXION DE CLAUDE. Sur Opus 5.5 elle est toujours active, et un tour
 * d'outils doit renvoyer à Claude ses blocs (réflexion comprise) TELS QUELS.
 * Le message traduit les garde donc dans `claude_blocs`, que `versClaude`
 * réutilise à l'identique — même principe que la signature de pensée de Gemini,
 * réinjectée sans retouche (callAgentLlm). Le fil d'un fournisseur ne sert
 * qu'à ce fournisseur : ces blocs ne partent jamais chez un autre.
 *
 * Module pur : aucun appel réseau, testé dans claudeTraduction.test.ts.
 */

export interface MessageCompat {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
  /** Blocs d'origine d'une réponse de Claude, à lui renvoyer sans retouche. */
  claude_blocs?: BlocClaude[];
}

export interface OutilCompat {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

/** Bloc de contenu de l'API Messages (sous-ensemble utilisé ici). */
export type BlocClaude =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; tool_use_id: string; content: string }
  | { type: string; [cle: string]: unknown };

export interface MessageClaude {
  role: 'user' | 'assistant';
  content: string | BlocClaude[];
}

export interface OutilClaude {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface RequeteClaude {
  system: string;
  messages: MessageClaude[];
  tools?: OutilClaude[];
}

function enBlocs(c: string | BlocClaude[]): BlocClaude[] {
  return typeof c === 'string' ? (c ? [{ type: 'text', text: c }] : []) : c;
}

/** Ajoute un tour en fusionnant deux tours consécutifs du même rôle. */
function pousser(fil: MessageClaude[], m: MessageClaude): void {
  const dernier = fil[fil.length - 1];
  if (dernier && dernier.role === m.role) {
    dernier.content = [...enBlocs(dernier.content), ...enBlocs(m.content)];
    return;
  }
  fil.push(m);
}

function lireArguments(brut: string): unknown {
  try {
    return JSON.parse(brut || '{}');
  } catch {
    // Arguments illisibles : objet vide, comme callAgentLlm le fait déjà.
    return {};
  }
}

export function versClaude(messages: readonly MessageCompat[], outils?: readonly OutilCompat[]): RequeteClaude {
  const system: string[] = [];
  const fil: MessageClaude[] = [];
  for (const m of messages) {
    if (m.role === 'system') {
      if (m.content) system.push(m.content);
      continue;
    }
    if (m.role === 'tool') {
      pousser(fil, {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: m.tool_call_id ?? '', content: m.content ?? '' }],
      });
      continue;
    }
    if (m.role === 'assistant') {
      if (m.claude_blocs) {
        pousser(fil, { role: 'assistant', content: m.claude_blocs });
        continue;
      }
      const blocs: BlocClaude[] = enBlocs(m.content ?? '');
      for (const a of m.tool_calls ?? []) {
        blocs.push({ type: 'tool_use', id: a.id, name: a.function.name, input: lireArguments(a.function.arguments) });
      }
      // Un tour d'assistant vide est refusé par l'API : on l'omet.
      if (blocs.length > 0) pousser(fil, { role: 'assistant', content: blocs });
      continue;
    }
    if (m.content) pousser(fil, { role: 'user', content: m.content });
  }
  const requete: RequeteClaude = { system: system.join('\n\n'), messages: fil };
  if (outils && outils.length > 0) {
    requete.tools = outils.map((o) => ({
      name: o.function.name,
      description: o.function.description,
      input_schema: o.function.parameters,
    }));
  }
  return requete;
}

export type ArretCompat = 'stop' | 'length' | 'tool_calls';

export type ReponseTraduite =
  | { ok: true; message: MessageCompat; finish_reason: ArretCompat }
  /** Refus de Claude ou arrêt inexploitable : le fournisseur suivant prend la main. */
  | { ok: false; motif: string };

export function depuisClaude(contenu: readonly BlocClaude[], stopReason: string | null): ReponseTraduite {
  if (stopReason === 'refusal') return { ok: false, motif: 'refus' };
  // pause_turn ne survient qu'avec des outils serveur, que nous n'utilisons pas.
  if (stopReason === 'pause_turn') return { ok: false, motif: 'pause_turn' };

  const texte = contenu
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('')
    .trim();
  const appels = contenu
    .filter((b): b is { type: 'tool_use'; id: string; name: string; input: unknown } => b.type === 'tool_use')
    .map((b) => ({
      id: b.id,
      type: 'function' as const,
      function: { name: b.name, arguments: JSON.stringify(b.input ?? {}) },
    }));

  const finish_reason: ArretCompat =
    stopReason === 'max_tokens' || stopReason === 'model_context_window_exceeded'
      ? 'length'
      : appels.length > 0
        ? 'tool_calls'
        : 'stop';

  const message: MessageCompat = {
    role: 'assistant',
    content: texte || null,
    claude_blocs: [...contenu],
    ...(appels.length > 0 ? { tool_calls: appels } : {}),
  };
  return { ok: true, message, finish_reason };
}
