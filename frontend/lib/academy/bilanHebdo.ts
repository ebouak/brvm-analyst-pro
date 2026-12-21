/**
 * Bilan hebdomadaire WESTBOURSE Academy — fonctions PURES, testées
 * (bilanHebdo.test.ts). Aucun import serveur : la route
 * /api/cron/academy-bilan lit la base, ce module décide et compose.
 *
 * Règles (revue adverse du 2026-12-07) :
 *  - réservé aux ACHETEURS de la formation complète (la route le vérifie) ;
 *  - une semaine SANS leçon terminée = AUCUN e-mail ;
 *  - leçons comptées sur `academy_progress.completed_at` (0299), jamais sur
 *    `updated_at` (qu'un QCM, une note ou une migration de contenu déplacent) ;
 *  - délai symétrique avec le rappel J+5 : le bilan saute quiconque a reçu un
 *    J+5 depuis moins de 3 jours ; le J+5 saute quiconque a reçu un bilan
 *    depuis moins de 5 jours ;
 *  - semaine ISO en UTC, rapportée une fois close (lundi 00:00 → lundi 00:00) ;
 *  - aucun chiffre de marché, aucune offre, aucun prix, aucune urgence, aucune
 *    comparaison d'une semaine à l'autre ; aucun jour ni date locale dans le texte.
 */
import { courseProgress } from './progressCalc';
import { estJetonArret, liensArret } from './relanceProgression';

const JOUR_MS = 86_400_000;

/** Le bilan saute quiconque a reçu un rappel J+5 depuis moins de 3 jours. */
export const DELAI_BILAN_APRES_RAPPEL_J5_JOURS = 3;
/** Le rappel J+5 saute quiconque a reçu un bilan depuis moins de 5 jours. */
export const DELAI_RAPPEL_J5_APRES_BILAN_JOURS = 5;
/** Leçons listées nommément dans l'e-mail ; au-delà, « et N autres ». */
export const MAX_LECONS_LISTEES = 12;

/** Phrase d'encouragement FIXE : sobre, sans superlatif, sans urgence. */
export const ENCOURAGEMENT =
  'Chaque leçon terminée prépare la suivante. Reprenez à votre rythme, quand vous le souhaitez.';
export const AVERTISSEMENT = 'Contenu pédagogique — pas un conseil en investissement.';

// ─── Semaines ISO (UTC) ──────────────────────────────────────────────────────

const CLE_SEMAINE = /^([0-9]{4})-W([0-9]{2})$/;

/** Clé ISO 8601 « AAAA-Www » de la semaine contenant `d` (calendrier UTC). */
export function isoSemaine(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const jour = t.getUTCDay() || 7; // lundi = 1 … dimanche = 7
  t.setUTCDate(t.getUTCDate() + 4 - jour); // le jeudi de la semaine fixe l'année ISO
  const annee = t.getUTCFullYear();
  const semaine = Math.ceil(((t.getTime() - Date.UTC(annee, 0, 1)) / JOUR_MS + 1) / 7);
  return `${annee}-W${String(semaine).padStart(2, '0')}`;
}

export interface BornesSemaine {
  /** Clé ISO « AAAA-Www ». */
  cle: string;
  /** Lundi 00:00:00 UTC (inclus). */
  debut: Date;
  /** Lundi suivant 00:00:00 UTC (EXCLU) : la semaine couvre jusqu'au dimanche 23:59:59.999. */
  fin: Date;
}

/** Lundi 00:00 UTC de la semaine contenant `d`. */
function lundiDe(d: Date): Date {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() || 7) - 1));
  return t;
}

/** Vrai si `s` est une clé de semaine ISO EXISTANTE (« 2027-W53 » n'existe pas). */
export function estCleSemaine(s: unknown): s is string {
  return typeof s === 'string' && bornesDeSemaine(s) !== null;
}

