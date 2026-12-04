/**
 * Brief de clôture WESTBOURSE (v3) — le gabarit de l'envoi quotidien.
 *
 * ── CE QUE CE FICHIER EST, ET CE QU'IL N'EST PAS ──
 * C'est un EMAIL, pas une page React. Pas de composants, pas de flexbox
 * fiable, pas de police web garantie : des tableaux, du style en ligne, et
 * une largeur de 620 px. Les blocs d'une maquette web sont atteignables ; sa
 * mécanique ne l'est pas. Le contraste éditorial vient donc de Georgia (serif,
 * présente partout) contre la pile sans-serif du système — pas d'une fonte
 * chargée, qu'un client de messagerie sur deux ignorerait.
 *
 * ── LA RÈGLE QUI GOUVERNE CHAQUE BLOC ──
 * Tout vient de `seance.json`, c'est-à-dire de la MÊME lecture que les images
 * et la voix de la vidéo. Rien n'est recalculé par une seconde requête : une
 * seconde source serait une seconde chance de se contredire — la régression
 * qui a fait annoncer 31 hausses à la voix quand l'écran en montrait 18.
 *
 * Trois interdits, et ils ont chacun coûté quelque chose :
 *
 *  1. AUCUNE CAUSALITÉ. Une maquette proposait « La BRVM termine en hausse,
 *     PORTÉE PAR LES VALEURS BANCAIRES ». Rien dans nos données ne permet
 *     d'affirmer qu'un secteur a causé un mouvement d'indice. Ce qu'on peut
 *     dire, et qu'on dit : « Services financiers — 16 valeurs, 14 en hausse,
 *     47,9 % des capitaux ». Une mesure, pas une explication.
 *
 *  2. AUCUN BLOC INVENTÉ. Sans actualité en base, la section « Information
 *     phare » ne fabrique pas d'article : elle s'appuie sur les constats
 *     chiffrés. Sans historique d'indice, pas de courbe. Sans obligations
 *     publiées sur la séance, pas de ligne obligataire inventée. Sans mesure
 *     récente du climat de marché, le bloc disparaît.
 *
 *  3. AUCUN TRACEUR. Pas de pixel d'ouverture, pas d'URL de redirection qui
 *     compte les clics. Le site promet « aucun traceur » ; un email qui
 *     rapporte qui l'a ouvert contredirait cette promesse au premier envoi.
 *
 * ── APPORTS DE LA VERSION 3 (2026-12-04) ──
 *  - Synthèse exécutive en 4 repères dès le Hero (lecture en 30 secondes) ;
 *  - Trio d'indices officiels (BRVM Composite, BRVM 30, BRVM Prestige) avec
 *    variation du jour ET cumul annuel depuis le 1er janvier (YTD) ;
 *  - Activité par compartiment (Actions + Obligations) et capitalisation ;
 *  - Concentration de la liquidité (3 valeurs les plus échangées) + liens
 *    directs vers `/actions/<CODE>` sur tous les tickers ;
 *  - Climat de marché WESTBOURSE (indice de tension 0–100, volatilité BRVM-V,
 *    drawdown Composite — strictement descriptif, zéro signal d'achat/vente) ;
 *  - Tableau des prochains dividendes (fenêtre J+45, 6 prochaines échéances
 *    actives) enrichi du rendement net au cours du jour ;
 *  - Bloc « Avis officiels BRVM & publications déposées » (`boc_avis` +
 *    `publications`) avec accès direct aux PDF officiels.
 */

import { nettoyerResume } from './briefDonnees.mjs';

/* ───────────────────────── Direction artistique ───────────────────────── */

