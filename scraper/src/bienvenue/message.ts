/**
 * Emails de bienvenue — CE QUI est écrit. Fonction pure, testée.
 *
 * Un lien, JAMAIS la vidéo en pièce jointe : 15 Mo en pièce jointe, c'est
 * lourd, souvent classé indésirable, et illisible sur mobile. L'affiche est
 * une image cliquable qui ouvre la leçon 0 sur le site ; la vidéo est servie
 * depuis notre stockage, sans lecteur tiers.
 *
 * AUCUN CHIFFRE DE MARCHÉ : un email d'accueil ne se périme pas, et n'a pas
 * à devenir une seconde source de cours à tenir juste.
 *
 * Deux versions du même contenu : HTML (l'affiche) et texte brut (pour les
 * messageries qui n'affichent pas les images, et pour les lecteurs d'écran).
 */
import type { Motif } from './selection.js';

export interface Liens {
  /** Page publique de la leçon 0. */
  lecon: string;
  /** Affiche de la vidéo (image publique). */
  affiche: string;
  /** Comparateur de SGI. */
  sgi: string;
  /** Page publique « Débutant » : les bases de la Bourse. */
  debutant: string;
}

export interface MessageBienvenue {
  sujet: string;
  texte: string;
  html: string;
}

const ACCROCHE: Record<Exclude<Motif, 'formation'>, { sujet: string; titre: string; intro: string }> = {
  inscription: {
    sujet: 'Bienvenue sur WESTBOURSE — votre leçon 0 est offerte',
    titre: 'Bienvenue sur WESTBOURSE',
    intro: 'Votre compte est créé. Pour bien commencer, une vidéo courte explique qui fait quoi sur le marché financier régional de l’UMOA : le régulateur, la Bourse, les intermédiaires, les émetteurs et les investisseurs.',
  },
  abonnement: {
    sujet: 'Votre abonnement WESTBOURSE est actif — commencez par la leçon 0',
    titre: 'Votre abonnement est actif',
    intro: 'Merci pour votre confiance. Avant d’explorer les analyses et la formation complète, la leçon 0 pose le décor : qui fait quoi sur le marché financier régional de l’UMOA.',
  },
};

