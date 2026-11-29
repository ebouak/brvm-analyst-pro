/**
 * Sonde réellement les fournisseurs LLM (DeepSeek, Gemini, xAI, Mistral qui ne
 * sert plus qu'à l'OCR de repli, et — dès qu'une clé existe — Claude et OpenAI) et
 * alerte par Telegram dès qu'au moins l'un est en panne.
 *
 * POURQUOI UNE SONDE RÉELLE ET NON UNE SIMPLE VÉRIFICATION DE CONFIG : le
 * 2026-09-26, les clés étaient présentes ET valides — c'étaient les noms de
 * MODÈLE des deux fournisseurs de repli qui n'existaient plus. Seul un appel
 * HTTP réel le révèle (voir `evaluerSante.ts` pour les règles de classement).
 */
import Anthropic from '@anthropic-ai/sdk';
import { resolveApiKeyForScraper } from '../hebdo/apiKey.js';
import { alerterExploitant } from '../alerts/alerteExploitant.js';
import { logger } from '../logger.js';
import {
  evaluerSante,
  construireMessageAlerte,
  type Fournisseur,
  type SondageFournisseur,
  type Verdict,
} from './evaluerSante.js';

/**
 * Triplets fournisseur / URL / modèle.
 *
 * DOUBLE DÉLIBÉRÉMENT de `frontend/lib/server/llmModels.ts` — deux paquets TS
 * distincts (scraper/ et frontend/), pas de module partagé entre eux, comme
 * `scraper/src/hebdo/pure/` duplique déjà des modules du frontend. TOUTE
 * CORRECTION de nom de modèle ou d'URL est à reporter DES DEUX CÔTÉS.
 *
 * Valeurs vérifiées par appel HTTP réel le 2026-09-26 — ne pas les changer
 * sans revérifier par un appel réel (`GET /v1/models` chez Mistral et xAI les
 * liste ; ne jamais se fier à la documentation, qui a menti la dernière fois).
 */
export const FOURNISSEURS_LLM: { fournisseur: Fournisseur; url: string; modele: string; facultatif?: boolean }[] = [
  { fournisseur: 'deepseek', url: 'https://api.deepseek.com/chat/completions', modele: 'deepseek-chat' },
  { fournisseur: 'mistral', url: 'https://api.mistral.ai/v1/chat/completions', modele: 'mistral-small-latest' },
  { fournisseur: 'xai', url: 'https://api.x.ai/v1/chat/completions', modele: 'grok-4.6' },
  // Second de la cascade de rédaction depuis le 2026-10-05 (src/llm/redacteur.ts).
  {
    fournisseur: 'gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    modele: 'gemini-3.8-flash',
  },
  // Ajoutés le 2026-11-29 (frontend/lib/server/llmModels.ts) : Claude en repli
  // juste après DeepSeek et en tête des e-mails, OpenAI en dernier. FACULTATIFS
  // tant qu'aucune clé n'est posée — ensuite sondés comme les autres, avec les
  // MÊMES paramètres que la cascade du site (un réglage refusé doit se voir ici).
  { fournisseur: 'anthropic', url: 'sdk', modele: 'claude-opus-5-5', facultatif: true },
  { fournisseur: 'openai', url: 'https://api.openai.com/v1/chat/completions', modele: 'gpt-6.2-sol', facultatif: true },
];

/** Corps de sonde : celui de la cascade du site, au plus court. */
function corpsSonde(cible: (typeof FOURNISSEURS_LLM)[number]): Record<string, unknown> {
  const messages = [{ role: 'user', content: 'ping' }];
  // OpenAI (modèles à raisonnement) : max_completion_tokens, pas de température.
  if (cible.fournisseur === 'openai') {
    return { model: cible.modele, messages, max_completion_tokens: 64, reasoning_effort: 'low' };
  }
  return { model: cible.modele, messages, max_tokens: 1 };
}