/** Bornes d'une semaine donnée par sa clé ; null si la clé est mal formée ou n'existe pas. */
export function bornesDeSemaine(cle: string): BornesSemaine | null {
  const m = CLE_SEMAINE.exec(cle);
  if (!m) return null;
  const annee = Number(m[1]);
  const num = Number(m[2]);
  if (num < 1 || num > 53) return null;
  // Le 4 janvier appartient toujours à la semaine 01.
  const debut = lundiDe(new Date(Date.UTC(annee, 0, 4)));
  debut.setUTCDate(debut.getUTCDate() + (num - 1) * 7);
  if (isoSemaine(debut) !== cle) return null; // semaine 53 d'une année qui n'en a que 52
  return { cle, debut, fin: new Date(debut.getTime() + 7 * JOUR_MS) };
}

/** La semaine ISO complète qui précède celle de `maintenant`. */
export function bornesSemainePrecedente(maintenant: Date): BornesSemaine {
  const fin = lundiDe(maintenant);
  const debut = new Date(fin.getTime() - 7 * JOUR_MS);
  return { cle: isoSemaine(debut), debut, fin };
}

/**
 * Fenêtre d'envoi réel : le lundi qui suit la semaine rapportée, de 00:00 à
 * mardi 00:00 UTC. Un déclenchement en retard (GitHub retarde parfois ses
 * crons de plusieurs heures) passe ; un rejeu le jeudi ne passe pas sans
 * `?semaine=` explicite.
 */
export function dansFenetreEnvoi(maintenant: Date, semaine: BornesSemaine): boolean {
  const t = maintenant.getTime();
  return t >= semaine.fin.getTime() && t < semaine.fin.getTime() + JOUR_MS;
}

/** Vrai si `at` tombe dans les `jours` derniers jours avant `maintenant`. */
export function recentDe(at: string | null | undefined, maintenant: Date, jours: number): boolean {
  if (!at) return false;
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) return false;
  const ecart = maintenant.getTime() - ms;
  return ecart >= 0 && ecart < jours * JOUR_MS;
}

// ─── Sélection ───────────────────────────────────────────────────────────────

export interface CoursPublie {
  id: string;
  slug: string;
  titre: string;
  lessons: readonly { titre?: string | null }[];
}

export interface ProgressionBilan {
  courseId: string;
  lessonIdx: number;
  completed: boolean;
  /** `academy_progress.completed_at` (0299) : null = inconnu, jamais compté. */
  completedAt: string | null;
}

export interface CandidatBilan {
  userId: string;
  email: string | null;
  displayName: string | null;
  /** Droit `academy:integrale` acheté (Chariow), actif, transaction payée. */
  acheteur: boolean;
  /** `notification_prefs.academy_bilan` (vrai par défaut). */
  prefBilan: boolean;
  /** Adresse présente dans `crm_oppositions`. */
  oppose: boolean;
  /** Compte d'administration ou compte de test e2e (`app_metadata.qa_e2e`). */
  exclu: boolean;
  /** Une ligne `academy_bilans` existe déjà pour cette semaine (et ce mode). */
  bilanDejaCetteSemaine: boolean;
  /** Dernier rappel J+5 réel (`envoi`/`envoye`, mode actif), null si aucun. */
  dernierRappelJ5At: string | null;
  /** Progression COMPLÈTE de la personne (tous cours), pas seulement la semaine. */
  progression: readonly ProgressionBilan[];
}

export interface LeconBilan {
  coursTitre: string;
  idx: number;
  titre: string;
}

export interface CoursBilanResume {
  slug: string;
  titre: string;
  done: number;
  total: number;
  pct: number;
  termine: boolean;
  nextIdx: number;
  nextTitre: string;
}

export interface BilanSelectionne {
  userId: string;
  email: string;
  displayName: string | null;
  semaine: string;
  nbLecons: number;
  lecons: LeconBilan[];
  cours: CoursBilanResume[];
}