const C = {
  nuit: '#071B33',
  nuitClair: '#0E2A4A',
  turquoise: '#00AFC1',
  creme: '#F7F5F0',
  blanc: '#FFFFFF',
  or: '#C9A45C',
  texte: '#1A2433',
  second: '#667085',
  faible: '#98A2B3',
  trait: '#E4E7EC',
  hausse: '#0F7B5F',
  baisse: '#B4392C',
  hausseFond: '#D9F0E7',
  baisseFond: '#FADFDB',
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SITE = 'https://www.westbourse.com';

/* ───────────────────────── Mise en forme ───────────────────────── */

const fr = (x, d = 2) =>
  Number(x).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = (x, d = 2) => `${x >= 0 ? '+' : '−'}${fr(Math.abs(x), d)}`;
const ent = (x) => Number(x).toLocaleString('fr-FR');
export const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Montant lisible : « 3,30 Md FCFA » plutôt que 3 296 412 885. */
const fcfa = (v) => {
  const a = Math.abs(Number(v) || 0);
  if (a >= 1e9) return `${fr(v / 1e9)} Md FCFA`;
  if (a >= 1e6) return `${fr(v / 1e6, 1)} M FCFA`;
  return `${ent(Math.round(v))} FCFA`;
};

const dateCourte = (iso) => {
  if (typeof iso !== 'string' || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

const lienValeur = (code, couleur = C.nuit) =>
  `<a href="${SITE}/actions/${encodeURIComponent(code)}" style="color:${couleur};text-decoration:none;border-bottom:1px dotted ${C.faible}">${esc(code)}</a>`;

/* ───────────────────────── L'objet & le pré-en-tête ───────────────────────── */

export function sujet(m) {
  if (!m.composite) return `BRVM — séance du ${m.date_fr}`;
  const compPhares = (m.indices_phares ?? []).find((i) => i.code === 'BRVMC');
  const ytd = compPhares?.ytd_pct != null ? ` (${sg(compPhares.ytd_pct)} % en ${String(m.seance ?? '').slice(0, 4)})` : '';
  return `BRVM Composite ${sg(m.composite.variation_pct)} %${ytd} — séance du ${m.date_fr}`;
}

function preheader(m) {
  const morceaux = [];
  const brvm30 = (m.indices_phares ?? []).find((i) => i.code === 'BRVM30');
  if (brvm30?.variation_pct != null) morceaux.push(`BRVM 30 ${sg(brvm30.variation_pct)} %`);
  if (m.capitaux_fcfa) morceaux.push(`${fcfa(m.capitaux_fcfa)} actions`);
  if (m.compartiments?.obligations?.valeur_fcfa > 0) {
    morceaux.push(`${fcfa(m.compartiments.obligations.valeur_fcfa)} obligations`);
  }
  if (m.ligne_lourde && typeof m.ligne_lourde.part_pct === 'number') {
    morceaux.push(`${m.ligne_lourde.code} ${fr(m.ligne_lourde.part_pct, 1)} % des échanges`);
  }
  if ((m.dividendes_a_venir ?? []).length > 0) {
    morceaux.push(`${m.dividendes_a_venir.length} dividende${m.dividendes_a_venir.length > 1 ? 's' : ''} à venir`);
  }
  return morceaux.length ? morceaux.join(' · ') : faits(m)[0] ?? '';
}

/* ───────────────────────── Les faits, sans prose ─────────────────────────
   Chaque entrée porte SON chiffre. « L'essentiel » n'est pas un commentaire :
   c'est la séance réduite à ce qu'on peut affirmer dès l'ouverture. */

function faits(m) {
  const f = [];
  const phares = m.indices_phares ?? [];
  if (phares.length >= 2) {
    const segments = phares.map((i) => {
      const ytd = i.ytd_pct != null ? ` (${sg(i.ytd_pct)} % depuis le 1er janv.)` : '';
      return `${i.nom} ${sg(i.variation_pct ?? 0)} % à ${fr(i.valeur)} pts${i.code === 'BRVMC' ? ytd : ''}`;
    });
    f.push(`${segments.join(' · ')}.`);
  } else if (m.composite) {
    f.push(`Le BRVM Composite termine à ${fr(m.composite.valeur)} points, ${sg(m.composite.variation_pct)} % sur la séance.`);
  }

  const obl = m.compartiments?.obligations;
  if (obl && obl.valeur_fcfa != null && obl.valeur_fcfa > 0) {
    f.push(
      `${m.capitaux_estimes ? 'Environ ' : ''}${fcfa(m.capitaux_fcfa)} échangés sur les actions (${m.hausses} hausses, ${m.baisses} baisses, ${m.stables} inchangées) et ${fcfa(obl.valeur_fcfa)} sur le compartiment obligataire.`,
    );
  } else {
    f.push(
      `${m.hausses} valeurs progressent contre ${m.baisses} en baisse et ${m.stables} inchangées, pour ${m.capitaux_estimes ? 'environ ' : ''}${fcfa(m.capitaux_fcfa)} échangés.`,
    );
  }

  if (m.ligne_lourde && typeof m.ligne_lourde.part_pct === 'number') {
    const h0 = (m.meilleures5 ?? m.meilleures ?? [])[0] ?? m.plus_forte_hausse;
    const b0 = (m.pires5 ?? m.pires ?? [])[0] ?? m.plus_forte_baisse;
    const ecarts = [
      h0 ? `plus forte hausse ${h0.code} (${sg(h0.variation_pct)} %)` : null,
      b0 ? `plus forte baisse ${b0.code} (${sg(b0.variation_pct)} %)` : null,
    ].filter(Boolean);
    f.push(
      `${m.ligne_lourde.code} concentre ${fr(m.ligne_lourde.part_pct, 1)} % des capitaux actions${ecarts.length ? ` ; ${ecarts.join(', ')}` : ''}.`,
    );
  }

  const div0 = (m.dividendes_a_venir ?? [])[0];
  if (div0) {
    const echeance = div0.ex_date && !div0.deja_detache
      ? `détachement le ${dateCourte(div0.ex_date)}`
      : div0.payment_date
        ? `mise en paiement le ${dateCourte(div0.payment_date)}`
        : 'au calendrier';
    f.push(`Prochain dividende inscrit : ${div0.code} (${ent(div0.montant_net)} FCFA net, ${echeance}).`);
  }
  return f;
}

/**
 * La lecture de la séance. Elle DÉCRIT, elle n'explique pas : la seule
 * affirmation sectorielle autorisée est une mesure (combien de valeurs,
 * combien en hausse, quelle part des capitaux).
 */
function lecture(m) {
  const p = [];
  const sens = m.composite
    ? m.composite.variation_pct >= 0 ? 'en hausse' : 'en baisse'
    : m.hausses >= m.baisses ? 'majoritairement en hausse' : 'majoritairement en baisse';
  p.push(
    m.composite
      ? `Le marché termine ${sens} de ${fr(Math.abs(m.composite.variation_pct))} %, avec ${m.hausses} valeurs en progression sur ${m.valeurs} cotées.`
      : `Le marché termine ${sens}, avec ${m.hausses} valeurs en progression sur ${m.valeurs} cotées.`,
  );

  const s0 = (m.secteurs ?? [])[0];
  if (s0 && s0.secteur !== 'Non classé' && s0.part_pct >= 20) {
    p.push(
      `Le secteur « ${s0.secteur} » pèse ${fr(s0.part_pct, 1)} % des capitaux échangés : ${s0.hausses} de ses ${s0.valeurs} valeurs terminent en hausse.`,
    );
  }
  p.push(
    `L'activité actions représente ${fcfa(m.capitaux_fcfa)}${m.transactions ? `, pour ${ent(m.transactions)} transactions` : ''}.`,
  );
  p.push("Ces constats décrivent la séance. Ils n'en expliquent pas les causes.");
  return p;
}

/* ───────────────────────── Utilitaires temporels & monétaires ───────────────────────── */

const heureUtc = (iso) => {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
const jourCourt = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });

const NATURE_AG = { ordinaire: 'ordinaire', extraordinaire: 'extraordinaire', mixte: 'mixte' };
const libelleAgenda = (i) =>
  i.type === 'detachement'
    ? `Détachement du dividende de ${i.code} · ${ent(i.montant)} FCFA net par action`
    : i.type === 'paiement'
      ? `Paiement du dividende de ${i.code} · ${ent(i.montant)} FCFA net par action`
      : `Assemblée générale${NATURE_AG[i.nature] ? ` ${NATURE_AG[i.nature]}` : ''} de ${i.code}`;

const fcfaSigne = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${ent(Math.abs(Math.round(x)))} FCFA`;

/* ───────────────────────── Version texte (miroir fidèle v3) ───────────────────────── */

export function texte(m, { perso = null } = {}) {
  const l = [sujet(m), '', 'L’ESSENTIEL DE LA SÉANCE', ''];
  faits(m).forEach((f, i) => l.push(`${String(i + 1).padStart(2, '0')}. ${f}`));

  if ((m.indices_phares ?? []).length >= 2) {
    l.push('', 'INDICES OFFICIELS BRVM', '');
    m.indices_phares.forEach((idx) => {
      const ytd = idx.ytd_pct != null ? ` · 1er janv. ${sg(idx.ytd_pct)} %` : '';
      l.push(`  ${idx.nom} : ${fr(idx.valeur)} pts (${sg(idx.variation_pct ?? 0)} %${ytd})`);
    });
  }

  if (perso) {
    l.push('', 'VOTRE SÉANCE', '');
    l.push(
      `Variation du jour de vos positions en actions : ${fcfaSigne(perso.ecart)}${perso.pct != null ? ` (${sg(perso.pct)} %)` : ''}.`,
    );
    perso.lignes.slice(0, 6).forEach((x) =>
      l.push(`  ${x.code} · ${ent(x.quantite)} × ${ent(x.cours)} FCFA · ${x.variation_pct != null ? `${sg(x.variation_pct)} %` : '—'} · ${fcfaSigne(x.ecart)}`),
    );
    l.push(`Voir le portefeuille : ${SITE}/portefeuille`);
  }

  const comp = m.compartiments;
  if (comp?.obligations) {
    l.push('', 'COMPARTIMENTS ACTIONS & OBLIGATIONS', '');
    l.push(
      `  Actions (${comp.actions.lignes_cotees} cotées) : ${fcfa(comp.actions.valeur_fcfa)} (${ent(comp.actions.volume)} titres)` +
        (comp.actions.capitalisation_fcfa ? ` · Cap. ${fcfa(comp.actions.capitalisation_fcfa)}` : ''),
    );
    l.push(
      `  Obligations (${comp.obligations.lignes_cotees} lignes) : ` +
        `${comp.obligations.valeur_fcfa != null ? fcfa(comp.obligations.valeur_fcfa) : 'montant non publié'} (${ent(comp.obligations.volume)} titres)`,
    );
  }

  const h = m.meilleures5 ?? m.meilleures ?? [];
  const b = m.pires5 ?? m.pires ?? [];
  if (h.length) {
    l.push('', 'PLUS FORTES HAUSSES', '');
    h.forEach((v) => l.push(`  ${v.code} ${v.cours ? `· ${ent(v.cours)} FCFA ` : ''}· ${sg(v.variation_pct)} % · ${SITE}/actions/${v.code}`));
  }
  if (b.length) {
    l.push('', 'PLUS FORTES BAISSES', '');
    b.forEach((v) => l.push(`  ${v.code} ${v.cours ? `· ${ent(v.cours)} FCFA ` : ''}· ${sg(v.variation_pct)} % · ${SITE}/actions/${v.code}`));
  }

  if ((m.top_capitaux ?? []).length) {
    l.push('', 'CONCENTRATION DE LA LIQUIDITÉ (TOP CAPITAUX)', '');
    m.top_capitaux.forEach((t) =>
      l.push(`  ${t.code} · ${fcfa(t.capitaux_fcfa)} (${fr(t.part_pct, 1)} % du marché · ${sg(t.variation_pct ?? 0)} %)`),
    );
  }

  const jourIdx = m.intraday_indice ?? [];
  if (jourIdx.length >= 3) {
    const vals = jourIdx.map((x) => x.valeur);
    l.push('', 'LA SÉANCE, RELEVÉ PAR RELEVÉ', '');
    l.push(
      `BRVM Composite : ${jourIdx.length} relevés de ${heureUtc(jourIdx[0].t)} à ${heureUtc(jourIdx[jourIdx.length - 1].t)} UTC, entre ${fr(Math.min(...vals))} et ${fr(Math.max(...vals))} points.`,
    );
  }

  if (m.climat_marche) {
    const cl = m.climat_marche;
    const details = [
      cl.volatilite_brvmv_pct != null ? `Volatilité BRVM-V : ${fr(cl.volatilite_brvmv_pct, 1)} %` : null,
      cl.drawdown_composite_pct != null ? `Écart au sommet : ${sg(cl.drawdown_composite_pct, 1)} %` : null,
    ].filter(Boolean);
    l.push('', 'CLIMAT DE MARCHÉ WESTBOURSE (MESURE DESCRIPTIVE)', '');
    l.push(`  Indice de tension : ${fr(cl.score_100, 1)} / 100 (${cl.regime_libelle})${details.length ? ` · ${details.join(' · ')}` : ''}`);
    l.push(`  Mesure contemporaine sans signal d’achat ni de vente : ${SITE}/stress-monitor`);
  }

  if ((m.dividendes_a_venir ?? []).length) {
    l.push('', 'PROCHAINS DIVIDENDES (45 JOURS)', '');
    m.dividendes_a_venir.forEach((d) => {
      const rdt = d.rendement_net_pct != null ? ` · Rendement au cours du jour ${fr(d.rendement_net_pct)} %` : d.deja_detache ? ' · Détaché' : '';
      const ex = d.ex_date ? ` · Ex-div. ${dateCourte(d.ex_date)}` : '';
      const pay = d.payment_date ? ` · Paiement ${dateCourte(d.payment_date)}` : '';
      l.push(`  ${d.code} · ${ent(d.montant_net)} FCFA net${rdt}${ex}${pay}`);
    });
    l.push(`  Calendrier complet : ${SITE}/dividendes`);
  } else if ((m.agenda ?? []).length) {
    l.push('', 'À L’AGENDA DES PROCHAINS JOURS', '');
    m.agenda.forEach((i) => l.push(`  ${jourCourt(i.date)} · ${libelleAgenda(i)}`));
  }

  const agSeules = (m.agenda ?? []).filter((i) => i.type === 'ag');
  if ((m.dividendes_a_venir ?? []).length && agSeules.length) {
    l.push('', 'ASSEMBLÉES GÉNÉRALES À VENIR', '');
    agSeules.forEach((i) => l.push(`  ${jourCourt(i.date)} · ${libelleAgenda(i)}`));
  }

  if ((m.publications_officielles ?? []).length) {
    l.push('', 'AVIS OFFICIELS BRVM & PUBLICATIONS DÉPOSÉES', '');
    m.publications_officielles.forEach((p) => {
      l.push(`  [${p.etiquette}${p.reference ? ` · ${p.reference}` : ''}] ${p.titre}`);
      if (p.url) l.push(`    Document : ${p.url}`);
    });
  }

  l.push('', 'LECTURE DE LA SÉANCE', '', ...lecture(m));

  const phare = m.actualites?.phare;
  if (phare) {
    l.push('', 'INFORMATION DU JOUR', '', phare.titre);
    if (nettoyerResume(phare.resume)) l.push(nettoyerResume(phare.resume).slice(0, 320));
    if (phare.source_url) l.push(phare.source_url);
  }

  l.push(
    '',
    `Vidéo de la séance : ${SITE}/#seance-${m.seance}`,
    `Cote complète : ${SITE}/actions`,
    `Calendrier dividendes & AG : ${SITE}/calendrier`,
    `Mes préférences : ${SITE}/parametres/alertes`,
    '',
    'Chiffres issus de la séance officielle de la BRVM et du Bulletin officiel de la cote.',
  );
  if (m.capitaux_estimes) l.push("Capitaux estimés par cours × titres : la valeur officielle n'est pas publiée.");
  l.push('Aucun traceur d’ouverture ni de clic. Information de marché — ce brief ne constitue pas un conseil en investissement.');
  return l.join('\n');
}

