import { chiffresEtrangers, masquerDonneesPersonnelles } from '@/lib/whatsapp/chatbot/chiffres';
import { validerBrouillon } from './validerBrouillon';
import { detecterConseil } from './gardeConseil';

/**
 * Réponse AUTOMATIQUE aux messages du formulaire de contact — logique PURE
 * (spec docs/superpowers/specs/2026-11-29-contact-reponse-auto-design.md).
 * Aucune entrée-sortie ici : réglage, éligibilité, masquage, portes de
 * vérification et mise en forme du rapport Telegram. L'orchestration, qui
 * touche la base, l'IA et l'envoi, vit dans reponseAuto.ts.
 */

// ── Réglage ─────────────────────────────────────────────────────────────────

export type ModeAuto = 'off' | 'ombre' | 'actif';

/**
 * Ligne `feature_flags` → mode. Tout ce qui n'est pas explicitement
 * « ombre » ou « actif » vaut « off » : ligne absente, colonne vide, valeur
 * inconnue, et `acces = 'disabled'` (le kill switch de /admin/features prime).
 */
export function modeDepuisFlag(row: { acces?: string | null; mode?: string | null } | null | undefined): ModeAuto {
  if (!row) return 'off';
  if (row.acces === 'disabled') return 'off';
  return row.mode === 'ombre' || row.mode === 'actif' ? row.mode : 'off';
}

export const PLAFOND_JOUR_DEFAUT = 20;

/** Plafond quotidien global : variable d'environnement entière positive, sinon 20. */
export function plafondJour(env: string | undefined): number {
  const n = Number(env);
  return Number.isInteger(n) && n > 0 ? n : PLAFOND_JOUR_DEFAUT;
}

// ── Messages automatiques ───────────────────────────────────────────────────

const EXPEDITEUR_AUTOMATIQUE =
  /^(?:no-?reply|do-?not-?reply|donotreply|mailer-?daemon|postmaster|bounces?|bounce\+|notifications?|notify|daemon|auto(?:-|_)?(?:reply|responder|mailer)?|abuse|alerts?|system|robot|bot)(?:[+._-].*)?@/i;