/** Claude par le SDK officiel, comme frontend/lib/server/appelFournisseur.ts. */
async function sonderClaude(cible: (typeof FOURNISSEURS_LLM)[number], cle: string): Promise<SondageFournisseur> {
  const base = { fournisseur: cible.fournisseur, modele: cible.modele, cleAbsente: false, facultatif: cible.facultatif };
  try {
    const client = new Anthropic({ apiKey: cle, timeout: 20_000, maxRetries: 0 });
    await client.messages.create({
      model: cible.modele,
      max_tokens: 64,
      messages: [{ role: 'user', content: 'ping' }],
      output_config: { effort: 'low' },
    });
    return { ...base, statutHttp: 200 };
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      return { ...base, statutHttp: err.status ?? null, detail: err.message.slice(0, 200) };
    }
    return { ...base, statutHttp: null, detail: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200) };
  }
}

const TIMEOUT_MS = 10_000;

/** Sonde un fournisseur. Ne lève jamais : toute panne devient un `SondageFournisseur`. */
async function sonder(cible: (typeof FOURNISSEURS_LLM)[number]): Promise<SondageFournisseur> {
  const cle = await resolveApiKeyForScraper(cible.fournisseur);
  if (!cle) {
    return { fournisseur: cible.fournisseur, modele: cible.modele, statutHttp: null, cleAbsente: true, facultatif: cible.facultatif };
  }
  if (cible.fournisseur === 'anthropic') return sonderClaude(cible, cle);
  try {
    const resp = await fetch(cible.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpsSonde(cible)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    let detail: string | undefined;
    if (!resp.ok) {
      const texte = await resp.text().catch(() => '');
      detail = texte ? texte.slice(0, 200) : undefined;
    }
    return { fournisseur: cible.fournisseur, modele: cible.modele, statutHttp: resp.status, detail, cleAbsente: false, facultatif: cible.facultatif };
  } catch (err) {
    // Timeout (AbortSignal.timeout) ou erreur réseau : statutHttp reste null,
    // classé comme panne par evaluerSante — jamais une clé dans le détail.
    return {
      fournisseur: cible.fournisseur,
      modele: cible.modele,
      statutHttp: null,
      detail: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200),
      cleAbsente: false,
      facultatif: cible.facultatif,
    };
  }
}

export interface RunSanteLlmResult {
  sondages: SondageFournisseur[];
  verdict: Verdict;
  /** true si une alerte de panne a été envoyée (et confirmée) sur Telegram. */
  alerteEnvoyee: boolean;
}

export async function runSanteLlm(): Promise<RunSanteLlmResult> {
  const sondages = await Promise.all(FOURNISSEURS_LLM.map(sonder));
  const verdict = evaluerSante(sondages);

  logger.info(
    {
      niveau: verdict.niveau,
      utilisables: verdict.utilisables,
      etats: verdict.etats.map((e) => ({ fournisseur: e.fournisseur, etat: e.etat })),
    },
    'Santé LLM sondée',
  );

  let alerteEnvoyee = false;
  // Aucun envoi pour un niveau 'sain' : un 429 isolé ne doit rien déclencher,
  // sinon l'alerte deviendrait quotidienne et donc ignorée (voir evaluerSante.ts).
  if (verdict.enPanne.length > 0) {
    const message = construireMessageAlerte(verdict);
    const sujet =
      verdict.niveau === 'total'
        ? 'WESTBOURSE · PANNE TOTALE — plus aucun fournisseur LLM utilisable'
        : 'WESTBOURSE · un fournisseur LLM est en panne';
    // `operateur: true` explicite : ce message vise la conversation de
    // l'exploitant, pas un utilisateur — voir le commentaire de sendTelegram
    // dans src/alerts/channels.ts (aucun repli implicite n'existe).
    // Panne TOTALE = alerte critique : appel vocal en plus du Telegram
    // (src/alerts/alerteExploitant.ts, une fois par fenêtre de 6 h).
    const res = await alerterExploitant({
      sujet,
      corps: message,
      ...(verdict.niveau === 'total' ? { critique: 'llm_panne_totale' as const } : {}),
    });
    alerteEnvoyee = res?.status === 'sent';
    if (!alerteEnvoyee) {
      logger.error({ res }, 'Alerte santé LLM non envoyée (Telegram non configuré ou en échec)');
    }
  }

  return { sondages, verdict, alerteEnvoyee };
}