/* ───────────────────────── Briques de mise en page HTML ───────────────────────── */

/** Colonne d'une rangée à deux blocs. `part` vaut 'large' (≈2/3), 'etroit' ou 'egal'. */
const colonne = (contenu, part = 'egal') => {
  const max = part === 'large' ? 356 : part === 'etroit' ? 212 : 284;
  return `<div style="display:inline-block;vertical-align:top;width:100%;max-width:${max}px;font-size:14px">${contenu}</div>`;
};

/** Une rangée : une cellule à font-size 0, des colonnes qui s'empilent seules sous 620 px. */
const rangee = (colonnes, { fond = C.creme, gap = 12 } = {}) => `
<tr><td style="padding:${gap}px ${gap}px 0;background:${fond};font-size:0;line-height:0">
  ${colonnes.join(`<div style="display:inline-block;width:${gap}px;font-size:0">&nbsp;</div>`)}
</td></tr>`;

/** Carte blanche à titre — la brique de toutes les sections. */
const carte = (titre, corps, { pad = '18px 20px', surtitre = null } = {}) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.blanc};border:1px solid ${C.trait}">
  ${
    titre
      ? `<tr><td style="padding:16px 20px 0">
          ${surtitre ? `<p style="margin:0 0 4px;font-family:${SANS};font-size:9.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${C.or}">${esc(surtitre)}</p>` : ''}
          <p style="margin:0;font-family:${SERIF};font-size:17px;font-weight:700;color:${C.nuit}">${esc(titre)}</p>
        </td></tr>`
      : ''
  }
  <tr><td style="padding:${pad}">${corps}</td></tr>
