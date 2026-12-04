/**
 * Données du brief de clôture — fonctions PURES, testées (briefDonnees.test.mjs).
 *
 * `genere.mjs` les applique UNE fois pour figer `seance.json` (la même lecture
 * que la vidéo) ; `brief.mjs` et `brief-envoi.mjs` ne font que lire le
 * résultat. Aucune n'interroge la base : une seconde lecture serait une
 * seconde chance de se contredire (la voix qui annonçait 31 hausses quand
 * l'écran en montrait 18).
 */

const nombre = (v) => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/* ── Actualités : un résumé qui n'en est pas un ne s'affiche pas ───────────
   Constaté le 28/09/2026 : la « phare » affichait « Ce contenu est réservé
   aux membres. Visitez le site et connectez-vous… » — le texte d'un mur
   payant récupéré à la place du résumé. */
const MUR_PAYANT = /réservé aux (membres|abonnés)|connectez-vous|adhérez|abonnez-vous|lire la suite|contenu (premium|réservé)|subscribe to read/i;

export function nettoyerResume(resume) {
  const t = String(resume ?? '').replace(/\s+/g, ' ').trim();
  if (t.length < 40 || MUR_PAYANT.test(t)) return null;
  return t;
}

/* ── Clôture de la veille ──────────────────────────────────────────────── */

/** `cours_precedent` quand la base le donne, sinon déduit de la variation publiée. */
export function precedentDe(a) {
  const cp = nombre(a.cours_precedent);
  if (cp != null && cp > 0) return cp;
  const c = nombre(a.cours_jour);
  const v = nombre(a.variation_pct);
  if (c == null || v == null || v <= -100) return null;
  return Math.round((c / (1 + v / 100)) * 100) / 100;
}

/** Cours de la séance pour toutes les valeurs : ce dont a besoin « Votre séance ». */
export function coursSeance(actions) {
  return (actions ?? [])
    .filter((a) => nombre(a.cours_jour) != null && nombre(a.cours_jour) > 0)
    .map((a) => ({
      code: a.code,
      cours: nombre(a.cours_jour),
      variation_pct: nombre(a.variation_pct),
      precedent: precedentDe(a),
    }));
}

/* ── Courbe du jour de l'indice ────────────────────────────────────────────
   Relevés réels de la collecte (brvm_indices_snapshots, migration 0256).
   Les relevés pris après la séance qui répètent la dernière valeur sont
   écartés ; aucun point n'est ajouté entre deux relevés. */
export function pointsIntraday(releves, finSeanceUtc = 16) {
  const tries = (releves ?? [])
    .map((r) => ({ t: r.captured_at, ms: Date.parse(r.captured_at), valeur: nombre(r.valeur) }))
    .filter((p) => Number.isFinite(p.ms) && p.valeur != null && p.valeur > 0)
    .sort((a, b) => a.ms - b.ms);
  const points = [];
  for (const p of tries) {
    const dernier = points[points.length - 1];
    if (dernier && dernier.ms === p.ms) continue;
    if (dernier && new Date(p.ms).getUTCHours() >= finSeanceUtc && dernier.valeur === p.valeur) continue;
    points.push(p);
  }
  return points.map(({ t, valeur }) => ({ t, valeur }));
}

/* ── À l'agenda ─────────────────────────────────────────────────────────────
   Les jours qui suivent la séance : détachements et paiements de dividendes,
   assemblées générales. Seules les lignes fiables entrent :
   - dividende : montant > 0 ET exercice connu (les lignes à 0 ou sans
     exercice sont écartées, comme le fait l'agent — CLAUDE.md, audit du
     2026-09-08) ; le montant est NET (base de la table) ;
   - assemblée : listée par le DERNIER bulletin lu (sinon retirée ou reportée). */
const plusJours = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function construireAgenda({ seance, dividendes = [], assemblees = [], dernierBulletin = null, jours = 7, max = 6 }) {
  const fin = plusJours(seance, jours);
  const dans = (d) => typeof d === 'string' && d > seance && d <= fin;
  const items = [];
  for (const d of dividendes ?? []) {
    const montant = nombre(d.montant);
    if (!d.code || montant == null || montant <= 0 || d.exercice == null) continue;
    if (dans(d.ex_date)) items.push({ date: d.ex_date, type: 'detachement', code: d.code, montant });
    if (dans(d.payment_date)) items.push({ date: d.payment_date, type: 'paiement', code: d.code, montant });
  }
  for (const a of assemblees ?? []) {
    if (!a.code || !dans(a.date_ag)) continue;
    if (dernierBulletin && a.dernier_bulletin !== dernierBulletin) continue;
    items.push({ date: a.date_ag, type: 'ag', code: a.code, nature: a.nature_cle ?? null });
  }
  const vus = new Set();
  const ordre = { detachement: 0, paiement: 1, ag: 2 };
  return items
    .filter((i) => {
      const k = `${i.type}|${i.code}|${i.date}`;
      if (vus.has(k)) return false;
      vus.add(k);
      return true;
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : ordre[a.type] - ordre[b.type] || a.code.localeCompare(b.code)))
    .slice(0, max);
}

