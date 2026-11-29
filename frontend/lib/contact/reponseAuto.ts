import {
  evaluerEligibilite,
  evaluerPortes,
  formaterRapport,
  masquerPourIa,
  type EtatRapport,
  type ModeAuto,
  type Porte,
} from './reponseAutoPur';
import type { ResultatEnvoi } from './envoi';

/**
 * Réponse AUTOMATIQUE à un message du formulaire de contact — orchestration.
 * Spec : docs/superpowers/specs/2026-11-29-contact-reponse-auto-design.md.
 *
 * Toutes les entrées-sorties sont injectées (DepsReponseAuto) : le câblage
 * serveur est dans reponseAutoDeps.ts, ce fichier est testable sans base, sans
 * IA et sans envoi.
 *
 * Principes, dans l'ordre où ils s'appliquent :
 *  1. mode « off » (ou réglage absent) : rien, pas même une réservation ;
 *  2. UNE tentative par message (réservation atomique en base) ;
 *  3. toute porte qui échoue, toute erreur : le message RESTE « nouveau »
 *     pour la console et l'exploitant est prévenu — jamais de réponse perdue
 *     en silence, jamais de réponse envoyée sur un doute ;
 *  4. mode « ombre » : rien ne part, le brouillon est rangé et rapporté ;
 *  5. mode « actif » : envoi par le module partagé (lib/contact/envoi.ts), à
 *     l'adresse enregistrée sur le message, jamais à une autre.
 * L'échec du rapport Telegram ne bloque jamais rien.
 */

export interface LigneContact {
  id: string;
  prenom: string | null;
  email: string | null;
  canal: string;
  statut: string;
  page: string | null;
  message: string;
  created_at: string;
}

export interface SortieGeneration {
  /** Brouillon validé par validerBrouillon, ou '' si la génération a échoué. */
  brouillon: string;
  raison?: string;
  /** Retours d'outils sérialisés. */
  sortiesOutils: string[];
  finishReason: string | null | undefined;
}

export interface DepsReponseAuto {
  /** erreur : réglage ILLISIBLE (≠ absent) — l'exploitant doit le savoir. */
  lireMode(): Promise<{ mode: ModeAuto; erreur?: string }>;
  /** Réservation atomique : null si le message est déjà pris, introuvable ou n'est pas un email à traiter. */
  reserver(id: string): Promise<LigneContact | null>;
  compterReponsesAdresse24h(ligne: LigneContact): Promise<number>;
  compterTentativesJour(ligne: LigneContact, depuis: Date): Promise<number>;
  demarrerTentative(id: string): Promise<void>;
  /** Reçoit le message DÉJÀ MASQUÉ. */
  generer(m: { prenom: string | null; page: string | null; message: string }): Promise<SortieGeneration>;
  envoyer(id: string, texte: string): Promise<ResultatEnvoi>;
  enregistrer(id: string, patch: Record<string, unknown>): Promise<void>;
  auditer(id: string, entree: { ok: boolean; severity: 'info' | 'warning'; metadata: Record<string, unknown> }): Promise<void>;
  /** true si le rapport est parti. Ne doit jamais lever. */
  rapporter(texte: string): Promise<boolean>;
  maintenant(): Date;
  plafondJour: number;
  /** Textes fixes admis comme source de chiffres (fiche produit). */
  sourcesFixes: string[];
}

export type IssueAuto = 'desactive' | 'deja' | 'ombre' | 'envoye' | 'a_traiter';

const RAISON_MAX = 300;

function raisonSure(texte: string): string {
  // La raison part dans la base et dans Telegram : jamais d'adresse ni de numéro.
  return masquerPourIa(texte).replace(/\s+/g, ' ').trim().slice(0, RAISON_MAX);
}