</table>`;

const kpiLigne = (label, valeur, { premier = false } = {}) => `
<tr>
  <td style="padding:${premier ? '0' : '8px'} 0 8px;${premier ? '' : 'border-top:1px solid #1D3A5C;'}font-family:${SANS};font-size:12px;color:#8AA3BF">${esc(label)}</td>
  <td style="padding:${premier ? '0' : '8px'} 0 8px 12px;${premier ? '' : 'border-top:1px solid #1D3A5C;'}font-family:${SERIF};font-size:15px;font-weight:700;color:${C.blanc};text-align:right;white-space:nowrap">${esc(valeur)}</td>
</tr>`;

/** Largeur du marché : hausses, inchangées, baisses, en une barre proportionnelle. */
function barreLargeur(m) {
  const total = (m.hausses ?? 0) + (m.baisses ?? 0) + (m.stables ?? 0);
  if (!total) return '';
  const cellule = (n, fond) =>
    n > 0 ? `<td style="width:${((n / total) * 100).toFixed(2)}%;height:8px;background:${fond};font-size:0;line-height:0">&nbsp;</td>` : '';
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px"><tr>
    ${cellule(m.hausses, '#2FBF8F')}${cellule(m.stables, '#4A5E77')}${cellule(m.baisses, '#E86A5A')}
  </tr></table>
  <p style="margin:8px 0 0;font-family:${SANS};font-size:12px;line-height:1.5;color:#9FB3C8">
    <span style="color:#5FD3A8;font-weight:600">${m.hausses} en hausse</span> · ${m.stables} inchangées · <span style="color:#FF8A7A;font-weight:600">${m.baisses} en baisse</span> sur ${m.valeurs} valeurs cotées
  </p>`;
}

/** Trio d'indices phares (Composite, BRVM 30, Prestige) avec variation séance et YTD. */
function blocTuilesIndices(m) {
  const phares = m.indices_phares ?? [];
  if (phares.length < 2) return null;
  const tuiles = phares
    .map((idx) => {
      const vJour = idx.variation_pct ?? 0;
      const hausseJour = vJour >= 0;
      const aYtd = idx.ytd_pct != null;
      const hausseYtd = (idx.ytd_pct ?? 0) >= 0;
      return `<div style="display:inline-block;vertical-align:top;width:100%;max-width:184px;font-size:13px;text-align:left">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="padding:4px">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.nuitClair};border:1px solid #1D3A5C">
              <tr><td style="padding:11px 12px">
                <p style="margin:0 0 4px;font-family:${SANS};font-size:9.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.or}">${esc(idx.nom)}</p>
                <p style="margin:0;font-family:${SERIF};font-size:19px;font-weight:700;color:${C.blanc}">${esc(fr(idx.valeur))} <span style="font-family:${SANS};font-size:10.5px;font-weight:400;color:#8FA3B8">pts</span></p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:7px;border-top:1px solid #1A3554">
                  <tr>
                    <td style="padding-top:6px;font-family:${SANS};font-size:10.5px;color:#9FB3C8">Séance</td>
                    <td style="padding-top:6px;font-family:${SANS};font-size:11.5px;font-weight:700;color:${hausseJour ? '#5FD3A8' : '#FF8A7A'};text-align:right">${esc(sg(vJour))} %</td>
                  </tr>
                  ${
                    aYtd
                      ? `<tr>
                          <td style="padding-top:3px;font-family:${SANS};font-size:10.5px;color:#9FB3C8">1er janv.</td>
                          <td style="padding-top:3px;font-family:${SANS};font-size:11px;font-weight:600;color:${hausseYtd ? C.turquoise : '#F5A396'};text-align:right">${esc(sg(idx.ytd_pct))} %</td>
                        </tr>`
                      : ''
                  }
                </table>
              </td></tr>
            </table>
          </td></tr>
        </table>
      </div>`;
    })
    .join('');

  return `<div style="font-size:0;text-align:center;margin:0 -4px 12px">${tuiles}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #1D3A5C;padding-top:10px">
    ${kpiLigne(m.capitaux_estimes ? 'Capitaux actions (estimés)' : 'Capitaux actions échangés', fcfa(m.capitaux_fcfa), { premier: true })}
    ${m.transactions != null ? kpiLigne('Transactions exécutées', ent(m.transactions)) : ''}
    ${m.ligne_lourde ? kpiLigne('Première ligne échangée', `${m.ligne_lourde.code} · ${fr(m.ligne_lourde.part_pct, 1)} %`) : ''}
  </table>`;
}

/** Courbe du jour du Composite, en cellules : relevés réels (0256). Absente sous trois relevés. */
function courbeJour(m) {
  const p = m.intraday_indice ?? [];
  if (p.length < 3) return null;
  const vals = p.map((x) => x.valeur);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const amp = max - min || 1;
  const barres = p
    .map(
      (x, i) =>
        `<td valign="bottom" style="padding:0 1px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr><td style="height:${8 + Math.round(((x.valeur - min) / amp) * 52)}px;background:${i === p.length - 1 ? C.nuit : C.turquoise};font-size:0;line-height:0">&nbsp;</td></tr></table></td>`,
    )
    .join('');
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr style="height:60px">${barres}</tr>
  </table>
  <p style="margin:9px 0 0;font-family:${SANS};font-size:10.5px;line-height:1.55;color:${C.faible}">
    ${p.length} relevés de la collecte, de ${heureUtc(p[0].t)} à ${heureUtc(p[p.length - 1].t)} UTC ; de ${esc(fr(min))} à ${esc(fr(max))} points.
  </p>`;
}

/** Courbe de l'indice sur 20 séances en cellules HTML. */
function courbeIndice(m) {
  const h = m.historique_indice ?? [];
  if (h.length < 5) {
    return `<p style="margin:0;font-family:${SANS};font-size:12.5px;line-height:1.6;color:${C.faible}">Historique insuffisant pour tracer une évolution.</p>`;
  }
  const vals = h.map((p) => p.valeur);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const amp = max - min || 1;
  const barres = h
    .map(
      (p, i) =>
        `<td valign="bottom" style="padding:0 1px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr><td style="height:${8 + Math.round(((p.valeur - min) / amp) * 52)}px;background:${i === h.length - 1 ? C.nuit : C.turquoise};font-size:0;line-height:0">&nbsp;</td></tr></table></td>`,
    )
    .join('');
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr style="height:60px">${barres}</tr>
  </table>
  <p style="margin:9px 0 0;font-family:${SANS};font-size:10.5px;line-height:1.55;color:${C.faible}">
    ${h.length} dernières séances, de ${esc(fr(min))} à ${esc(fr(max))} points.
  </p>`;
}

/** Votre séance : variation du jour de VOS positions (calculée à l'envoi, jamais stockée). */
function blocVotreSeance(perso) {
  if (!perso) return '';
  const teinte = perso.ecart > 0 ? C.hausse : perso.ecart < 0 ? C.baisse : C.second;
  const lignes = perso.lignes.slice(0, 6);
  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'Votre séance',
    `<p style="margin:0;font-family:${SERIF};font-size:26px;font-weight:700;color:${teinte};line-height:1.15">${esc(fcfaSigne(perso.ecart))}${perso.pct != null ? `<span style="font-family:${SANS};font-size:14px;font-weight:600"> &nbsp;${esc(sg(perso.pct))} %</span>` : ''}</p>
     <p style="margin:4px 0 14px;font-family:${SANS};font-size:12px;color:${C.faible}">Variation du jour de vos positions en actions · valeur au cours de clôture : ${esc(ent(perso.valeur))} FCFA</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
       ${lignes
         .map(
           (l) => `<tr>
         <td style="padding:7px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte}">${lienValeur(l.code)}</td>
         <td style="padding:7px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;color:${C.second};text-align:right;white-space:nowrap">${esc(ent(l.quantite))} × ${esc(ent(l.cours))}</td>
         <td style="padding:7px 0 7px 10px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;color:${l.variation_pct > 0 ? C.hausse : l.variation_pct < 0 ? C.baisse : C.second};text-align:right;white-space:nowrap">${l.variation_pct != null ? `${esc(sg(l.variation_pct))} %` : '—'}</td>
         <td style="padding:7px 0 7px 10px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte};text-align:right;white-space:nowrap">${esc(fcfaSigne(l.ecart))}</td>
       </tr>`,
         )
         .join('')}
     </table>
     <p style="margin:11px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.faible}">Positions de votre portefeuille WESTBOURSE, comparées à la clôture précédente. Liquidités exclues.${perso.sansCours ? ` ${perso.sansCours} valeur${perso.sansCours > 1 ? 's' : ''} sans cours de séance, non comptée${perso.sansCours > 1 ? 's' : ''}.` : ''}${perso.lignes.length > lignes.length ? ` ${perso.lignes.length - lignes.length} autre${perso.lignes.length - lignes.length > 1 ? 's' : ''} ligne${perso.lignes.length - lignes.length > 1 ? 's' : ''} dans votre portefeuille.` : ''} <a href="${SITE}/portefeuille" style="color:${C.nuit};font-weight:600">Voir le portefeuille →</a></p>`,
    { surtitre: 'Portefeuille personnel' },
  )}</td></tr>`;
}

