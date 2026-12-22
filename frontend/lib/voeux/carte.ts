/**
 * Cartes de vœux (Noël 2026, Nouvel An 2027) — PUR, sans accès base ni réseau.
 *
 * - `CAMPAGNES` : le texte FIXE de chaque carte (aucun chiffre de marché, aucune
 *   offre) et son jour d'envoi ;
 * - `dansFenetre` : une campagne ne part que le jour J (UTC) ;
 * - `selectionnerDestinataires` : qui reçoit, et pourquoi les autres non ;
 * - `composerCarte` : l'e-mail. Il LÈVE sans jeton d'opposition valide : une
 *   carte sans lien d'arrêt ne doit jamais partir.
 *
 * Gabarit : tableaux et styles en ligne (les clients e-mail ignorent <style>),
 * GIF servi depuis /voeux/ (frontend/public/voeux, source docs/marketing/voeux-2027).
 */

export type CampagneId = 'noel-2026' | 'nouvel-an-2027';

export interface Campagne {
  id: CampagneId;
  /** Jour d'envoi, AAAA-MM-JJ (UTC = heure d'Abidjan et de Dakar). */
  jour: string;
  sujet: string;
  apercu: string;
  gif: string;
  alt: string;
  titre: string | null;
  paragraphes: string[];
}

export const CAMPAGNES: Record<CampagneId, Campagne> = {
  'noel-2026': {
    id: 'noel-2026',
    jour: '2026-12-24',
    sujet: "Joyeux Noël de toute l'équipe WESTBOURSE",
    apercu: "Merci d'avoir passé cette année avec nous. Joyeux Noël de toute l'équipe.",
    gif: '/voeux/noel.gif',
    alt: "Un petit taureau en bonnet de Noël traverse la neige, au-dessus d'une guirlande de décorations qui s'allument.",
    titre: null,
    paragraphes: [
      "Merci d'avoir suivi la BRVM à nos côtés cette année. Chaque séance décryptée, chaque question posée, chaque dossier ouvert a donné tout son sens à notre travail.",
      "Toute l'équipe vous souhaite un joyeux Noël, une belle pause loin des écrans, et de bons moments avec ceux qui comptent.",
    ],
  },
  'nouvel-an-2027': {
    id: 'nouvel-an-2027',
    jour: '2027-01-01',
    sujet: 'Bonne année 2027 !',
    apercu: "Santé, sérénité et réussite : toute l'équipe vous souhaite une belle année 2027.",
    gif: '/voeux/nouvel-an.gif',
    alt: "L'année 2027 s'affiche en points lumineux, entourée de feux d'artifice ; un petit taureau en chapeau de fête sautille au bout d'une courbe qui monte.",
    titre: 'Bonne année 2027 !',
    paragraphes: [
      'Que cette nouvelle année vous apporte la santé, la sérénité et la réussite de vos projets. Merci pour votre confiance : vous avoir à nos côtés est ce qui nous fait avancer.',
      'Nous vous retrouvons dès la reprise des séances.',
    ],
  },
};

export function estCampagne(v: unknown): v is CampagneId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(CAMPAGNES, v);
}

/** Vrai le jour J de la campagne, de 00:00 à 23:59:59 UTC. */
export function dansFenetre(c: Campagne, maintenant: Date): boolean {
  return maintenant.toISOString().slice(0, 10) === c.jour;
}

/** Au-delà, la liste calculée trahit une lecture fautive : rien ne part. */
export const PLAFOND_DESTINATAIRES = 600;

export const normaliser = (e: string | null | undefined): string => (e ?? '').trim().toLowerCase();

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;

export interface CompteSource {
  email: string | null;
  /** Adresse confirmée (`email_confirmed_at`) : une adresse jamais confirmée peut être une faute de frappe. */
  confirme: boolean;
  test: boolean;
  admin: boolean;
}

export interface SourcesDestinataires {
  comptes: CompteSource[];
  /** `newsletter_subscribers` : confirmé = inscrit ; non confirmé = désabonné OU jamais confirmé (indistinguables). */
  abonnes: { email: string | null; confirmed: boolean | null }[];
  oppositions: Set<string>;
  spams: Set<string>;
}

export type MotifExclusion = 'opposition' | 'newsletter_refusee' | 'spam' | 'test' | 'admin' | 'non_confirme' | 'invalide';

export interface Selection {
  retenus: string[];
  exclus: Record<MotifExclusion, number>;
}