export type RaisonEcart =
  | 'non_acheteur'
  | 'exclu'
  | 'preference'
  | 'sans_adresse'
  | 'opposition'
  | 'deja_traite'
  | 'rappel_j5_recent'
  | 'semaine_vide';

export const RAISONS_ECART: readonly RaisonEcart[] = [
  'non_acheteur',
  'exclu',
  'preference',
  'deja_traite',
  'rappel_j5_recent',
  'sans_adresse',
  'opposition',
  'semaine_vide',
];

function titreLecon(cours: CoursPublie, idx: number): string {
  const t = cours.lessons[idx]?.titre;
  return typeof t === 'string' && t.trim() ? t.trim() : `Leçon ${idx + 1}`;
}

/** Vrai si `completedAt` tombe dans la semaine [debut ; fin). */
export function termineeDansSemaine(completedAt: string | null, semaine: BornesSemaine): boolean {
  if (!completedAt) return false;
  const ms = Date.parse(completedAt);
  return Number.isFinite(ms) && ms >= semaine.debut.getTime() && ms < semaine.fin.getTime();
}

/**
 * Qui reçoit le bilan de la semaine, et quoi. Une seule règle, l'ordre des
 * écarts ne sert qu'au décompte affiché par la route.
 */
export function selectionnerBilans(
  candidats: readonly CandidatBilan[],
  cours: readonly CoursPublie[],
  semaine: BornesSemaine,
  maintenant: Date,
): { selection: BilanSelectionne[]; ecartes: Record<RaisonEcart, number> } {
  const ecartes = Object.fromEntries(RAISONS_ECART.map((r) => [r, 0])) as Record<RaisonEcart, number>;
  const coursParId = new Map(cours.map((c) => [c.id, c]));
  const selection: BilanSelectionne[] = [];
  const vus = new Set<string>();

  for (const c of candidats) {
    if (vus.has(c.userId)) continue;
    vus.add(c.userId);
    // Ordre : d'abord ce qui se décide sans adresse e-mail (la route ne lit
    // l'adresse que des personnes encore retenues), puis adresse et opposition.
    const raison: RaisonEcart | null = !c.acheteur
      ? 'non_acheteur'
      : c.exclu
        ? 'exclu'
        : !c.prefBilan
          ? 'preference'
          : c.bilanDejaCetteSemaine
            ? 'deja_traite'
            : recentDe(c.dernierRappelJ5At, maintenant, DELAI_BILAN_APRES_RAPPEL_J5_JOURS)
              ? 'rappel_j5_recent'
              : !c.email
                ? 'sans_adresse'
                : c.oppose
                  ? 'opposition'
                  : null;
    if (raison) {
      ecartes[raison] += 1;
      continue;
    }

    // Leçons terminées DANS la semaine, cours publiés seulement, sans doublon.
    const lecons: (LeconBilan & { courseId: string })[] = [];
    const cles = new Set<string>();
    for (const p of c.progression) {
      if (!p.completed || !termineeDansSemaine(p.completedAt, semaine)) continue;
      const crs = coursParId.get(p.courseId);
      if (!crs || p.lessonIdx < 0 || p.lessonIdx >= crs.lessons.length) continue;
      const cle = `${p.courseId}:${p.lessonIdx}`;
      if (cles.has(cle)) continue;
      cles.add(cle);
      lecons.push({ courseId: p.courseId, coursTitre: crs.titre, idx: p.lessonIdx, titre: titreLecon(crs, p.lessonIdx) });
    }
    if (lecons.length === 0) {
      ecartes.semaine_vide += 1;
      continue;
    }
    lecons.sort((a, b) => a.coursTitre.localeCompare(b.coursTitre, 'fr') || a.idx - b.idx);

    // Avancement des cours touchés cette semaine, sur la progression complète.
    const coursTouches = [...new Set(lecons.map((l) => l.courseId))];
    const resume: CoursBilanResume[] = coursTouches.map((id) => {
      const crs = coursParId.get(id)!;
      const lignes = c.progression
        .filter((p) => p.courseId === id)
        .map((p) => ({ lesson_idx: p.lessonIdx, completed: p.completed }));
      const pr = courseProgress(crs.lessons.length, lignes);
      return {
        slug: crs.slug,
        titre: crs.titre,
        done: pr.done,
        total: pr.total,
        pct: pr.pct,
        termine: pr.total > 0 && pr.done >= pr.total,
        nextIdx: pr.nextIdx,
        nextTitre: titreLecon(crs, pr.nextIdx),
      };
    });
    resume.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));

    selection.push({
      userId: c.userId,
      email: c.email as string,
      displayName: c.displayName,
      semaine: semaine.cle,
      nbLecons: lecons.length,
      lecons: lecons.map(({ coursTitre, idx, titre }) => ({ coursTitre, idx, titre })),
      cours: resume,
    });
  }

  return { selection, ecartes };
}

