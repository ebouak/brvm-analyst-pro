import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import {
  depuisClaude,
  versClaude,
  type BlocClaude,
  type MessageCompat,
  type OutilCompat,
} from '@/lib/llm/claudeTraduction';
import type { Redacteur } from '@/lib/server/redacteur';

/**
 * UN appel à UN fournisseur de la cascade, quel que soit son protocole.
 *
 * DeepSeek, Gemini, Grok et OpenAI parlent Chat Completions ; Claude parle
 * l'API Messages, par le SDK officiel. Les deux boucles de la cascade
 * (`rediger`, `callAgentLlm`) appellent cette fonction et reçoivent toujours la
 * même forme : `choices[0].message` + `finish_reason`, ou un échec motivé qui
 * fait passer au fournisseur suivant.
 */

export interface RequeteChat {
  messages: readonly MessageCompat[];
  maxTokens?: number;
  /** Ignorée par Claude (refusée depuis Opus 4.7) et par les modèles OpenAI à raisonnement. */
  temperature?: number;
  json?: boolean;
  outils?: readonly OutilCompat[];
  /** Profondeur de réflexion de Claude (défaut : low, pour des réponses courtes). */
  effortClaude?: 'low' | 'medium' | 'high';
  timeoutMs: number;
}

export type ReponseChat =
  | { ok: true; message: MessageCompat; finish_reason: string | null }
  | { ok: false; motif: string };

/**
 * Plafond de jetons pour Claude : la réflexion d'Opus 5.5 est toujours active
 * et partage `max_tokens` avec le texte. Un plafond calé sur le seul texte
 * couperait la réponse ; seuls les jetons produits sont facturés. Reste sous
 * 16 000, au-delà le SDK exige le mode diffusé.
 */
export function plafondClaude(maxTokens: number): number {
  return Math.min(16_000, maxTokens + 6_000);
}

/** Corps Chat Completions, avec les écarts propres à chaque fournisseur. */
export function corpsChatCompletions(r: Pick<Redacteur, 'fournisseur' | 'modele'>, q: Omit<RequeteChat, 'timeoutMs'>, stream = false) {
  const max = q.maxTokens ?? 1500;
  const base: Record<string, unknown> = {
    model: r.modele,
    // `claude_blocs` n'appartient qu'au fil de Claude : jamais envoyé ailleurs.
    messages: q.messages.map(({ claude_blocs: _ignore, ...m }) => m),
    ...(q.json ? { response_format: { type: 'json_object' } } : {}),
    ...(q.outils && q.outils.length > 0 ? { tools: q.outils, tool_choice: 'auto' } : {}),
    ...(stream ? { stream: true } : {}),
  };
  if (r.fournisseur === 'openai') {
    // Modèles à raisonnement : `max_tokens` remplacé par `max_completion_tokens`,
    // température imposée par le modèle, réflexion bridée comme chez Gemini.
    return { ...base, max_completion_tokens: max + 4_000, reasoning_effort: 'low' };
  }
  return {
    ...base,
    max_tokens: max,
    temperature: q.temperature ?? 0.3,
    // Sans ce réglage, Gemini 3.8 Flash consomme `max_tokens` en réflexion et
    // rend une réponse tronquée (mesuré : 12 jetons utiles sur 300).
    ...(r.fournisseur === 'gemini' ? { reasoning_effort: 'low' } : {}),
  };
}

async function appelClaude(r: Redacteur, q: RequeteChat): Promise<ReponseChat> {
  const requete = versClaude(q.messages, q.outils);
  // Pas de `response_format` chez Claude : la consigne suffit pour un objet
  // JSON, et le garde-fou de l'appelant (JSON.parse) rattrape un écart.
  const system = q.json
    ? `${requete.system}\n\nRéponds uniquement par un objet JSON valide, sans texte autour.`.trim()
    : requete.system;
  const client = new Anthropic({ apiKey: r.cle, timeout: q.timeoutMs, maxRetries: 0 });
  try {
    const rep = await client.messages.create({
      model: r.modele,
      max_tokens: plafondClaude(q.maxTokens ?? 1500),
      ...(system ? { system } : {}),
      messages: requete.messages as Anthropic.MessageParam[],
      ...(requete.tools ? { tools: requete.tools as Anthropic.Tool[] } : {}),
      output_config: { effort: q.effortClaude ?? 'low' },
    });
    const t = depuisClaude(rep.content as unknown as BlocClaude[], rep.stop_reason);
    return t.ok ? { ok: true, message: t.message, finish_reason: t.finish_reason } : { ok: false, motif: t.motif };
  } catch (e) {
    if (e instanceof Anthropic.APIError) return { ok: false, motif: `HTTP ${e.status ?? '?'}` };
    const nom = (e as Error).name;
    return { ok: false, motif: nom === 'APIConnectionTimeoutError' ? 'délai dépassé' : `erreur (${nom})` };
  }
}

export async function appelerFournisseur(r: Redacteur, q: RequeteChat): Promise<ReponseChat> {
  if (r.fournisseur === 'anthropic') return appelClaude(r, q);
  try {
    const resp = await fetch(r.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${r.cle}` },
      body: JSON.stringify(corpsChatCompletions(r, q)),
      signal: AbortSignal.timeout(q.timeoutMs),
    });
    if (!resp.ok) {
      // Le début de la réponse dit QUI refuse (fournisseur, Cloudflare…), sans clé.
      const motif = (await resp.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
      return { ok: false, motif: `HTTP ${resp.status} ${motif}`.trim() };
    }
    const j = (await resp.json()) as {
      choices?: Array<{ message?: MessageCompat; finish_reason?: string | null }>;
    };
    const choix = j.choices?.[0];
    if (!choix?.message) return { ok: false, motif: 'réponse sans message' };
    return { ok: true, message: choix.message, finish_reason: choix.finish_reason ?? null };
  } catch (e) {
    const nom = (e as Error).name;
    return { ok: false, motif: nom === 'TimeoutError' || nom === 'AbortError' ? 'délai dépassé' : `erreur (${nom})` };
  }
}