/** Compartiment Actions vs Obligations + Capitalisation actions (si disponible). */
function blocCompartiments(m) {
  const comp = m.compartiments;
  if (!comp?.obligations && !comp?.actions?.capitalisation_fcfa) return '';
  const act = comp.actions;
  const obl = comp.obligations;
  const totalVal = obl && obl.valeur_fcfa != null ? act.valeur_fcfa + obl.valeur_fcfa : null;
  const totalVol = obl ? act.volume + obl.volume : act.volume;

  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'Activité par compartiment',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible}">Compartiment</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Titres échangés</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Capitaux</td>
      </tr>
      <tr>
        <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte}">Actions (${ent(act.lignes_cotees)} cotées)</td>
        <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;color:${C.second};text-align:right;white-space:nowrap">${ent(act.volume)}</td>
        <td style="padding:8px 0 8px 10px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:700;color:${C.nuit};text-align:right;white-space:nowrap">${esc(fcfa(act.valeur_fcfa))}${act.valeur_estimee ? ' *' : ''}</td>
      </tr>
      ${
        obl
          ? `<tr>
              <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte}">Obligations (${ent(obl.lignes_cotees)} lignes${obl.lignes_actives ? `, ${ent(obl.lignes_actives)} actives` : ''})</td>
              <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;color:${C.second};text-align:right;white-space:nowrap">${ent(obl.volume)}</td>
              <td style="padding:8px 0 8px 10px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:700;color:${C.nuit};text-align:right;white-space:nowrap">${obl.valeur_fcfa != null ? esc(fcfa(obl.valeur_fcfa)) : '—'}</td>
            </tr>`
          : ''
      }
      ${
        totalVal != null
          ? `<tr style="background:${C.creme}">
              <td style="padding:8px 6px;border-top:1px solid ${C.nuit};font-family:${SANS};font-size:12px;font-weight:700;color:${C.nuit}">Total marché</td>
              <td style="padding:8px 0;border-top:1px solid ${C.nuit};font-family:${SANS};font-size:12px;font-weight:600;color:${C.nuit};text-align:right;white-space:nowrap">${ent(totalVol)}</td>
              <td style="padding:8px 6px 8px 10px;border-top:1px solid ${C.nuit};font-family:${SANS};font-size:12.5px;font-weight:700;color:${C.nuit};text-align:right;white-space:nowrap">${esc(fcfa(totalVal))}</td>
            </tr>`
          : ''
      }
    </table>
    ${act.capitalisation_fcfa ? `<p style="margin:10px 0 0;font-family:${SANS};font-size:11.5px;color:${C.second}">Capitalisation flottante/globale du compartiment actions : <strong style="color:${C.nuit}">${esc(fcfa(act.capitalisation_fcfa))}</strong>.</p>` : ''}`,
    { surtitre: 'Actions & obligations' },
  )}</td></tr>`;
}

/** Une ligne de palmarès : valeur cliquable, cours, variation, barre d'amplitude. */
function ligneMouvement(v, max, hausse) {
  const largeur = max > 0 ? Math.max(10, Math.round((Math.abs(v.variation_pct) / max) * 100)) : 0;
  const teinte = hausse ? C.hausse : C.baisse;
  const fond = hausse ? C.hausseFond : C.baisseFond;
  return `
  <tr>
    <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte}">${lienValeur(v.code)}</td>
    <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;color:${C.second};text-align:right;white-space:nowrap">${v.cours != null ? ent(v.cours) : '—'}</td>
    <td style="padding:8px 0 8px 10px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:600;color:${teinte};text-align:right;white-space:nowrap">${esc(sg(v.variation_pct))} %</td>
    <td style="padding:8px 0 8px 8px;border-top:1px solid ${C.trait};width:48px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:48px"><tr>
        <td style="height:6px;width:${largeur}%;background:${teinte};font-size:0;line-height:0">&nbsp;</td>
        <td style="height:6px;background:${fond};font-size:0;line-height:0">&nbsp;</td>
      </tr></table>
    </td>
  </tr>`;
}