// ─── Composition de l'e-mail ─────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** « Semaine 49 de 2026 » : libellé ISO, sans jour ni date locale. */
export function libelleSemaine(cle: string): string {
  const m = CLE_SEMAINE.exec(cle);
  return m ? `semaine ${Number(m[2])} de ${m[1]}` : cle;
}

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? 's' : ''}`;
}

function autres(n: number): string {
  return n > 1 ? `${n} autres leçons` : `${n} autre leçon`;
}

export function urlLecon(siteUrl: string, slug: string, idx: number): string {
  return `${siteUrl.replace(/\/+$/, '')}/formations/academy/${encodeURIComponent(slug)}?lecon=${idx + 1}`;
}

export interface EmailBilan {
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

/**
 * Échec fermé : sans jeton d'arrêt valide (48 hex), l'e-mail n'est pas
 * composé — on n'écrit jamais sans donner le moyen d'arrêter.
 */
export function composerEmailBilan(
  bilan: BilanSelectionne,
  options: { jetonArret: string; siteUrl?: string },
): EmailBilan {
  if (!estJetonArret(options.jetonArret)) throw new Error("Jeton d'arrêt invalide : e-mail refusé.");
  if (bilan.nbLecons < 1 || bilan.lecons.length === 0) throw new Error('Semaine sans leçon terminée : aucun e-mail.');
  const base = (options.siteUrl ?? 'https://www.westbourse.com').replace(/\/+$/, '');
  const arret = liensArret(base, options.jetonArret);

  const nb = pluriel(bilan.nbLecons, 'leçon');
  const terminees = bilan.nbLecons > 1 ? 'terminées' : 'terminée';
  const subject = `Votre bilan de la semaine : ${nb} ${terminees} — WESTBOURSE Academy`;
  const salutation = bilan.displayName?.trim() ? `Bonjour ${bilan.displayName.trim()},` : 'Bonjour,';
  const semaine = libelleSemaine(bilan.semaine);
  const intro = `${semaine.charAt(0).toUpperCase()}${semaine.slice(1)} : vous avez terminé ${nb}.`;

  const listees = bilan.lecons.slice(0, MAX_LECONS_LISTEES);
  const reste = bilan.lecons.length - listees.length;
  const suite = bilan.cours.find((c) => !c.termine) ?? null;

  const ligneCours = (c: CoursBilanResume): string =>
    c.termine
      ? `${c.titre} : parcours terminé (${c.done} / ${c.total} leçons).`
      : `${c.titre} : ${c.done} / ${c.total} leçons (${c.pct} %). Leçon suivante : ${c.nextTitre}`;

  const text = [
    salutation,
    '',
    intro,
    '',
    ...listees.map((l) => `- ${l.coursTitre} · ${l.titre}`),
    ...(reste > 0 ? [`- et ${autres(reste)}`] : []),
    '',
    'Où vous en êtes :',
    ...bilan.cours.map((c) =>
      c.termine ? `- ${ligneCours(c)}` : `- ${ligneCours(c)} : ${urlLecon(base, c.slug, c.nextIdx)}`,
    ),
    '',
    ENCOURAGEMENT,
    '',
    '— L’équipe WESTBOURSE Academy',
    '',
    AVERTISSEMENT,
    `Ne plus recevoir ce bilan : ${arret.page}`,
    `Toutes vos préférences : ${arret.preferences}`,
  ].join('\n');

  const lignesLecons = listees
    .map(
      (l) =>
        `<li style="margin:0 0 6px;"><span style="color:#8b97ad;">${escapeHtml(l.coursTitre)}</span> · ${escapeHtml(l.titre)}</li>`,
    )
    .join('');
  const ligneReste = reste > 0 ? `<li style="margin:0 0 6px;color:#8b97ad;">et ${escapeHtml(autres(reste))}</li>` : '';

  const blocsCours = bilan.cours
    .map((c) => {
      const lien = c.termine
        ? ''
        : `<p style="margin:6px 0 0;font-size:13px;"><a href="${escapeHtml(urlLecon(base, c.slug, c.nextIdx))}" style="color:#e5c45f;text-decoration:underline;">Leçon suivante : ${escapeHtml(c.nextTitre)}</a></p>`;
      const etat = c.termine
        ? `Parcours terminé (${c.done} / ${c.total} leçons)`
        : `${c.done} / ${c.total} leçons (${c.pct} %)`;
      return `<div style="margin:0 0 10px;padding:12px 14px;background:#0d1118;border:1px solid #253042;border-radius:10px;">
        <p style="margin:0;font-size:14px;font-weight:600;color:#f5f2eb;">${escapeHtml(c.titre)}</p>
        <p style="margin:4px 0 0;font-size:13px;color:#c2cada;">${escapeHtml(etat)}</p>${lien}
      </div>`;
    })
    .join('');

  const bouton = suite
    ? `<p style="margin:18px 0 0;">
      <a href="${escapeHtml(urlLecon(base, suite.slug, suite.nextIdx))}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#c59b27;color:#0b0e14;font-size:14px;font-weight:700;text-decoration:none;">Ouvrir la leçon suivante</a>
    </p>`
    : '';

  const html = `<!doctype html>