export async function traiterReponseAuto(id: string, deps: DepsReponseAuto): Promise<{ issue: IssueAuto; raison?: string }> {
  let ligne: LigneContact | null = null;

  const rapport = async (etat: EtatRapport, extra: { question?: string; reponse?: string | null; raison?: string | null; portes?: Porte[]; resendId?: string | null }) => {
    try {
      const texte = formaterRapport({ etat, messageId: id, question: extra.question ?? '(message non lu)', ...extra });
      const parti = await deps.rapporter(texte);
      if (!parti) console.warn('[contact-auto] rapport Telegram non envoyé');
    } catch {
      console.warn('[contact-auto] rapport Telegram non envoyé');
    }
  };

  const aTraiter = async (raison: string, extra: { portes?: Porte[]; reponse?: string | null } = {}) => {
    const r = raisonSure(raison);
    try {
      await deps.enregistrer(id, { auto_statut: 'a_traiter', auto_raison: r });
    } catch {
      console.warn('[contact-auto] état « à traiter » non enregistré');
    }
    await rapport('À TRAITER', { question: ligne?.message, raison: r, ...extra });
    return { issue: 'a_traiter' as const, raison: r };
  };

  try {
    const { mode, erreur } = await deps.lireMode();
    if (erreur) {
      // Réglage illisible : on ne sait pas si l'exploitant a coupé la fonction.
      // Rien n'est tenté (le message reste « nouveau »), mais on le dit.
      await rapport('À TRAITER', { raison: raisonSure(`réglage de la réponse automatique illisible : ${erreur}`) });
      return { issue: 'a_traiter', raison: 'réglage illisible' };
    }
    if (mode === 'off') return { issue: 'desactive' };

    ligne = await deps.reserver(id);
    if (!ligne) return { issue: 'deja' };

    const maintenant = deps.maintenant();
    const debutJour = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()));
    const [reponsesAdresse24h, tentativesAujourdhui] = await Promise.all([
      deps.compterReponsesAdresse24h(ligne),
      deps.compterTentativesJour(ligne, debutJour),
    ]);

    const eligible = evaluerEligibilite({
      mode,
      canal: ligne.canal,
      email: ligne.email,
      statut: ligne.statut,
      message: ligne.message,
      reponsesAdresse24h,
      tentativesAujourdhui,
      plafondJour: deps.plafondJour,
    });
    if (!eligible.ok) return await aTraiter(eligible.libelle);

    await deps.demarrerTentative(id);

    // Ce que l'IA voit : sans adresse ni numéro.
    const questionMasquee = masquerPourIa(ligne.message);
    const gen = await deps.generer({ prenom: ligne.prenom, page: ligne.page, message: questionMasquee });
    if (!gen.brouillon) return await aTraiter(`génération impossible : ${gen.raison ?? 'raison inconnue'}`);

    const verdict = evaluerPortes({
      texte: gen.brouillon,
      sources: [...gen.sortiesOutils, ...deps.sourcesFixes, questionMasquee],
      finishReason: gen.finishReason,
    });
    if (!verdict.ok) {
      const echecs = verdict.portes.filter((p) => !p.ok).map((p) => p.code);
      return await aTraiter(`vérification échouée (${echecs.join(', ')})`, { portes: verdict.portes, reponse: gen.brouillon });
    }

    // ── Mode ombre : rien ne part. ──────────────────────────────────────────
    if (mode === 'ombre') {
      await deps.enregistrer(id, {
        auto_statut: 'ombre',
        auto_raison: null,
        brouillon: gen.brouillon,
        brouillon_at: deps.maintenant().toISOString(),
      });
      await rapport('OMBRE', { question: ligne.message, reponse: gen.brouillon, portes: verdict.portes });
      return { issue: 'ombre' };
    }

    // ── Mode actif : envoi par le module partagé, à l'adresse du message. ──
    const res = await deps.envoyer(id, gen.brouillon);
    if (res.ok) {
      await deps
        .auditer(id, { ok: true, severity: 'info', metadata: { mode: 'actif', resend_id: res.id ?? null, canal: res.canal } })
        .catch(() => console.warn('[contact-auto] audit non écrit'));
      await rapport('ENVOYÉ', { question: ligne.message, reponse: gen.brouillon, portes: verdict.portes, resendId: res.id ?? null });
      return { issue: 'envoye' };
    }
    await deps
      .auditer(id, { ok: false, severity: 'warning', metadata: { mode: 'actif', code: res.code, ...(res.code === 'echec_envoi' && res.incertain ? { incertain: true } : {}) } })
      .catch(() => console.warn('[contact-auto] audit non écrit'));
    const incertain = res.code === 'echec_envoi' && res.incertain ? ' — envoi INCERTAIN : vérifier avant de répondre à la main' : '';
    return await aTraiter(`envoi non effectué (${res.message})${incertain}`, { portes: verdict.portes, reponse: gen.brouillon });
  } catch (e) {
    // Aucune panne silencieuse : le message reste « nouveau », l'exploitant est prévenu.
    const raison = `erreur interne (${(e as Error)?.name ?? 'Error'} : ${(e as Error)?.message ?? 'inconnue'})`;
    console.error('[contact-auto]', raisonSure(raison));
    if (ligne) return await aTraiter(raison);
    await rapport('À TRAITER', { raison: raisonSure(raison) });
    return { issue: 'a_traiter', raison: raisonSure(raison) };
  }
}