const tableauMouvements = (liste, max, hausse) =>
  liste.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible}">Valeur</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Cours</td>
        <td colspan="2" style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Variation</td>
      </tr>
      ${liste.map((v) => ligneMouvement(v, max, hausse)).join('')}
    </table>`
    : `<p style="margin:0;font-family:${SANS};font-size:12.5px;color:${C.faible}">Aucune valeur dans ce sens sur la séance.</p>`;

/** Top 3 des valeurs ayant concentré le plus de capitaux sur la séance. */
function blocTopCapitaux(m) {
  const top = m.top_capitaux ?? [];
  if (!top.length) return '';
  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'Les 3 valeurs les plus échangées',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${top
        .map(
          (t, i) => `<tr>
        <td style="padding:7px 0;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.texte}">
          ${lienValeur(t.code)}${t.designation && t.designation !== t.code ? `<span style="font-weight:400;color:${C.second};font-size:12px"> · ${esc(t.designation)}</span>` : ''}
        </td>
        <td style="padding:7px 0 7px 8px;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:12px;color:${(t.variation_pct ?? 0) > 0 ? C.hausse : (t.variation_pct ?? 0) < 0 ? C.baisse : C.second};font-weight:600;text-align:right;white-space:nowrap">${t.variation_pct != null ? `${esc(sg(t.variation_pct))} %` : '—'}</td>
        <td style="padding:7px 0 7px 12px;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:12.5px;font-weight:700;color:${C.nuit};text-align:right;white-space:nowrap">${esc(fcfa(t.capitaux_fcfa))}</td>
        <td style="padding:7px 0 7px 10px;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:11.5px;color:${C.faible};text-align:right;white-space:nowrap">${esc(fr(t.part_pct, 1))} %</td>
      </tr>`,
        )
        .join('')}
    </table>`,
    { surtitre: 'Concentration de la liquidité' },
  )}</td></tr>`;
}

/** Climat de marché contemporain (0–100, strictement descriptif, zéro signal d'achat). */
function blocClimatMarche(m) {
  const cl = m.climat_marche;
  if (!cl) return '';
  const pct = Math.min(100, Math.max(4, Math.round(cl.score_100)));
  const teinteJauge = cl.score_100 >= 75 ? C.baisse : cl.score_100 >= 50 ? C.or : C.turquoise;
  const metriques = [
    cl.volatilite_brvmv_pct != null ? `Volatilité BRVM-V : <strong style="color:${C.nuit}">${esc(fr(cl.volatilite_brvmv_pct, 1))} %</strong>` : null,
    cl.drawdown_composite_pct != null ? `Écart au sommet : <strong style="color:${C.nuit}">${esc(sg(cl.drawdown_composite_pct, 1))} %</strong>` : null,
  ].filter(Boolean);

  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'Climat de marché WESTBOURSE',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="middle">
          <span style="font-family:${SERIF};font-size:24px;font-weight:700;color:${C.nuit}">${esc(fr(cl.score_100, 1))}</span>
          <span style="font-family:${SANS};font-size:12px;color:${C.faible}"> / 100 · </span>
          <span style="font-family:${SANS};font-size:12.5px;font-weight:700;color:${teinteJauge}">${esc(cl.regime_libelle)}</span>
        </td>
        ${
          metriques.length
            ? `<td valign="middle" align="right" style="font-family:${SANS};font-size:11.5px;color:${C.second}">${metriques.join(' &nbsp;·&nbsp; ')}</td>`
            : ''
        }
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;background:#EAE6DC">
      <tr>
        <td style="width:${pct}%;height:7px;background:${teinteJauge};font-size:0;line-height:0">&nbsp;</td>
        <td style="height:7px;font-size:0;line-height:0">&nbsp;</td>
      </tr>
    </table>
    <p style="margin:10px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.faible}">Thermomètre descriptif contemporain (drawdown, largeur baissière, volatilité réalisée, diffusion sectorielle, volumes). Aucun signal d’achat ni de vente. <a href="${SITE}/stress-monitor" style="color:${C.nuit};font-weight:600">Explorer l’historique 2007–2026 →</a></p>`,
    { surtitre: 'Tension du marché (0–100)' },
  )}</td></tr>`;
}

/** Calendrier des prochains dividendes (J+45, avec rendement net au cours du jour) + AG à venir. */
function blocDividendesEtAgenda(m) {
  const divs = m.dividendes_a_venir ?? [];
  const ags = (m.agenda ?? []).filter((i) => i.type === 'ag');

  if (divs.length) {
    const tableDivs = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible}">Valeur</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Div. net</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Rend. jour</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Ex-div.</td>
        <td style="padding-bottom:6px;font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.faible};text-align:right">Paiement</td>
      </tr>
      ${divs
        .map(
          (d) => `<tr>
        <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12.5px;font-weight:700;color:${C.nuit}">
          ${lienValeur(d.code)}
          ${d.avis_brvm ? `<span style="display:block;font-size:10px;font-weight:400;color:${C.faible}">${esc(d.avis_brvm)}</span>` : ''}
        </td>
        <td style="padding:8px 0;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;font-weight:600;color:${C.texte};text-align:right;white-space:nowrap">${ent(d.montant_net)} FCFA</td>
        <td style="padding:8px 0 8px 8px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:12px;font-weight:700;color:${d.rendement_net_pct != null ? C.hausse : C.faible};text-align:right;white-space:nowrap">${d.rendement_net_pct != null ? `${esc(fr(d.rendement_net_pct))} %` : d.deja_detache ? 'Détaché' : '—'}</td>
        <td style="padding:8px 0 8px 8px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:11.5px;color:${C.second};text-align:right;white-space:nowrap">${dateCourte(d.ex_date)}</td>
        <td style="padding:8px 0 8px 8px;border-top:1px solid ${C.trait};font-family:${SANS};font-size:11.5px;color:${C.second};text-align:right;white-space:nowrap">${dateCourte(d.payment_date)}</td>
      </tr>`,
        )
        .join('')}
    </table>`;

    const sousBlocAg = ags.length
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;border-top:1px solid ${C.trait}">
          ${ags
            .map(
              (i) => `<tr>
            <td valign="top" style="padding:8px 12px 0 0;font-family:${SERIF};font-size:13px;font-weight:700;color:${C.nuit};white-space:nowrap">${esc(jourCourt(i.date))}</td>
            <td style="padding:8px 0 0;font-family:${SANS};font-size:12.5px;color:${C.texte}">${esc(libelleAgenda(i))}</td>
          </tr>`,
            )
            .join('')}
        </table>`
      : '';

    return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
      'Prochains dividendes & assemblées (45 jours)',
      `${tableDivs}${sousBlocAg}
       <p style="margin:10px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.faible}">Seules les échéances à venir sont retenues. Rendement net calculé sur le cours de clôture du ${esc(m.date_fr)} tant que le titre cote dividende attaché. Un détachement réduit mécaniquement le cours du montant détaché. <a href="${SITE}/dividendes" style="color:${C.nuit};font-weight:600">Calendrier complet →</a></p>`,
      { surtitre: 'Calendrier officiel BRVM' },
    )}</td></tr>`;
  }

  /* Repli v2 si aucun dividende J+45 n'est fourni mais que `m.agenda` existe. */
  const a = m.agenda ?? [];
  if (!a.length) return '';
  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'À l’agenda des prochains jours',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${a
        .map(
          (i, k) => `<tr>
        <td valign="top" style="padding:8px 14px 8px 0;${k ? `border-top:1px solid ${C.trait};` : ''}font-family:${SERIF};font-size:13.5px;font-weight:700;color:${C.nuit};white-space:nowrap">${esc(jourCourt(i.date))}</td>
        <td style="padding:8px 0;${k ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:13px;line-height:1.5;color:${C.texte}">${esc(libelleAgenda(i))}</td>
      </tr>`,
        )
        .join('')}
    </table>
    <p style="margin:10px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.faible}">Dates du calendrier officiel et du Bulletin officiel de la cote.</p>`,
  )}</td></tr>`;
}