<html lang="fr">
<body style="margin:0;padding:24px;background:#0b0e14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f5f2eb;">
  <div style="max-width:560px;margin:0 auto;background:#131822;border:1px solid #263042;border-radius:16px;padding:28px;">
    <p style="margin:0 0 12px;font-size:12px;font-weight:700;color:#e5c45f;">WESTBOURSE Academy</p>
    <h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#f5f2eb;">${escapeHtml(salutation)}</h1>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#c2cada;">${escapeHtml(intro)}</p>
    <ul style="margin:0 0 18px;padding-left:18px;font-size:14px;line-height:1.5;color:#f5f2eb;">${lignesLecons}${ligneReste}</ul>
    <p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#8b97ad;">Où vous en êtes</p>
    ${blocsCours}
    ${bouton}
    <p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#c2cada;">${escapeHtml(ENCOURAGEMENT)}</p>
    <hr style="border:none;border-top:1px solid #232c3d;margin:20px 0 14px;" />
    <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#7f8ba1;">${escapeHtml(AVERTISSEMENT)}</p>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#7f8ba1;">
      Bilan envoyé les semaines où vous avez terminé une leçon.
      <a href="${escapeHtml(arret.page)}" style="color:#e5c45f;text-decoration:underline;">Ne plus recevoir ce bilan</a>
      · <a href="${escapeHtml(arret.preferences)}" style="color:#e5c45f;text-decoration:underline;">Mes préférences</a>.
    </p>
  </div>
</body>
</html>`;

  const headers = {
    'List-Unsubscribe': `<${arret.unClic}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
  return { subject, text, html, headers };
}

/** Clé d'idempotence Resend : un bilan par personne et par semaine. */
export function cleIdempotence(userId: string, semaine: string): string {
  return `academy-bilan/${userId}/${semaine}`;
}