/* ── Votre séance (personnel, jamais stocké) ───────────────────────────────
   Variation du jour des positions EN ACTIONS (liquidités exclues), au cours
   de clôture, contre la clôture de la veille. Une valeur sans cours ou sans
   veille connus est comptée à part, jamais estimée. */
export function votreSeance(positions, m) {
  const cours = new Map((m?.cours_seance ?? []).map((c) => [c.code, c]));
  const parCode = new Map();
  for (const p of positions ?? []) {
    const q = nombre(p.quantite);
    if (!p.code || p.code === 'LIQUIDITES' || q == null || q <= 0) continue;
    parCode.set(p.code, (parCode.get(p.code) ?? 0) + q);
  }
  const lignes = [];
  let ecart = 0;
  let valeur = 0;
  let veille = 0;
  let sansCours = 0;
  for (const [code, quantite] of parCode) {
    const c = cours.get(code);
    if (!c || c.cours == null || c.precedent == null) { sansCours++; continue; }
    const e = quantite * (c.cours - c.precedent);
    lignes.push({ code, quantite, cours: c.cours, variation_pct: c.variation_pct, ecart: e });
    ecart += e;
    valeur += quantite * c.cours;
    veille += quantite * c.precedent;
  }
  if (lignes.length === 0) return null;
  lignes.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart) || a.code.localeCompare(b.code));
  return {
    lignes,
    ecart: Math.round(ecart),
    valeur: Math.round(valeur),
    pct: veille > 0 ? (ecart / veille) * 100 : null,
    sansCours,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   Brief v3 — Enrichissements factuels (toujours issus de la passe unique)
   ═══════════════════════════════════════════════════════════════════════════ */

const INDICES_PHARES = [
  { code: 'BRVMC', nom: 'BRVM Composite' },
  { code: 'BRVM30', nom: 'BRVM 30' },
  { code: 'BRVMPRES', nom: 'BRVM Prestige' },
];

/**
 * Trio d'indices officiels (Composite, BRVM 30, Prestige) avec variation du
 * jour et variation depuis la première séance publiée de l'année (YTD).
 * Si la référence de début d'année manque ou que la séance EST cette première
 * séance, `ytd_pct` vaut `null` (jamais inventé).
 */
export function construireIndicesPhares(indicesJour = [], indicesDebutAnnee = [], seance = null) {
  const parCodeJour = new Map();
  for (const r of indicesJour ?? []) {
    const val = nombre(r?.valeur);
    if (r?.code && val != null && val > 0) {
      parCodeJour.set(r.code, { valeur: val, variation_pct: nombre(r.variation_pct) });
    }
  }
  /* Première clôture connue de l'année civile par code (les lignes sont triées
     ou non : on retient explicitement la plus petite `date_marche`). */
  const refAnnee = new Map();
  for (const r of indicesDebutAnnee ?? []) {
    const val = nombre(r?.valeur);
    const d = typeof r?.date_marche === 'string' ? r.date_marche.slice(0, 10) : null;
    if (!r?.code || val == null || val <= 0 || !d) continue;
    if (seance && d >= seance) continue;
    const actuel = refAnnee.get(r.code);
    if (!actuel || d < actuel.date) refAnnee.set(r.code, { date: d, valeur: val });
  }

  const resultat = [];
  for (const cible of INDICES_PHARES) {
    const j = parCodeJour.get(cible.code);
    if (!j) continue;
    const ref = refAnnee.get(cible.code);
    const ytd_pct = ref && ref.valeur > 0 ? ((j.valeur - ref.valeur) / ref.valeur) * 100 : null;
    resultat.push({
      code: cible.code,
      nom: cible.nom,
      valeur: j.valeur,
      variation_pct: j.variation_pct,
      ytd_pct,
    });
  }
  return resultat;
}

/**
 * Synthèse des compartiments Actions et Obligations + capitalisation actions
 * (uniquement si au moins 30 titres cotés disposent d'un nombre d'actions `shares`
 * positif, afin de ne jamais présenter une capitalisation partielle comme totale).
 */
export function construireCompartiments({ actions = [], obligations = [], instruments = [] } = {}) {
  const sharesParCode = new Map();
  for (const inst of instruments ?? []) {
    const sh = nombre(inst?.shares);
    if (inst?.code && sh != null && sh > 0) sharesParCode.set(inst.code, sh);
  }

  const cotes = (actions ?? []).filter((a) => nombre(a?.variation_pct) != null);
  const estimeActions = (actions ?? []).length > 0 && (actions ?? []).every((a) => nombre(a?.valeur_echangee) == null);
  let volActions = 0;
  let valActions = 0;
  let capActions = 0;
  let nbCapActions = 0;

  for (const a of cotes) {
    const v = nombre(a.volume) ?? 0;
    const c = nombre(a.cours_jour);
    const ve = nombre(a.valeur_echangee);
    volActions += v;
    valActions += ve ?? (c != null ? c * v : 0);
  }
  for (const a of actions ?? []) {
    const c = nombre(a?.cours_jour);
    const sh = sharesParCode.get(a?.code);
    if (c != null && c > 0 && sh != null) {
      capActions += c * sh;
      nbCapActions++;
    }
  }

  const oblRows = (obligations ?? []).filter((o) => o?.code);
  let blocObligations = null;
  if (oblRows.length > 0) {
    let volObl = 0;
    let valObl = 0;
    let avecValObl = 0;
    let actives = 0;
    for (const o of oblRows) {
      const v = nombre(o.volume) ?? 0;
      const ve = nombre(o.valeur_echangee);
      volObl += v;
      if (ve != null) {
        valObl += ve;
        avecValObl++;
      }
      if (v > 0 || (ve != null && ve > 0)) actives++;
    }
    blocObligations = {
      lignes_cotees: oblRows.length,
      lignes_actives: actives,
      volume: volObl,
      valeur_fcfa: avecValObl > 0 ? valObl : null,
    };
  }

  return {
    actions: {
      lignes_cotees: cotes.length,
      volume: volActions,
      valeur_fcfa: valActions,
      valeur_estimee: estimeActions,
      capitalisation_fcfa: nbCapActions >= 30 ? Math.round(capActions) : null,
    },
    obligations: blocObligations,
  };
}

/**
 * Les `max` valeurs ayant concentré le plus de capitaux sur la séance.
 */
export function construireTopCapitaux(actions = [], max = 3) {
  const cotes = (actions ?? []).filter((a) => nombre(a?.variation_pct) != null);
  const cap = (a) => {
    const ve = nombre(a.valeur_echangee);
    if (ve != null) return ve;
    const c = nombre(a.cours_jour);
    const v = nombre(a.volume);
    return c != null && v != null ? c * v : 0;
  };
  const total = cotes.reduce((s, a) => s + cap(a), 0);
  if (total <= 0) return [];
  return [...cotes]
    .map((a) => ({
      code: a.code,
      designation: a.designation ?? a.code,
      cours: nombre(a.cours_jour),
      variation_pct: nombre(a.variation_pct),
      capitaux_fcfa: cap(a),
      part_pct: (cap(a) / total) * 100,
    }))
    .filter((x) => x.capitaux_fcfa > 0)
    .sort((a, b) => b.capitaux_fcfa - a.capitaux_fcfa || a.code.localeCompare(b.code))
    .slice(0, max);
}

/**
 * Prochains détachements et mises en paiement de dividendes (fenêtre J+45,
 * plafonnée à `max` lignes).
 * - Un dividende déjà payé (`payment_date <= seance`) est exclu.
 * - Le rendement net au cours du jour n'est calculé QUE si le titre n'a pas
 *   encore détaché (`!ex_date || ex_date > seance`), afin de ne jamais laisser
 *   croire qu'un titre déjà ex-dividende offre encore ce coupon à l'achat.
 */
export function construireDividendesAVenir({ seance, dividendes = [], cours = [], jours = 45, max = 6 } = {}) {
  if (!seance) return [];
  const fin = plusJours(seance, jours);
  const coursMap = new Map((cours ?? []).map((c) => [c.code, nombre(c.cours)]));
  const vus = new Set();
  const lignes = [];

  for (const d of dividendes ?? []) {
    const montant = nombre(d?.montant);
    if (!d?.code || montant == null || montant <= 0 || d?.exercice == null) continue;
    const ex = typeof d.ex_date === 'string' ? d.ex_date.slice(0, 10) : null;
    const pay = typeof d.payment_date === 'string' ? d.payment_date.slice(0, 10) : null;

    /* Écarte tout dividende déjà payé ou hors fenêtre future. */
    if (pay && pay <= seance) continue;
    const exDansFenetre = ex && ex > seance && ex <= fin;
    const payDansFenetre = pay && pay > seance && pay <= fin;
    if (!exDansFenetre && !payDansFenetre) continue;

    const cle = `${d.code}|${d.exercice}`;
    if (vus.has(cle)) continue;
    vus.add(cle);

    const dejaDetache = Boolean(ex && ex <= seance);
    const coursJour = coursMap.get(d.code) ?? null;
    const rendement_net_pct = !dejaDetache && coursJour != null && coursJour > 0
      ? (montant / coursJour) * 100
      : null;
    const echeanceTri = ex && ex > seance ? ex : pay;

    lignes.push({
      code: d.code,
      exercice: d.exercice,
      montant_net: montant,
      avis_brvm: d.avis_brvm ? String(d.avis_brvm).trim() : null,
      ex_date: ex,
      payment_date: pay,
      deja_detache: dejaDetache,
      cours_jour: coursJour,
      rendement_net_pct,
      _tri: echeanceTri ?? '9999-12-31',
    });
  }

  return lignes
    .sort((a, b) => (a._tri < b._tri ? -1 : a._tri > b._tri ? 1 : a.code.localeCompare(b.code)))
    .slice(0, max)
    .map(({ _tri, ...reste }) => reste);
}

/**
 * Avis officiels de la BRVM (`boc_avis`) et dépôts des sociétés (`publications`)
 * parus récemment. Privilégie les documents munis d'un lien direct (PDF).
 */
export function construirePublicationsOfficielles({ seance, publications = [], avisBoc = [], jours = 4, max = 3 } = {}) {
  if (!seance) return [];
  const depuis = plusJours(seance, -jours);
  const items = [];

  for (const p of publications ?? []) {
    const date = typeof p?.date_publication === 'string' ? p.date_publication.slice(0, 10) : null;
    const titre = String(p?.libelle ?? '').replace(/\s+/g, ' ').trim();
    if (!p?.code || !date || date < depuis || date > seance || titre.length < 8) continue;
    const url = p.source_url ? String(p.source_url).trim() : null;
    items.push({
      source: 'publication',
      code: p.code,
      etiquette: `${p.code} · Publication société`,
      reference: p.type_publication ? String(p.type_publication).trim() : null,
      titre,
      date,
      url,
      a_document_direct: Boolean(url),
    });
  }

  for (const a of avisBoc ?? []) {
    const date = typeof a?.date_bulletin === 'string' ? a.date_bulletin.slice(0, 10) : null;
    const titre = String(a?.objet ?? '').replace(/\s+/g, ' ').trim();
    if (!date || date < depuis || date > seance || titre.length < 8) continue;
    const estAvis = a.categorie === 'avis';
    const entite = a.code || String(a.entite ?? 'BRVM').trim();
    items.push({
      source: 'boc',
      code: a.code ?? null,
      etiquette: estAvis ? 'BRVM · Avis officiel' : `${entite} · Communiqué BOC`,
      reference: a.numero ? `Avis N° ${String(a.numero).trim()}` : a.nature ? String(a.nature).trim() : null,
      titre,
      date,
      url: null,
      a_document_direct: false,
    });
  }

  const vus = new Set();
  return items
    .filter((i) => {
      const k = `${i.code ?? ''}|${i.titre.toLowerCase().slice(0, 60)}`;
      if (vus.has(k)) return false;
      vus.add(k);
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      if (a.a_document_direct !== b.a_document_direct) return a.a_document_direct ? -1 : 1;
      return (a.code ?? '').localeCompare(b.code ?? '');
    })
    .slice(0, max);
}

const LIBELLES_REGIME = {
  faible_tension: 'Faible tension',
  tension_moderee: 'Tension modérée',
  tension_elevee: 'Tension élevée',
  tension_extreme: 'Tension extrême',
};

/**
 * Climat de marché contemporain issu de `stress_daily_index` (0–100).
 * Strictement descriptif : aucune recommandation ni signal de rebond.
 * Écarté si la mesure a plus de 5 jours d'écart avec la séance.
 */
export function construireClimatMarche(row, seance = null) {
  if (!row) return null;
  const score = nombre(row.stress_index);
  const date = typeof row.date_marche === 'string' ? row.date_marche.slice(0, 10) : null;
  if (score == null || score < 0 || score > 100 || !date) return null;
  if (seance) {
    const ecartJours = (Date.parse(`${seance}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000;
    if (!Number.isFinite(ecartJours) || ecartJours < 0 || ecartJours > 5) return null;
  }
  const regime = LIBELLES_REGIME[row.regime] ?? null;
  if (!regime) return null;
  return {
    date_marche: date,
    score_100: score,
    regime_cle: row.regime,
    regime_libelle: regime,
    volatilite_brvmv_pct: nombre(row.composantes?.volatilite_brvmv?.valeur_brute),
    drawdown_composite_pct: nombre(row.observables_marche?.drawdown_brvmc_pct),
    variation_5j_pts: nombre(row.variation_5j_pts),
  };
}