/** Avis officiels BRVM (`boc_avis`) et publications déposées (`publications`) avec accès direct PDF. */
function blocPublicationsOfficielles(m) {
  const pubs = m.publications_officielles ?? [];
  if (!pubs.length) return '';
  return `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
    'Avis officiels BRVM & publications déposées',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${pubs
        .map((p, i) => {
          const cible = p.url || (p.code ? `${SITE}/actions/${encodeURIComponent(p.code)}` : `${SITE}/actualites`);
          const libelleBouton = p.a_document_direct ? 'Télécharger / ouvrir le document →' : 'Voir la fiche sur WESTBOURSE →';
          return `<tr>
            <td style="padding:${i ? '13px' : '0'} 0 ${i === pubs.length - 1 ? '0' : '13px'};${i ? `border-top:1px solid ${C.trait};` : ''}">
              <p style="margin:0 0 6px">
                <span style="display:inline-block;padding:2px 8px;background:${C.creme};border:1px solid ${C.trait};font-family:${SANS};font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${C.nuit}">${esc(p.etiquette)}</span>
                ${p.reference ? `<span style="font-family:${SANS};font-size:11px;color:${C.faible};margin-left:6px">${esc(p.reference)}</span>` : ''}
                <span style="font-family:${SANS};font-size:11px;color:${C.faible};margin-left:6px">· ${dateCourte(p.date)}</span>
              </p>
              <p style="margin:0 0 9px;font-family:${SERIF};font-size:15px;line-height:1.4;font-weight:700;color:${C.nuit}">${esc(p.titre)}</p>
              <a href="${esc(cible)}" style="display:inline-block;padding:6px 13px;background:${p.a_document_direct ? C.nuit : C.creme};border:1px solid ${p.a_document_direct ? C.nuit : C.trait};font-family:${SANS};font-size:11.5px;font-weight:600;color:${p.a_document_direct ? C.blanc : C.nuit};text-decoration:none;border-radius:3px">${libelleBouton}</a>
            </td>
          </tr>`;
        })
        .join('')}
    </table>`,
    { surtitre: 'Documents réglementaires' },
  )}</td></tr>`;
}

/* ───────────────────────── Le corps HTML ───────────────────────── */

/**
 * @param m        la fiche de séance (`seance.json`)
 * @param options  `avertissement` : bandeau placé AVANT le brief (envoi unique
 *                 de découverte uniquement) ; `perso` : variation du jour du
 *                 portefeuille de l'abonné calculée à l'envoi, jamais stockée.
 */
export function html(m, { avertissement = null, perso = null } = {}) {
  const hausses = m.meilleures5 ?? m.meilleures ?? [];
  const baisses = m.pires5 ?? m.pires ?? [];
  const maxH = Math.max(...hausses.map((v) => Math.abs(v.variation_pct)), 0);
  const maxB = Math.max(...baisses.map((v) => Math.abs(v.variation_pct)), 0);
  const phare = m.actualites?.phare ?? null;
  const autres = m.actualites?.autres ?? [];
  const vert = !m.composite || m.composite.variation_pct >= 0;
  const listeFaits = faits(m);

  /* ── Bandeau KPI sombre : Trio d'indices v3 ou repli v2 sur Composite seul ── */
  const trioIndices = blocTuilesIndices(m);
  const contenuBandeau = trioIndices ?? `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="top" width="188" style="padding-right:16px;border-right:1px solid #1D3A5C">
        <p style="margin:0 0 6px;font-family:${SERIF};font-size:16px;font-weight:700;color:${C.blanc}">BRVM Composite</p>
        ${
          m.composite
            ? `<p style="margin:0;font-family:${SANS};font-size:36px;line-height:1.05;font-weight:700;color:${vert ? C.turquoise : '#FF8A7A'}">${esc(sg(m.composite.variation_pct))} %</p>
               <p style="margin:5px 0 0;font-family:${SANS};font-size:13px;color:#9FB3C8">à ${esc(fr(m.composite.valeur))} pts</p>`
            : `<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:#9FB3C8">Indice non disponible pour cette séance.</p>`
        }
      </td>
      <td valign="top" style="padding-left:18px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${kpiLigne(m.capitaux_estimes ? 'Capitaux échangés (estimés)' : 'Capitaux échangés', fcfa(m.capitaux_fcfa), { premier: true })}
          ${m.transactions != null ? kpiLigne('Transactions', ent(m.transactions)) : ''}
          ${m.ligne_lourde ? kpiLigne('Premier échangé', `${m.ligne_lourde.code} · ${fr(m.ligne_lourde.part_pct, 1)} %`) : ''}
        </table>
      </td>
    </tr></table>`;

  const bandeau = `
  <tr><td style="padding:14px 12px 0;background:${C.creme}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.nuit}">
      <tr><td style="padding:20px">
        ${contenuBandeau}
        ${barreLargeur(m)}
      </td></tr>
    </table>
  </td></tr>`;

  /* ── Information phare éditoriale (affichée seulement lorsqu'un article réel existe) ── */
  const blocActus = phare
    ? rangee([
        colonne(
          carte(
            'Information phare du jour',
            `${phare.secteur ? `<p style="margin:0 0 8px"><span style="display:inline-block;padding:3px 9px;background:${C.creme};border:1px solid ${C.trait};font-family:${SANS};font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:${C.second}">${esc(phare.secteur)}</span></p>` : ''}
             <p style="margin:0 0 9px;font-family:${SERIF};font-size:18px;line-height:1.35;font-weight:700;color:${C.nuit}">${esc(phare.titre)}</p>
             ${nettoyerResume(phare.resume) ? `<p style="margin:0 0 13px;font-family:${SANS};font-size:13px;line-height:1.65;color:${C.second}">${esc(nettoyerResume(phare.resume).slice(0, 260))}</p>` : ''}
             ${phare.source_url ? `<p style="margin:0"><a href="${esc(phare.source_url)}" style="font-family:${SANS};font-size:12.5px;font-weight:600;color:${C.nuit};text-decoration:none;border-bottom:2px solid ${C.turquoise};padding-bottom:1px">Lire l’analyse complète →</a></p>` : ''}`,
          ),
          autres.length ? 'large' : 'egal',
        ),
        ...(autres.length
          ? [
              colonne(
                carte(
                  'Autres actualités',
                  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    ${autres
                      .map(
                        (n, i) => `<tr><td style="padding:${i === 0 ? '0' : '10px'} 0 10px;${i === 0 ? '' : `border-top:1px solid ${C.trait};`}">
                        ${n.secteur ? `<p style="margin:0 0 4px;font-family:${SANS};font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:${C.or}">${esc(n.secteur)}</p>` : ''}
                        <p style="margin:0;font-family:${SANS};font-size:12.5px;line-height:1.5;color:${C.texte}">${n.source_url ? `<a href="${esc(n.source_url)}" style="color:${C.texte};text-decoration:none">${esc(n.titre)}</a>` : esc(n.titre)}</p>
                      </td></tr>`,
                      )
                      .join('')}
                  </table>`,
                ),
                'etroit',
              ),
            ]
          : []),
      ])
    : '';

  /* ── Courbes intraday et 20 séances ── */
  const jour = courbeJour(m);
  const pleineLargeur = (titre, corps) => `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(titre, corps)}</td></tr>`;
  const blocCourbes = jour
    ? rangee([
        colonne(carte('La séance, relevé par relevé', jour)),
        colonne(carte('Les 20 dernières séances', courbeIndice(m))),
      ])
    : pleineLargeur('Les 20 dernières séances du BRVM Composite', courbeIndice(m));

  /* ── Secteurs : une MESURE, jamais une explication ── */
  const secteurs = (m.secteurs ?? []).filter((s) => s.part_pct >= 1).slice(0, 4);
  const blocSecteurs = secteurs.length
    ? `<tr><td style="padding:12px 12px 0;background:${C.creme}">${carte(
        'Où se sont traités les capitaux',
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${secteurs
          .map(
            (s, i) => `<tr>
          <td style="padding:7px 0;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:12.5px;color:${C.texte}">${esc(s.secteur)}<span style="color:${C.faible}"> — ${s.hausses} de ${s.valeurs} valeurs en hausse</span></td>
          <td style="padding:7px 0;${i ? `border-top:1px solid ${C.trait};` : ''}font-family:${SANS};font-size:13px;font-weight:600;color:${C.nuit};text-align:right;white-space:nowrap">${esc(fr(s.part_pct, 1))} %</td>
        </tr>`,
          )
          .join('')}
      </table>
      <p style="margin:11px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.faible}">Part de chaque secteur dans les capitaux échangés. Cette répartition décrit <em>où</em> l’argent s’est traité ; elle n’explique pas le mouvement de l’indice.</p>`,
      )}</td></tr>`
    : '';

  return `