const MARQUEURS_AUTOMATIQUES = [
  /delivery status notification/i,
  /mail delivery (?:subsystem|failed|failure)/i,
  /undeliverable|undelivered mail|returned mail/i,
  /message (?:could not be|n'a pas pu être) (?:delivered|livré)/i,
  /(?:out of|away from the) office|automatic reply|auto-?reply|auto-?response|autoreply/i,
  /r[ée]ponse automatique|message automatique|absence du bureau|je suis (?:actuellement )?absent/i,
  /this is an automated|ceci est un (?:message|courriel|e-?mail) automatique|do not reply to this|ne pas répondre à ce message/i,
  /vacation (?:auto|reply)|congés? annuels?: ?réponse/i,
];

/** Le message ressemble à un message machine (rebond, absence, notification) : jamais de réponse IA. */
export function ressembleAutomatique(entree: { email: string | null; message: string }): boolean {
  if (entree.email && EXPEDITEUR_AUTOMATIQUE.test(entree.email.trim())) return true;
  const debut = entree.message.slice(0, 1200);
  return MARQUEURS_AUTOMATIQUES.some((m) => m.test(debut));
}

// ── Éligibilité ─────────────────────────────────────────────────────────────

export type CodeIneligible =
  | 'desactive'
  | 'canal'
  | 'adresse'
  | 'statut'
  | 'automatique'
  | 'limite_adresse'
  | 'plafond_jour';

export type Eligibilite = { ok: true } | { ok: false; code: CodeIneligible; libelle: string };

export interface EntreeEligibilite {
  mode: ModeAuto;
  canal: string;
  email: string | null;
  statut: string;
  message: string;
  /** Réponses automatiques (ombre ou envoyées) déjà produites pour CETTE adresse sur 24 h, hors ce message. */
  reponsesAdresse24h: number;
  /** Tentatives automatiques commencées aujourd'hui (UTC), hors ce message. */
  tentativesAujourdhui: number;
  plafondJour: number;
}

const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function evaluerEligibilite(e: EntreeEligibilite): Eligibilite {
  if (e.mode === 'off') return { ok: false, code: 'desactive', libelle: 'réponse automatique désactivée' };
  if (e.canal !== 'email') return { ok: false, code: 'canal', libelle: 'canal non email' };
  if (!e.email || !ADRESSE.test(e.email)) return { ok: false, code: 'adresse', libelle: 'adresse du visiteur absente ou invalide' };
  if (e.statut !== 'nouveau') return { ok: false, code: 'statut', libelle: `message déjà traité (statut ${e.statut})` };
  if (ressembleAutomatique({ email: e.email, message: e.message })) {
    return { ok: false, code: 'automatique', libelle: 'message qui ressemble à un envoi automatique (rebond, absence, notification)' };
  }
  if (e.reponsesAdresse24h >= 1) {
    return { ok: false, code: 'limite_adresse', libelle: 'une réponse automatique a déjà été préparée pour cette adresse sur 24 h' };
  }
  if (e.tentativesAujourdhui >= e.plafondJour) {
    return { ok: false, code: 'plafond_jour', libelle: `plafond quotidien atteint (${e.plafondJour} réponses automatiques)` };
  }
  return { ok: true };
}

// ── Masquage avant l'IA ─────────────────────────────────────────────────────

/**
 * Ce que le fournisseur d'IA voit du visiteur : adresses e-mail et numéros de
 * téléphone remplacés par des marqueurs. Source unique avec l'assistant
 * WhatsApp (lib/whatsapp/chatbot/chiffres.ts).
 */
export function masquerPourIa(texte: string): string {
  return masquerDonneesPersonnelles(texte);
}

// ── Portes de vérification ──────────────────────────────────────────────────

export interface Porte {
  code: 'validation' | 'chiffres' | 'troncature' | 'conseil';
  ok: boolean;
  detail: string;
}

export interface EntreePortes {
  texte: string;
  /** Sources admises pour les chiffres : retours d'outils, fiche produit, message du visiteur (masqué). */
  sources: string[];
  /** finish_reason du dernier appel au modèle ; null/undefined = fournisseur muet. */
  finishReason?: string | null;
}

const FINS_NORMALES = new Set(['stop', 'end_turn', 'stop_sequence']);

/**
 * Un texte qui ne finit pas comme une phrase est soupçonné d'être coupé, même
 * si le fournisseur n'a rien dit. Une URL en fin de ligne est acceptée.
 */
export function semblableTronque(texte: string): boolean {
  const t = texte.trimEnd();
  if (!t) return true;
  if (/https?:\/\/\S+$/.test(t)) return false;
  return !/[.!?…»)"”]$/.test(t);
}

export function evaluerPortes(e: EntreePortes): { ok: boolean; portes: Porte[] } {
  const portes: Porte[] = [];

  const v = validerBrouillon(e.texte);
  portes.push({ code: 'validation', ok: v.ok, detail: v.ok ? 'conforme' : v.raison });

  const etrangers = chiffresEtrangers(e.texte, e.sources);
  portes.push({
    code: 'chiffres',
    ok: etrangers.length === 0,
    detail: etrangers.length === 0 ? 'tous les chiffres sont sourcés' : `chiffres non sourcés : ${[...new Set(etrangers)].slice(0, 6).join(', ')}`,
  });

  const fin = e.finishReason ?? null;
  const coupeParModele = fin !== null && !FINS_NORMALES.has(fin);
  const coupeParForme = semblableTronque(e.texte);
  portes.push({
    code: 'troncature',
    ok: !coupeParModele && !coupeParForme,
    detail: coupeParModele
      ? `réponse interrompue (finish_reason = ${fin})`
      : coupeParForme
        ? 'le texte ne se termine pas comme une phrase'
        : 'réponse complète',
  });

  const conseils = detecterConseil(e.texte);
  portes.push({
    code: 'conseil',
    ok: conseils.length === 0,
    detail: conseils.length === 0 ? 'aucun conseil ni objectif de cours' : `conseil détecté : ${conseils.map((c) => `${c.libelle} (« ${c.extrait} »)`).slice(0, 3).join(' ; ')}`,
  });

  return { ok: portes.every((p) => p.ok), portes };
}

// ── Rapport Telegram ────────────────────────────────────────────────────────

export type EtatRapport = 'OMBRE' | 'ENVOYÉ' | 'À TRAITER';

export interface EntreeRapport {
  etat: EtatRapport;
  /** Identifiant du message (lien console) — jamais une adresse. */
  messageId: string;
  question: string;
  reponse?: string | null;
  raison?: string | null;
  portes?: Porte[];
  /** Identifiant Resend de l'envoi (état ENVOYÉ). */
  resendId?: string | null;
}

/** Plafond du message Telegram produit (Telegram accepte 4096) : large marge sous la limite. */
export const RAPPORT_MAX = 3400;
const QUESTION_MAX = 700;

function couper(texte: string, max: number): string {
  if (max <= 0) return '';
  const t = texte.trim();
  return t.length <= max ? t : `${t.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/**
 * Rapport pour l'exploitant. Ni adresse e-mail ni numéro de téléphone : la
 * question et la réponse sont masquées. Question et réponse sont tronquées pour
 * que le TOUT tienne sous RAPPORT_MAX caractères.
 */
export function formaterRapport(e: EntreeRapport): string {
  const entete = `[${e.etat}] Contact — réponse automatique`;
  const lien = `Console : https://www.westbourse.com/admin/contact/${e.messageId}`;

  const lignesPortes = (e.portes ?? []).map((p) => `${p.ok ? '✓' : '✗'} ${p.code} : ${p.detail}`);
  const blocPortes = lignesPortes.length ? `Vérifications :\n${lignesPortes.join('\n')}` : '';
  const blocRaison = e.raison ? `Raison : ${e.raison}` : '';
  const blocEnvoi = e.resendId ? `Envoi : ${e.resendId}` : '';

  const question = couper(masquerPourIa(e.question), QUESTION_MAX);
  const intro = [entete, blocRaison, blocEnvoi, blocPortes, lien].filter(Boolean).join('\n');
  const titreQ = 'Question (masquée) :';
  const titreR = e.etat === 'ENVOYÉ' ? 'Réponse envoyée :' : e.etat === 'OMBRE' ? 'Réponse préparée (NON envoyée) :' : 'Brouillon écarté :';

  // Le budget de la réponse = ce que laissent le reste du message et la question.
  const fixe = [intro, `${titreQ}\n${question}`].join('\n\n');
  const reserveTitreR = titreR.length + 2 + 2; // titre + « \n » + séparateur
  const budgetReponse = RAPPORT_MAX - fixe.length - reserveTitreR - 2;

  const reponse = e.reponse ? couper(masquerPourIa(e.reponse), budgetReponse) : '';
  const corps = reponse ? [fixe, `${titreR}\n${reponse}`].join('\n\n') : fixe;
  // Filet : si les portes ou la raison étaient démesurées, on coupe le tout.
  return couper(corps, RAPPORT_MAX);
}