const echappe = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function composer(motif: Exclude<Motif, 'formation'>, liens: Liens): MessageBienvenue {
  const a = ACCROCHE[motif];
  const texte = [
    a.titre,
    '',
    a.intro,
    '',
    `Regarder la leçon 0 : ${liens.lecon}`,
    '',
    `Les bases de la Bourse, expliquées simplement : ${liens.debutant}`,
    '',
    `Pour investir en direct, tout commence par une SGI agréée. Comparez-les : ${liens.sgi}`,
    '',
    'Contenu pédagogique — pas un conseil en investissement.',
    'WESTBOURSE',
  ].join('\n');

  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f6f8">
<div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#102a43">
  <p style="margin:0 0 6px;font-size:12px;letter-spacing:.2em;color:#52667a">WESTBOURSE</p>
  <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">${echappe(a.titre)}</h1>
  <p style="margin:0 0 20px;font-size:16px;line-height:1.55">${echappe(a.intro)}</p>
  <a href="${echappe(liens.lecon)}" style="display:block;text-decoration:none">
    <img src="${echappe(liens.affiche)}" alt="Leçon 0 — Qui fait quoi sur le marché financier de l’UMOA (vidéo)" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;border:0">
  </a>
  <p style="margin:18px 0 26px;text-align:center">
    <a href="${echappe(liens.lecon)}" style="display:inline-block;background:#006fba;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">Regarder la leçon 0</a>
  </p>
  <p style="margin:0 0 14px;font-size:15px;line-height:1.55">Vous débutez ? <a href="${echappe(liens.debutant)}" style="color:#006fba">Les bases de la Bourse, expliquées simplement</a>.</p>
  <p style="margin:0 0 20px;font-size:15px;line-height:1.55">Pour investir en direct, tout commence par une SGI agréée. <a href="${echappe(liens.sgi)}" style="color:#006fba">Comparez-les sur WESTBOURSE</a>.</p>
  <p style="margin:0;font-size:12px;color:#52667a">Contenu pédagogique — pas un conseil en investissement.</p>
</div></body></html>`;

  return { sujet: a.sujet, texte, html };
}

export interface LiensFormation {
  /** Espace de la formation (cours et progression). */
  formation: string;
  /** Vidéo de présentation des formations (fichier servi depuis notre stockage). */
  video: string;
  /** Affiche de la vidéo (image publique). */
  affiche: string;
}

/** Date « 20 décembre 2026 », toujours en UTC (le job tourne sur un serveur UTC). */
export function dateLongue(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(iso));
}

/**
 * Remerciement aux acheteurs de la formation complète.
 *
 * C'est un COMPLÉMENT, pas un second accueil : l'acheteur a souvent déjà reçu
 * « Votre abonnement est actif » pour le mois Premium offert. Ici : merci, ce
 * que comprend l'achat, la vidéo qui présente les formations, où commencer.
 *
 * STRICTEMENT TRANSACTIONNEL : aucune offre, aucun lien vers /pricing ni vers
 * un autre produit — sinon il faudrait un lien d'opposition. La vidéo pointe
 * vers le fichier lui-même, pas vers une page de vente.
 *
 * Le mois Premium n'est mentionné que s'il court encore, avec sa date de fin
 * réelle (`premiumJusqua`) : l'annoncer au présent à quelqu'un dont le mois a
 * expiré serait faux, et pourrait se lire comme une invitation à renouveler.
 */
export function composerFormation(liens: LiensFormation, premiumJusqua: string | null): MessageBienvenue {
  const sujet = 'Merci pour votre confiance : votre formation WESTBOURSE';
  const titre = 'Merci pour votre confiance';
  const intro = 'Vous avez acheté la formation complète de la WESTBOURSE Academy. Voici ce qu’elle comprend et par où commencer.';
  const inclus = [
    'Les quatre niveaux de l’Academy, du niveau débutant au niveau expert, accessibles à vie depuis votre compte.',
    'Des leçons interactives avec exercices et quiz, et un examen par niveau qui délivre un certificat.',
    ...(premiumJusqua ? [`Votre mois Premium offert, qui court jusqu’au ${dateLongue(premiumJusqua)}.`] : []),
  ];
  const videoTexte = 'Une vidéo de deux minutes présente l’organisation des formations : les niveaux, les leçons et la façon de progresser.';

  const texte = [
    titre,
    '',
    intro,
    '',
    'Ce que comprend votre formation :',
    ...inclus.map((l) => `- ${l}`),
    '',
    videoTexte,
    `Regarder la vidéo : ${liens.video}`,
    '',
    `Commencer la formation : ${liens.formation}`,
    '',
    'Une question sur votre formation ? Écrivez-nous à support@westbourse.com.',
    '',
    'Contenu pédagogique — pas un conseil en investissement.',
    'WESTBOURSE',
  ].join('\n');

  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f6f8">
<div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#102a43">
  <p style="margin:0 0 6px;font-size:12px;letter-spacing:.2em;color:#52667a">WESTBOURSE</p>
  <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">${echappe(titre)}</h1>
  <p style="margin:0 0 18px;font-size:16px;line-height:1.55">${echappe(intro)}</p>
  <p style="margin:0 0 8px;font-size:15px;font-weight:600">Ce que comprend votre formation</p>
  <ul style="margin:0 0 22px;padding-left:20px;font-size:15px;line-height:1.55">
    ${inclus.map((l) => `<li style="margin:0 0 6px">${echappe(l)}</li>`).join('\n    ')}
  </ul>
  <p style="margin:0 0 12px;font-size:15px;line-height:1.55">${echappe(videoTexte)}</p>
  <a href="${echappe(liens.video)}" style="display:block;text-decoration:none">
    <img src="${echappe(liens.affiche)}" alt="Vidéo de présentation des formations WESTBOURSE" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;border:0">
  </a>
  <p style="margin:10px 0 24px;font-size:14px;text-align:center"><a href="${echappe(liens.video)}" style="color:#006fba">Regarder la vidéo</a></p>
  <p style="margin:0 0 26px;text-align:center">
    <a href="${echappe(liens.formation)}" style="display:inline-block;background:#006fba;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">Commencer la formation</a>
  </p>
  <p style="margin:0 0 20px;font-size:15px;line-height:1.55">Une question sur votre formation ? Écrivez-nous à <a href="mailto:support@westbourse.com" style="color:#006fba">support@westbourse.com</a>.</p>
  <p style="margin:0;font-size:12px;color:#52667a">Contenu pédagogique — pas un conseil en investissement.</p>
</div></body></html>`;

  return { sujet, texte, html };
}