/**
 * Comptes (adresse confirmée) + abonnés confirmés à la newsletter, dédoublonnés,
 * moins : opposition CRM, adresse ayant refusé ou jamais confirmé la newsletter,
 * spam signalé, comptes de test et d'administration. Au doute, on EXCLUT.
 */
export function selectionnerDestinataires(s: SourcesDestinataires): Selection {
  const exclus: Record<MotifExclusion, number> = { opposition: 0, newsletter_refusee: 0, spam: 0, test: 0, admin: 0, non_confirme: 0, invalide: 0 };
  const refusNewsletter = new Set(s.abonnes.filter((a) => a.confirmed !== true).map((a) => normaliser(a.email)));
  const bloques = new Set<string>();
  const candidats = new Set<string>();

  for (const c of s.comptes) {
    const e = normaliser(c.email);
    if (!e) continue;
    if (c.test) { bloques.add(e); exclus.test += 1; continue; }
    if (c.admin) { bloques.add(e); exclus.admin += 1; continue; }
    if (!c.confirme) { exclus.non_confirme += 1; continue; }
    candidats.add(e);
  }
  for (const a of s.abonnes) {
    if (a.confirmed === true) {
      const e = normaliser(a.email);
      if (e) candidats.add(e);
    }
  }

  const retenus: string[] = [];
  for (const e of [...candidats].sort()) {
    if (bloques.has(e)) continue; // un compte test/admin abonné à la newsletter reste exclu
    if (!EMAIL.test(e)) { exclus.invalide += 1; continue; }
    if (s.oppositions.has(e)) { exclus.opposition += 1; continue; }
    if (refusNewsletter.has(e)) { exclus.newsletter_refusee += 1; continue; }
    if (s.spams.has(e)) { exclus.spam += 1; continue; }
    retenus.push(e);
  }
  return { retenus, exclus };
}

export const JETON = /^[a-f0-9]{48}$/;

function echapper(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const POLICE = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export interface Carte {
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

export function composerCarte(c: Campagne, o: { jetonOpposition: string; siteUrl: string }): Carte {
  if (!JETON.test(o.jetonOpposition)) throw new Error("Carte de vœux : jeton d'opposition invalide, envoi refusé.");
  const site = o.siteUrl.replace(/\/+$/, '');
  if (!/^https:\/\//.test(site)) throw new Error('Carte de vœux : adresse du site non https, envoi refusé.');
  const arret = `${site}/crm/opposition?t=${o.jetonOpposition}`;
  const p = (t: string, style = '') => `<p style="margin:0 0 18px${style}">${echapper(t)}</p>`;
  const corps = [
    p('Bonjour,'),
    ...(c.titre ? [p(c.titre, ';font-size:22px;font-weight:700')] : []),
    ...c.paragraphes.map((t) => p(t)),
    `<p style="margin:0">L'équipe WESTBOURSE</p>`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${echapper(c.sujet)}</title></head>
<body style="margin:0;padding:0;background:#ecebe7">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${echapper(c.apercu)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ecebe7"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 4px 16px;font-family:${POLICE}"><img src="${site}/icon-192.png" width="28" height="28" alt="" style="vertical-align:middle;border-radius:6px"> <span style="vertical-align:middle;font-size:15px;font-weight:800;letter-spacing:.04em;color:#2b2f33">WESTBOURSE</span></td></tr>
<tr><td style="background:#f7f3ea;border-radius:14px;overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="line-height:0;font-size:0"><img src="${site}${c.gif}" width="600" height="240" alt="${echapper(c.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:14px 14px 0 0"></td></tr>
<tr><td style="padding:34px 48px 40px;font-family:${POLICE};font-size:17px;line-height:1.65;color:#2b2f33">
${corps}
</td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 16px 0;font-family:${POLICE};font-size:12px;line-height:1.7;color:#55606a"><a href="${site}" style="color:#55606a">westbourse.com</a> · <a href="https://t.me/westbourse7" style="color:#55606a">Telegram</a><br>Vous ne souhaitez plus recevoir nos messages ? <a href="${arret}" style="color:#55606a">Se désabonner</a></td></tr>
</table></td></tr></table>
</body></html>`;

  const text = [
    'Bonjour,',
    ...(c.titre ? [c.titre] : []),
    ...c.paragraphes,
    "L'équipe WESTBOURSE",
    '',
    `Ne plus recevoir nos messages : ${arret}`,
  ].join('\n\n');

  return { subject: c.sujet, html, text, headers: { 'List-Unsubscribe': `<${arret}>` } };
}