<div style="margin:0;padding:0;background:${C.creme}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader(m))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.creme};padding:20px 10px">
<tr><td align="center">
<table role="presentation" width="620" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;width:100%;background:${C.creme}">

  ${
    avertissement
      ? `<tr><td style="padding:0 0 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFF8E8;border:1px solid ${C.or}">
      <tr><td style="padding:14px 18px">
        <p style="margin:0;font-family:${SANS};font-size:12.5px;line-height:1.65;color:#6B5424">${avertissement}</p>
      </td></tr>
    </table>
  </td></tr>`
      : ''
  }

  <!-- ══ En-tête ══ -->
  <tr><td style="padding:18px 20px;background:${C.blanc};border:1px solid ${C.trait};border-bottom:none">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="font-family:${SERIF};font-size:22px;font-weight:700;letter-spacing:.04em;color:${C.nuit}">WESTBOURSE<span style="display:block;font-family:${SANS};font-size:8.5px;font-weight:600;letter-spacing:.22em;color:${C.or};padding-top:3px">INFORMER · ANALYSER · ÉCLAIRER</span></td>
      <td style="text-align:right;font-family:${SANS};font-size:11px;line-height:1.5;color:${C.faible};border-left:1px solid ${C.trait};padding-left:16px;width:160px">Bourse régionale<br>des valeurs mobilières</td>
    </tr></table>
  </td></tr>

  <!-- ══ Hero éditorial + Synthèse exécutive en 4 repères ══ -->
  <tr><td style="padding:24px 20px 22px;background:${C.blanc};border:1px solid ${C.trait};border-top:none">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:10px"><tr>
      <td style="width:26px;height:2px;background:${C.or};font-size:0;line-height:0">&nbsp;</td>
      <td style="padding-left:10px;font-family:${SANS};font-size:12px;font-weight:600;color:${C.second}">Brief quotidien de clôture</td>
    </tr></table>
    <p style="margin:0 0 14px;font-family:${SERIF};font-size:33px;line-height:1.12;font-weight:700;color:${C.nuit}">Séance du<br>${esc(m.date_fr)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.creme};border-left:3px solid ${C.or}">
      <tr><td style="padding:12px 14px">
        <p style="margin:0 0 7px;font-family:${SANS};font-size:9.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${C.nuit}">L’essentiel de la séance</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${listeFaits
            .map(
              (f, i) => `<tr>
            <td width="24" valign="top" style="padding:4px 0;font-family:${SERIF};font-size:12.5px;font-weight:700;color:${C.or}">${String(i + 1).padStart(2, '0')}</td>
            <td style="padding:4px 0;font-family:${SANS};font-size:12.5px;line-height:1.55;color:${C.texte}">${esc(f)}</td>
          </tr>`,
            )
            .join('')}
        </table>
      </td></tr>
    </table>
  </td></tr>

  ${bandeau}

  ${blocVotreSeance(perso)}

  ${blocCompartiments(m)}

  ${rangee([
    colonne(carte('Les plus fortes hausses', tableauMouvements(hausses, maxH, true))),
    colonne(carte('Les plus fortes baisses', tableauMouvements(baisses, maxB, false))),
  ])}

  ${blocTopCapitaux(m)}

  ${blocCourbes}

  ${blocClimatMarche(m)}

  ${blocDividendesEtAgenda(m)}

  ${blocPublicationsOfficielles(m)}

  ${blocActus}

  ${blocSecteurs}

  <!-- ══ Lecture de la séance ══ -->
  <tr><td style="padding:12px 12px 14px;background:${C.creme}">${carte(
    'Lecture de la séance',
    lecture(m)
      .map(
        (p, i, t) =>
          `<p style="margin:0 0 ${i === t.length - 1 ? '0' : '8px'};font-family:${SANS};font-size:13px;line-height:1.7;color:${i === t.length - 1 ? C.faible : C.texte}">${esc(p)}</p>`,
      )
      .join(''),
  )}</td></tr>

  <!-- ══ Barre de pied ══ -->
  <tr><td style="padding:0 12px 20px;background:${C.creme}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.nuit}">
      <tr><td style="padding:20px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" style="font-family:${SERIF};font-size:15px;font-weight:700;letter-spacing:.04em;color:${C.blanc}">WESTBOURSE<span style="display:block;font-family:${SANS};font-size:8px;font-weight:600;letter-spacing:.16em;color:#6F869E;padding-top:3px">L’ACTUALITÉ DES MARCHÉS AFRICAINS · ZÉRO TRACEUR</span></td>
          <td valign="middle" align="right">
            <a href="${SITE}/#seance-${esc(m.seance)}" style="display:inline-block;margin:4px 0;padding:11px 20px;background:${C.turquoise};border-radius:22px;font-family:${SANS};font-size:13px;font-weight:600;color:${C.nuit};text-decoration:none">Voir la vidéo de la séance</a>
            <a href="${SITE}/actions" style="display:inline-block;margin:4px 0 4px 6px;padding:10px 18px;border:1px solid ${C.turquoise};border-radius:22px;font-family:${SANS};font-size:13px;font-weight:600;color:${C.turquoise};text-decoration:none">Cote complète</a>
          </td>
        </tr></table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;border-top:1px solid #1D3A5C"><tr><td style="padding-top:13px">
          <p style="margin:0 0 7px;font-family:${SANS};font-size:11px">
            <a href="${SITE}/societes" style="color:${C.turquoise};text-decoration:none">Sociétés</a><span style="color:#3E5875"> · </span><a href="${SITE}/dividendes" style="color:${C.turquoise};text-decoration:none">Dividendes</a><span style="color:#3E5875"> · </span><a href="${SITE}/stress-monitor" style="color:${C.turquoise};text-decoration:none">Tension marché</a><span style="color:#3E5875"> · </span><a href="${SITE}/parametres/alertes" style="color:${C.turquoise};text-decoration:none">Mes préférences</a>
          </p>
          <p style="margin:0;font-family:${SANS};font-size:10.5px;line-height:1.6;color:#6F869E">Chiffres issus de la séance officielle de la BRVM et du Bulletin officiel de la cote.${m.capitaux_estimes ? ' * Capitaux actions estimés par cours × titres.' : ''} Information de marché — <strong style="color:#8FA3B8">ceci n’est pas un conseil en investissement</strong>.</p>
        </td></tr></table>
      </td></tr>
    </table>
  </td></tr>

</table>
</td></tr>
</table>
</div>`;
}
