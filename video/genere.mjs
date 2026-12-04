/**
 * Video de seance WESTBOURSE : graphiques, logo, et logos des societes cotees.
 *
 * Pourquoi ce script existe : la premiere version, faite avec
 * MoneyPrinterTurbo, posait un propos unique sur des plans d'archive
 * generiques - des gratte-ciels sans rapport avec Abidjan ni avec la BRVM.
 * N'importe qui peut en faire autant. Ce que WESTBOURSE possede en propre, ce
 * sont les chiffres, les logos des societes, et la maniere de montrer les deux
 * ensemble.
 *
 * TOUT DERIVE DE LA MEME LECTURE. Les images et le texte lu sont composes des
 * memes variables, issues d'une seule interrogation de la base. C'est delibere :
 * la premiere version dynamique gardait un audio fige, et la voix a annonce
 * 31 hausses pendant que l'ecran en montrait 18. Un chiffre change desormais
 * partout a la fois, ou nulle part.
 *
 * AUCUN CHIFFRE INVENTE, AUCUN LOGO INVENTE : une societe sans fichier dans
 * frontend/public/logos/ s'affiche avec son code, jamais avec le logo d'une
 * autre.
 *
 *   node genere.mjs
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { composerRecit, chiffresAutorises, chiffresEtrangers } from './recit.mjs';
import { evaluerCloture, lireRunsDaily } from './cloture.mjs';
import { entetesSupabase } from './supabaseEntetes.mjs';
import {
  nettoyerResume,
  coursSeance,
  pointsIntraday,
  construireAgenda,
  construireIndicesPhares,
  construireCompartiments,
  construireTopCapitaux,
  construireDividendesAVenir,
  construirePublicationsOfficielles,
  construireClimatMarche,
} from './briefDonnees.mjs';

/* Chemins deduits du fichier lui-meme : le script doit tourner aussi bien sur
   le poste de l'auteur que sur un runner GitHub, ou aucun chemin Windows
   n'existe. */
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOGOS = `${RACINE}/frontend/public/logos`;
const OUT = process.env.VIDEO_OUT || `${RACINE}/gan-harness/video`;
mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------------------ 1. donnees */

/* L'environnement prime ; .env.local ne sert que de repli en local. Sur un
   runner ce fichier n'existe pas, et le lire aveuglement ferait echouer le
   cron avant meme la premiere requete. */
const dotenv = `${RACINE}/frontend/.env.local`;
/* La marque d'ordre d'octets est retiree : PowerShell 5.1 en ajoute une avec
   `Set-Content -Encoding utf8`, et la premiere cle du fichier devient alors
   introuvable. */
const env = existsSync(dotenv) ? readFileSync(dotenv, 'utf8').replace(/^﻿/, '') : '';
const lire = (...cles) => {
  for (const k of cles) {
    if (process.env[k]) return process.env[k].trim();
    const m = env.match(new RegExp('^' + k + '=(.*)$', 'm'));
    if (m) return m[1].trim().replace(/^"|"$/g, '');
  }
  return '';
};
const URL_SB = lire('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
/* Les tables de marche sont en lecture publique : la cle anon suffit. On
   accepte la service_role parce que c'est celle dont les crons disposent deja,
   et ce script ne tourne que cote serveur. */
const KEY = lire('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY');
if (!URL_SB || !KEY) {
  console.error('SUPABASE_URL et une cle Supabase sont requis (environnement ou frontend/.env.local).');
  process.exit(1);
}

const api = async (chemin) => {
  const r = await fetch(`${URL_SB}/rest/v1/${chemin}`, { headers: { apikey: KEY } });
  if (!r.ok) throw new Error(`${chemin} -> ${r.status}`);
  return r.json();
};

const [{ date_marche: seance }] = await api(
  'brvm_actions_daily?select=date_marche&order=date_marche.desc&limit=1',
);
const actions = await api(
  `brvm_actions_daily?select=code,designation,cours_jour,cours_precedent,variation_pct,volume,valeur_echangee,nb_transactions&date_marche=eq.${seance}`,
);
const indices = await api(
  `brvm_indices_daily?select=code,valeur,variation_pct&date_marche=eq.${seance}`,
);

/* ── Ce que le brief écrit exige EN PLUS de la vidéo ───────────────────────
   Tout passe par la MÊME lecture : c'est la règle de ce worker depuis qu'une
   version a gardé l'audio figé pendant que les images suivaient la base, et
   que la voix a annoncé 31 hausses quand l'écran en montrait 18. Un brief
   nourri d'une seconde requête serait une seconde chance de se contredire.

   L'HISTORIQUE DE L'INDICE, et pourquoi il n'est pas intraday. Une maquette
   demandait une courbe « 09h → 16h » du BRVM Composite. Impossible :
   `brvm_intraday_snapshots` ne contient que des ACTIONS (47 codes le
   24/09/2026, aucun indice). La courbe serait inventée. On trace donc les
   20 dernières séances, qui existent réellement. */
/* `.catch` OBLIGATOIRE, et la distinction compte. Les trois requêtes
   ci-dessus sont PORTEUSES : sans elles il n'y a pas de vidéo, et échouer fort
   est la bonne réponse. Les deux suivantes ENRICHISSENT le brief écrit : une
   panne de l'une d'elles ne doit jamais emporter la séance entière. Sans cette
   garde, un graphique décoratif de vingt barres pouvait supprimer la vidéo ET
   le brief du jour. */
const histoIndice = await api(
  `brvm_indices_daily?select=date_marche,valeur&code=eq.BRVMC&date_marche=lte.${seance}` +
    '&order=date_marche.desc&limit=20',
).catch(() => []);

/* Actualités du jour et de la veille. `hidden` et `status` sont respectés :
   un article retiré de la publication n'a rien à faire dans un envoi. */
const veille = new Date(new Date(`${seance}T12:00:00Z`).getTime() - 4 * 86400000)
  .toISOString()
  .slice(0, 10);
const actus = await api(
  'brvm_news?select=titre,resume,source_url,image_url,secteur,instrument_code,date_publication,score_impact' +
    `&date_publication=gte.${veille}&date_publication=lte.${seance}` +
    '&hidden=is.false&order=date_publication.desc,score_impact.desc.nullslast&limit=12',
).catch(() => []);

/* ── Brief écrit, v2 (2026-11-23) : trois lectures d'ENRICHISSEMENT ─────────
   Même règle que l'historique de l'indice : chacune a son `.catch`, une panne
   retire son bloc, jamais la séance. Toutes passent ICI, une fois : le brief
   et l'envoi ne relisent pas la base.
   - courbe du jour du Composite : relevés réels (brvm_indices_snapshots, 0256) ;
   - agenda : dividendes et assemblées des sept jours qui suivent la séance. */
const relevesIndice = await api(
  `brvm_indices_snapshots?select=captured_at,valeur&code=eq.BRVMC&date_marche=eq.${seance}&order=captured_at.asc`,
).catch(() => []);
const finAgenda = new Date(new Date(`${seance}T12:00:00Z`).getTime() + 7 * 86400000).toISOString().slice(0, 10);
const finDividendes = new Date(new Date(`${seance}T12:00:00Z`).getTime() + 45 * 86400000).toISOString().slice(0, 10);
const debutAnnee = `${seance.slice(0, 4)}-01-01`;
const finJanvier = `${seance.slice(0, 4)}-01-20`;
const [
  divCalendrier,
  agAgenda,
  dernierBoc,
  indicesDebutAnnee,
  obligationsJour,
  instrumentsActions,
  publicationsRecentes,
  avisBocRecents,
  stressRows,
] = await Promise.all([
  api(
    'dividends?select=code,exercice,ex_date,payment_date,montant,avis_brvm' +
      `&or=(and(ex_date.gt.${seance},ex_date.lte.${finDividendes}),and(payment_date.gt.${seance},payment_date.lte.${finDividendes}))`,
  ).catch(() => []),
  api(`boc_assemblees?select=code,nature_cle,date_ag,dernier_bulletin&date_ag=gt.${seance}&date_ag=lte.${finAgenda}`).catch(() => []),
  api('boc_assemblees?select=dernier_bulletin&order=dernier_bulletin.desc&limit=1').catch(() => []),
  api(
    `brvm_indices_daily?select=code,date_marche,valeur&code=in.(BRVMC,BRVM30,BRVMPRES)` +
      `&date_marche=gte.${debutAnnee}&date_marche=lte.${finJanvier}&order=date_marche.asc`,
  ).catch(() => []),
  api(
    `brvm_obligations_daily?select=code,cours_jour,volume,valeur_echangee&date_marche=eq.${seance}`,
  ).catch(() => []),
  api('brvm_instruments?select=code,shares&type=eq.action').catch(() => []),
  api(
    `publications?select=code,date_publication,libelle,type_publication,source_url` +
      `&date_publication=gte.${veille}&date_publication=lte.${seance}&order=date_publication.desc&limit=6`,
  ).catch(() => []),
  api(
    `boc_avis?select=categorie,entite,code,numero,nature,objet,date_bulletin` +
      `&date_bulletin=gte.${veille}&date_bulletin=lte.${seance}&order=date_bulletin.desc&limit=6`,
  ).catch(() => []),
  api(
    `stress_daily_index?select=date_marche,stress_index,regime,composantes,observables_marche,variation_5j_pts` +
      `&date_marche=lte.${seance}&order=date_marche.desc&limit=1`,
  ).catch(() => []),
]);
const divAgenda = divCalendrier;

/* La valeur echangee n'est pas toujours publiee par la source intraday. On
   estime alors par cours x volume - comme le fait le produit ailleurs - et on
   l'ANNONCE, a l'ecran comme a la voix. Une estimation etiquetee vaut mieux
   qu'un zero muet. */
const cap = (a) =>
  a.valeur_echangee ?? (a.cours_jour != null && a.volume != null ? a.cours_jour * a.volume : 0);
const estime = actions.every((a) => a.valeur_echangee == null);

const cotes = actions.filter((a) => a.variation_pct != null);
const hausses = cotes.filter((a) => a.variation_pct > 0);
const baisses = cotes.filter((a) => a.variation_pct < 0);
const stables = cotes.length - hausses.length - baisses.length;
const T = cotes.reduce((s, a) => s + cap(a), 0);
const partB = (baisses.reduce((s, a) => s + cap(a), 0) / (T || 1)) * 100;
const lourde = cotes.reduce((m, a) => (cap(a) > cap(m) ? a : m), cotes[0]);
const trie = [...cotes].sort((a, b) => b.variation_pct - a.variation_pct);
const haut = trie[0];
const bas = trie[trie.length - 1];
const composite = indices.find((i) => i.code === 'BRVMC');
const partLourde = (cap(lourde) / (T || 1)) * 100;

/* ── Ce qui alimente le brief écrit, calculé ici et nulle part ailleurs ──── */

/** Une valeur du palmarès, avec de quoi la nommer et la situer. */
const mouvement = (a) => ({
  code: a.code,
  designation: a.designation ?? a.code,
  cours: a.cours_jour ?? null,
  variation_pct: a.variation_pct,
});
const meilleures5 = trie.filter((a) => a.variation_pct > 0).slice(0, 5).map(mouvement);
const pires5 = [...trie].reverse().filter((a) => a.variation_pct < 0).slice(0, 5).map(mouvement);

/* Répartition sectorielle : la SEULE façon honnête de dire « la séance a été
   portée par tel secteur ». On ne l'affirme pas, on la mesure — combien de
   valeurs, combien en hausse, quelle part des capitaux. Le secteur vient du
   référentiel curé du frontend ; un code absent tombe en « Non classé »
   plutôt que d'être rangé au hasard. */
let SECTEURS = {};
try {
  SECTEURS = JSON.parse(readFileSync(`${RACINE}/frontend/lib/brvmSectors.json`, 'utf8'));
} catch {
  /* Référentiel introuvable : on renonce à la répartition plutôt que de la deviner. */
}
const parSecteur = {};
for (const a of cotes) {
  const s = SECTEURS[a.code] ?? 'Non classé';
  (parSecteur[s] ??= { secteur: s, valeurs: 0, hausses: 0, capitaux: 0 });
  parSecteur[s].valeurs++;
  if (a.variation_pct > 0) parSecteur[s].hausses++;
  parSecteur[s].capitaux += cap(a);
}
const secteurs = Object.values(parSecteur)
  .map((s) => ({ ...s, part_pct: (s.capitaux / (T || 1)) * 100 }))
  .sort((a, b) => b.part_pct - a.part_pct);

/* Transactions : agrégat réel quand la colonne est renseignée, `null` sinon.
   Un zéro affiché passerait pour « aucune transaction » au lieu de
   « la source ne le publie pas ». */
const avecTx = cotes.filter((a) => a.nb_transactions != null);
const transactions = avecTx.length > 0 ? avecTx.reduce((s, a) => s + a.nb_transactions, 0) : null;

/* Historique de l'indice, du plus ancien au plus récent (la requête le rend
   décroissant). Sous 5 points, aucune courbe : trois pixels ne dessinent pas
   une tendance. */
const historiqueIndice = [...(histoIndice ?? [])]
  .reverse()
  .map((r) => ({ date: r.date_marche, valeur: r.valeur }))
  .filter((r) => r.valeur != null);

/* Actualités. La « phare » est celle du jour de séance au plus fort impact ;
   à défaut d'impact renseigné, la plus récente. AUCUNE n'est fabriquée : sans
   article, le brief affiche ses propres constats de marché à la place. */
const actusListe = Array.isArray(actus) ? actus : [];
const duJour = actusListe.filter((n) => n.date_publication === seance);
const candidates = duJour.length > 0 ? duJour : actusListe;

/* Un brief de marché mène avec le MARCHÉ. Sans ce tri, la une du 24/09/2026
   était « Les prix du caoutchouc ont flambé » alors que la base contenait
   « BRVM : Bridge Bank Group fait son entrée sur la cote » — l'événement de la
   séance. On remonte donc les articles rattachés à une valeur cotée ou citant
   la BRVM ; à défaut, l'ordre de la requête (impact puis fraîcheur) tranche.
   Aucun article n'est écarté : seul leur ORDRE change. */
const concerneLeMarche = (n) =>
  Boolean(n.instrument_code) || /\bBRVM\b|\bUEMOA\b/i.test(n.titre ?? '');
const classees = [...candidates].sort(
  (a, b) => Number(concerneLeMarche(b)) - Number(concerneLeMarche(a)),
);

// Un résumé de mur payant (« réservé aux membres… ») n'est pas un résumé.
const sansMur = (n) => (n ? { ...n, resume: nettoyerResume(n.resume) } : n);
const phare = sansMur(classees[0] ?? null);
const autresActus = classees.slice(1, 4).map(sansMur);

const fr = (x, d = 2) => x.toFixed(d).replace('.', ',');
const sg = (x, d = 2) => `${x >= 0 ? '+' : '−'}${fr(Math.abs(x), d)}`;
const dateFr = new Date(`${seance}T12:00:00Z`).toLocaleDateString('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/* Un logo n'est utilise que s'il existe : jamais celui d'une autre societe. */
const logo = (code) => {
  for (const ext of ['jpg', 'png', 'jpeg', 'gif']) {
    const f = `${LOGOS}/${code}.${ext}`;
    if (existsSync(f)) {
      return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${readFileSync(f).toString('base64')}`;
    }
  }
  return null;
};
const vignette = (code, t = 96) => {
  const src = logo(code);
  return src
    ? `<img class="lg" src="${src}" alt="" style="width:${t}px;height:${t}px">`
    : `<span class="lg vide" style="width:${t}px;height:${t}px;font-size:${Math.round(t * 0.26)}px">${code}</span>`;
};

console.log(
  `seance ${seance} · ${cotes.length} valeurs · ${hausses.length}/${baisses.length}/${stables} · ` +
    `capitaux ${(T / 1e9).toFixed(2)} Md${estime ? ' (estimes)' : ''}`,
);

/* --------------------------------------------------------------- 2. voix */

/* Le récit — quoi dire, dans quel ordre, sous quel modèle — est composé par
   recit.mjs (pur, testé : `npm test`) à partir des MÊMES variables que les
   images. Il rend une suite de « temps » : une phrase lue + la scène qui
   l'illustre. Quatre modèles tournent d'une séance à l'autre ; VIDEO_MODELE
   (nuit | papier | mosaique | verre) en force un pour un essai. */
const nomDe = (a) => a.designation ?? a.code;
const mvt = (a) => ({ code: a.code, designation: nomDe(a), variation_pct: a.variation_pct });
const donneesRecit = {
  seance,
  composite: composite ? { valeur: composite.valeur, variation_pct: composite.variation_pct } : null,
  hausses: hausses.length,
  baisses: baisses.length,
  stables,
  valeurs: cotes.length,
  capitaux: T,
  estime,
  partB,
  lourde: { ...mvt(lourde), part_pct: partLourde, cours: lourde.cours_jour ?? null },
  seconde: (() => {
    const s = [...cotes].sort((a, b) => cap(b) - cap(a))[1];
    return s ? { code: s.code, designation: nomDe(s), part_pct: (cap(s) / (T || 1)) * 100 } : null;
  })(),
  volume: cotes.reduce((s, a) => s + (a.volume ?? 0), 0),
  // tous les indices publiés pour la séance (BRVM 30, Prestige, sectoriels…) — même requête
  indices: indices.filter((i) => i.valeur != null).map(({ code, valeur, variation_pct }) => ({ code, valeur, variation_pct })),
  meilleures: trie.filter((a) => a.variation_pct > 0).slice(0, 3).map(mvt),
  pires: [...trie].reverse().filter((a) => a.variation_pct < 0).slice(0, 3).map(mvt),
  secteurs,
  historique: historiqueIndice,
  designations: cotes.map(nomDe),
};
const RECIT = composerRecit(donneesRecit, { modele: process.env.VIDEO_MODELE });
const TEXTE = RECIT.texte;

/* AUCUN CHIFFRE ÉTRANGER. Un nombre lu qui ne vient pas de la donnée rend la
   séance NON PUBLIABLE (contrôle `texte_verifie`) : publie.mjs n'enverra rien.
   Un cron publie sans relecture ; une voix qui annonce un chiffre faux sur
   trois réseaux est pire qu'un jour sans vidéo. */
const etrangers = chiffresEtrangers(TEXTE, chiffresAutorises(donneesRecit, RECIT.faits));
if (etrangers.length) {
  console.log(`::error title=Chiffre étranger dans le texte lu::${etrangers.join(', ')} — séance non publiable.`);
}
console.log(`modèle ${RECIT.modele} · angle ${RECIT.angle ?? 'aucun'} · ${RECIT.temps.length} temps`);

writeFileSync(`${OUT}/texte.txt`, TEXTE, 'utf8');

/* LA VOIX DE L'AUTEUR, avec repli. Depuis le 2026-09-29, la voix off est la
   voix clonée de l'auteur (ElevenLabs, voix « jye »), dès que les deux
   variables sont présentes — secret ELEVENLABS_API_KEY et variable
   ELEVENLABS_VOICE_ID sur le runner, remotion/.env.local en local.

   REPLI ASSUMÉ vers Denise si ElevenLabs échoue (quota, panne) : pour une
   publication quotidienne, sortir la séance compte plus que le timbre, et le
   TEXTE lu est le même dans les deux cas — la règle « une seule lecture »
   tient. Le repli n'est jamais muet : `voix_moteur` / `voix_raison` partent
   dans seance.json et publie.mjs le signale dans le brief de l'exploitant. */
const dotenvVideo = `${RACINE}/remotion/.env.local`;
const envVideo = existsSync(dotenvVideo) ? readFileSync(dotenvVideo, 'utf8').replace(/^﻿/, '') : '';
const lireVoix = (k) =>
  process.env[k]?.trim() || envVideo.match(new RegExp('^' + k + '=(.*)$', 'm'))?.[1].trim() || '';
const CLE_EL = lireVoix('ELEVENLABS_API_KEY');
const VOIX_EL = lireVoix('ELEVENLABS_VOICE_ID');

/* UNE PISTE PAR TEMPS, puis assemblage. Chaque phrase est synthétisée seule
   et mesurée : la durée de chaque scène est donc celle de SA phrase, au
   centième près, quel que soit le moteur. L'ancien découpage par parts fixes
   (6 %, 11 %…) faisait apparaître une image avant ou après qu'on en parle. */
const PAUSE_S = 0.35;
const piste = (i) => `${OUT}/voix-${String(i).padStart(2, '0')}.mp3`;
const duree = (f) =>
  parseFloat(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f])
      .toString()
      .trim(),
  );

let voixMoteur = 'denise';
let voixRaison = CLE_EL && VOIX_EL ? null : 'ElevenLabs non configuré';
if (CLE_EL && VOIX_EL) {
  try {
    for (const [i, t] of RECIT.temps.entries()) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOIX_EL}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': CLE_EL, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({
          text: t.texte,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.5, similarity_boost: 0.85, style: 0.15, use_speaker_boost: true },
        }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      writeFileSync(piste(i), Buffer.from(await r.arrayBuffer()));
    }
    voixMoteur = 'elevenlabs';
  } catch (e) {
    /* Tout ou rien : un échec en cours de route repasse TOUTES les phrases
       sur Denise. Deux timbres dans la même vidéo s'entendraient. */
    voixRaison = `ElevenLabs en échec (${e.message})`;
    console.log(`::warning title=Voix de l'auteur indisponible::${voixRaison} — voix Denise utilisée.`);
  }
}
if (voixMoteur === 'denise') {
  /* Appele par son module Python : l'executable edge-tts n'est pas forcement
     dans le PATH selon l'installation de pip. */
  for (const [i, t] of RECIT.temps.entries()) {
    execFileSync(
      'python',
      ['-m', 'edge_tts', '--voice', 'fr-FR-DeniseNeural', '--text', t.texte, '--write-media', piste(i)],
      { stdio: 'pipe' },
    );
  }
}
console.log(`voix : ${voixMoteur === 'elevenlabs' ? 'auteur (ElevenLabs)' : `Denise${voixRaison ? ` — ${voixRaison}` : ''}`}`);

/* Le plan : où commence et combien dure chaque scène, mesuré sur les pistes. */
let curseur = 0;
const PLAN = RECIT.temps.map((t, i) => {
  const d = duree(piste(i)) + PAUSE_S;
  const p = { type: t.type, texte: t.texte, debut_s: curseur, duree_s: d };
  curseur += d;
  return p;
});

/* Assemblage : chaque piste ramenée au même format puis suivie de sa pause. */
const n = RECIT.temps.length;
execFileSync(
  'ffmpeg',
  [
    '-y',
    ...RECIT.temps.flatMap((_, i) => ['-i', piste(i)]),
    '-filter_complex',
    RECIT.temps
      .map((_, i) => `[${i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,apad=pad_dur=${PAUSE_S}[a${i}]`)
      .join(';') + `;${RECIT.temps.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[voix]`,
    '-map', '[voix]', '-c:a', 'libmp3lame', '-b:a', '160k', `${OUT}/voix.mp3`,
  ],
  { stdio: 'pipe' },
);
const dureeVoix = duree(`${OUT}/voix.mp3`);
console.log(`voix generee : ${dureeVoix.toFixed(1)} s (${n} temps)`);

/* ------------------------------------------------------------- 3. scenes */

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;background:#030303;color:#FCFCFC;overflow:hidden;
 font-family:'Segoe UI',system-ui,sans-serif;font-variant-numeric:tabular-nums}
.s{position:absolute;inset:0;padding:110px 80px;display:flex;flex-direction:column;justify-content:center}
.grid{position:absolute;inset:0;background-image:repeating-linear-gradient(to right,
 rgba(255,255,255,.03) 0 1px,transparent 1px 120px)}
.k{font-family:ui-monospace,Consolas,monospace;font-size:26px;letter-spacing:.28em;
 text-transform:uppercase;color:#8CA3AA;margin-bottom:34px}
.big{font-family:ui-monospace,Consolas,monospace;font-size:200px;line-height:.9;letter-spacing:-.04em}
.mid{font-family:ui-monospace,Consolas,monospace;font-size:104px;line-height:1;letter-spacing:-.03em}
.lbl{font-size:40px;color:#A9BFC5;margin-top:28px;line-height:1.4}
.up{color:#3fe18b}.down{color:#ff6b6b}.cy{color:#56D7FD}
.bar{display:flex;height:74px;width:100%;margin:56px 0 20px;overflow:hidden}
.bar div{display:flex;align-items:center;justify-content:center;
 font-family:ui-monospace,Consolas,monospace;font-size:34px;font-weight:700;color:#030303}
.mark{position:absolute;top:96px;left:80px;display:flex;align-items:center;gap:22px}
.mark b{font-family:ui-monospace,Consolas,monospace;font-size:30px;letter-spacing:.34em;font-weight:600}
.foot{position:absolute;bottom:120px;left:80px;right:80px;font-family:ui-monospace,Consolas,monospace;
 font-size:24px;letter-spacing:.14em;color:#8CA3AA;border-top:1px solid rgba(255,255,255,.13);padding-top:26px}
.row{display:flex;align-items:center;justify-content:space-between;
 border-bottom:1px solid rgba(255,255,255,.09);padding:30px 0;gap:26px}
.row .id{display:flex;align-items:center;gap:26px;min-width:0}
.row .c{font-family:ui-monospace,Consolas,monospace;font-size:50px}
.row .n{font-size:27px;color:#8CA3AA;display:block;margin-top:6px}
.row .p{font-family:ui-monospace,Consolas,monospace;font-size:58px;font-weight:600;white-space:nowrap}
/* Les logos sont des images de marque : fond blanc, jamais teintes ni recadres,
   pour rester fideles a ce que les societes publient. */
.lg{background:#fff;object-fit:contain;padding:9px;border-radius:8px;flex:0 0 auto;display:block}
.lg.vide{background:#0e191d;border:1px solid rgba(255,255,255,.16);color:#8CA3AA;
 display:flex;align-items:center;justify-content:center;font-family:ui-monospace,Consolas,monospace}
`;

const LOGO_W = (t) => `<svg viewBox="0 0 512 512" style="width:${t}px;height:${t}px">
<rect width="512" height="512" rx="96" fill="#0c1d2e"/>
<g transform="translate(76 146) scale(2.77)"><path d="M16 24 L40 82 L58 48 L76 82" fill="none"
stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
const MARQUE = `<div class="mark">${LOGO_W(64)}<b>WESTBOURSE</b></div>`;
const pied = (t) => `<div class="foot">${t}</div>`;

/* Frise des huit plus lourdes : les societes qui ont reellement porte les
   echanges, pas une selection editoriale. */
const frise = [...cotes]
  .sort((a, b) => cap(b) - cap(a))
  .slice(0, 8)
  .map((a) => vignette(a.code, 92))
  .join('');

/* REPLI FIXE. Ces images ne servent que si le rendu animé (Remotion) échoue.
   Elles suivent le MÊME plan que la voix : chaque temps du récit affiche la
   carte de son sujet, pendant la durée exacte de sa phrase. */
const echappe = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SCENES = [
  `<div class="s" style="justify-content:center;align-items:center;text-align:center">
    <div style="margin-bottom:50px">${LOGO_W(190)}</div>
    <div style="font-family:ui-monospace,Consolas,monospace;font-size:52px;letter-spacing:.36em">WESTBOURSE</div>
    <div class="lbl" style="font-size:46px;margin-top:40px">Séance BRVM du ${dateFr}</div>
    ${RECIT.accroche ? `<div style="font-size:54px;font-weight:600;line-height:1.25;margin-top:48px;max-width:900px">${echappe(RECIT.accroche)}</div>` : ''}
    <div style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center;max-width:840px;margin-top:64px">${frise}</div></div>`,

  `${MARQUE}<div class="s"><div class="k">BRVM Composite</div>
    <div class="big ${composite && composite.variation_pct >= 0 ? 'up' : 'down'}">${composite ? sg(composite.variation_pct) : '—'}<span style="font-size:.4em"> %</span></div>
    <div class="mid" style="margin-top:40px;color:#D6E2E5">${composite ? fr(composite.valeur) : '—'}</div>
    <div class="lbl">points à la clôture</div></div>${pied('Source · séance officielle BRVM')}`,

  `${MARQUE}<div class="s"><div class="k">Largeur du marché</div>
    <div class="bar">
      <div style="width:${((baisses.length / cotes.length) * 100).toFixed(1)}%;background:#ff6b6b">${baisses.length}</div>
      <div style="width:${((stables / cotes.length) * 100).toFixed(1)}%;background:#5b6f75;color:#fff">${stables}</div>
      <div style="width:${((hausses.length / cotes.length) * 100).toFixed(1)}%;background:#3fe18b">${hausses.length}</div>
    </div>
    <div class="lbl"><b class="up">${hausses.length} hausses</b> · <b class="down">${baisses.length} baisses</b> · ${stables} stables<br>
    sur ${cotes.length} valeurs cotées</div></div>${pied(`${cotes.length} valeurs · séance officielle`)}`,

  `${MARQUE}<div class="s"><div class="k">Capitaux échangés${estime ? ' (estimés)' : ''}</div>
    <div class="big">${estime ? '≈ ' : ''}${fr(T / 1e9)}<span style="font-size:.32em"> Md</span></div>
    <div class="lbl">francs CFA ont changé de mains</div>
    <div class="bar" style="height:56px;margin-top:64px">
      <div style="width:${partB.toFixed(1)}%;background:#ff6b6b;font-size:26px">${fr(partB, 1)} %</div>
      <div style="width:${(100 - partB).toFixed(1)}%;background:#3fe18b;font-size:26px">${fr(100 - partB, 1)} %</div>
    </div>
    <div class="lbl" style="font-size:36px"><b class="down">${fr(partB, 1)} %</b> des capitaux
    se sont traités sur des titres en repli.</div></div>${pied(estime ? 'Estimé : cours × titres — valeur officielle non publiée' : 'Part baissière de la valeur échangée')}`,

  `${MARQUE}<div class="s"><div class="k">La ligne qui fait la séance</div>
    <div style="display:flex;align-items:center;gap:34px;margin-bottom:12px">${vignette(lourde.code, 150)}
      <div><div class="mid" style="font-size:66px">${lourde.designation ?? lourde.code}</div>
      <div class="lbl" style="font-size:30px;margin-top:10px">${lourde.code}</div></div></div>
    <div class="big cy" style="font-size:160px;margin-top:26px">${fr(partLourde, 1)}<span style="font-size:.35em"> %</span></div>
    <div class="lbl">du montant total échangé, à elle seule</div>
    <div class="lbl" style="font-size:42px;margin-top:24px">et ${lourde.variation_pct >= 0 ? 'gagne' : 'cède'}
      <b class="${lourde.variation_pct >= 0 ? 'up' : 'down'}">${sg(lourde.variation_pct)} %</b></div></div>${pied(lourde.code)}`,

  `${MARQUE}<div class="s"><div class="k">Extrêmes de la séance</div>
    <div class="row"><span class="id">${vignette(haut.code, 96)}
      <span><span class="c">${haut.code}</span><span class="n">${haut.designation ?? ''}</span></span></span>
      <span class="p up">${sg(haut.variation_pct)} %</span></div>
    <div class="row"><span class="id">${vignette(bas.code, 96)}
      <span><span class="c">${bas.code}</span><span class="n">${bas.designation ?? ''}</span></span></span>
      <span class="p down">${sg(bas.variation_pct)} %</span></div>
    <div class="lbl" style="font-size:32px;margin-top:44px">Plus forte hausse et plus forte baisse
    parmi les ${cotes.length} valeurs cotées.</div></div>${pied(`Séance du ${dateFr}`)}`,

  `<div class="s" style="justify-content:center;align-items:center;text-align:center">
    <div style="margin-bottom:46px">${LOGO_W(160)}</div>
    <div style="font-family:ui-monospace,Consolas,monospace;font-size:50px;letter-spacing:.36em">WESTBOURSE</div>
    <div class="lbl" style="font-size:40px;margin-top:36px">L’analyse complète de la séance</div>
    <div class="lbl cy" style="font-size:46px;margin-top:24px;font-family:ui-monospace,Consolas,monospace">westbourse.com</div>
    <div class="lbl" style="font-size:25px;color:#8CA3AA;margin-top:64px;max-width:780px">
    Tous les chiffres proviennent de la séance officielle de la BRVM.<br>
    ${estime ? 'Les capitaux sont estimés par cours × titres, la valeur officielle n’étant pas publiée.' : 'Aucune valeur n’est estimée.'}</div></div>`,

  `${MARQUE}<div class="s"><div class="k">Capitaux par secteur</div>
    ${secteurs.filter((s) => s.secteur !== 'Non classé').slice(0, 5).map((s) => `
    <div style="margin:22px 0">
      <div style="display:flex;justify-content:space-between;font-size:36px"><span>${echappe(s.secteur)}</span>
        <b style="font-family:ui-monospace,Consolas,monospace">${fr(s.part_pct, 1)} %</b></div>
      <div style="height:22px;background:#0e191d;margin-top:12px"><div style="height:100%;width:${s.part_pct.toFixed(1)}%;background:#56D7FD"></div></div>
      <div style="font-size:26px;color:#8CA3AA;margin-top:8px">${s.hausses} en hausse sur ${s.valeurs}</div>
    </div>`).join('')}</div>${pied('Part des capitaux échangés')}`,
];
/* Temps du récit → carte du repli fixe. */
const CARTE = { ouverture: 0, indice: 1, largeur: 2, capitaux: 3, lourde: 4, palmares: 5, fin: 6, secteurs: 7 };

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
for (let i = 0; i < SCENES.length; i++) {
  await p.setContent(`<style>${CSS}</style><div class="grid"></div>${SCENES[i]}`);
  await p.waitForTimeout(220);
  await p.screenshot({ path: `${OUT}/s${String(i).padStart(2, '0')}.png` });
}
await b.close();
console.log(`${SCENES.length} scenes capturees`);

/* ------------------------------------------------------------ 4. montage */

const carte = (type) => `s${String(CARTE[type]).padStart(2, '0')}.png`;
writeFileSync(
  `${OUT}/liste.txt`,
  PLAN.map((p) => `file '${carte(p.type)}'\nduration ${p.duree_s.toFixed(3)}`).join('\n') +
    `\nfile '${carte(PLAN[PLAN.length - 1].type)}'\n`,
  'utf8',
);

const sortie = `${OUT}/westbourse-seance.mp4`;
execFileSync(
  'ffmpeg',
  [
    '-y', '-f', 'concat', '-safe', '0', '-i', 'liste.txt',
    '-i', `${OUT}/voix.mp3`,
    /* Pas de sous-titres incrustes : le montage ne porte que l'image et la voix. */
    '-vf', 'fps=30,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k',
    /* moov en tete : sans lui, un lecteur en preload="metadata" telecharge ~1 Mo
       pour trouver les metadonnees (mesure le 2026-09-21 sur la landing). */
    '-movflags', '+faststart', '-shortest', sortie,
  ],
  { cwd: OUT, stdio: 'pipe' },
);

/* Affiche du lecteur : la carte-titre, qui porte deja le logo, la date et les
   societes de la seance. Sans elle un lecteur HTML affiche un rectangle noir,
   ce qui donne une section inachevee sur la landing. */
const affiche = `${OUT}/affiche.jpg`;
execFileSync(
  'ffmpeg',
  ['-y', '-i', `${OUT}/s00.png`, '-vf', 'scale=540:-2', '-q:v', '4', affiche],
  { stdio: 'pipe' },
);

console.log('video montee :', sortie);

/* ------------------------------------------------------- 5. fiche seance */

/* Ecrite pour l'etape de publication, qui compose sa legende a partir de ces
   memes nombres. Le principe vaut jusqu'au bout de la chaine : une legende ne
   peut pas annoncer autre chose que ce que la video montre.

   REFUS PLUTOT QUE PUBLICATION DOUTEUSE. Un cron publie sans relecture. Le
   jour ou la source ne renvoie rien d'exploitable, le pire resultat serait un
   post public affichant zero. On enonce donc ici ce qui rend une seance
   publiable, et publie.mjs s'arrete si l'un des points manque. */
const AGE_MAX = Number(process.env.VIDEO_AGE_MAX_JOURS || 5);
const aberrantes = cotes.filter((a) => Math.abs(a.variation_pct) > 50).map((a) => `${a.code} ${a.variation_pct} %`);
if (aberrantes.length) console.error('variation impossible :', aberrantes.join(', '));
const ageJours = Math.floor((Date.now() - Date.parse(`${seance}T12:00:00Z`)) / 86400000);
/* CLÔTURE CONFIRMÉE (8e contrôle). Les sept autres jugent la cohérence des
   chiffres, aucun ne dit s'ils sont DÉFINITIFS : la ligne du jour existe dès
   l'intraday. Seul un run `daily` réussi, de cette séance, terminé après
   15:00 UTC et ayant écrit au moins 20 actions, le prouve (voir cloture.mjs).
   Une lecture impossible vaut refus, avec sa raison : jamais un oui par défaut. */
const SERVICE_SB = lire('SUPABASE_SERVICE_ROLE_KEY');
let cloture;
if (!SERVICE_SB) {
  cloture = { confirmee: false, raison: 'clé service absente : scraper_runs illisible', run_id: null, fin: null };
} else {
  try {
    cloture = evaluerCloture(seance, await lireRunsDaily({ urlSupabase: URL_SB, entetes: entetesSupabase(SERVICE_SB), seance }));
  } catch (e) {
    cloture = { confirmee: false, raison: `scraper_runs illisible : ${e.message}`, run_id: null, fin: null };
  }
}
console.log(`cloture_confirmee : ${cloture.confirmee} — ${cloture.raison}`);

const controles = {
  seance_recente: ageJours <= AGE_MAX,
  cloture_confirmee: cloture.confirmee,
  assez_de_valeurs: cotes.length >= 20,
  composite_present: !!composite,
  capitaux_non_nuls: T > 0,
  variations_non_plates: hausses.length + baisses.length > 0,
  /* ±7,5 % est le plafond BRVM : au-delà de 50 %, c'est la donnée qui est
     fausse (fractionnement SNTS du 26/10/2026 publié à −89,28 %). Même règle
     que scraper/src/cloture/plausibilite.ts. */
  variations_plausibles: aberrantes.length === 0,
  /* Chaque nombre lu vient de la donnée (recit.mjs, `chiffresEtrangers`). */
  texte_verifie: etrangers.length === 0,
};
const publiable = Object.values(controles).every(Boolean);

writeFileSync(
  `${OUT}/seance.json`,
  JSON.stringify(
    {
      seance,
      date_fr: dateFr,
      age_jours: ageJours,
      valeurs: cotes.length,
      hausses: hausses.length,
      baisses: baisses.length,
      stables,
      capitaux_fcfa: T,
      capitaux_estimes: estime,
      composite: composite
        ? { valeur: composite.valeur, variation_pct: composite.variation_pct }
        : null,
      ligne_lourde: { code: lourde.code, part_pct: partLourde, variation_pct: lourde.variation_pct },
      plus_forte_hausse: { code: haut.code, variation_pct: haut.variation_pct },
      plus_forte_baisse: { code: bas.code, variation_pct: bas.variation_pct },
      /* Les trois de chaque côté, pour le brief écrit. Une seule valeur par
         camp suffit à une voix off de trente secondes ; un brief de clôture
         en cite plusieurs, sans quoi le lecteur ne voit pas si la séance
         s'est jouée sur un titre isolé ou sur un mouvement d'ensemble.
         On n'annonce QUE des valeurs réellement en hausse (ou en baisse) :
         un marché où deux titres seulement montent ne doit pas produire un
         « top 3 » dont le troisième recule. */
      meilleures: trie
        .filter((a) => a.variation_pct > 0)
        .slice(0, 3)
        .map((a) => ({ code: a.code, variation_pct: a.variation_pct })),
      pires: [...trie]
        .reverse()
        .filter((a) => a.variation_pct < 0)
        .slice(0, 3)
        .map((a) => ({ code: a.code, variation_pct: a.variation_pct })),

      /* ── Pour le brief écrit. La vidéo n'en a pas l'usage : sa voix dure
         trente secondes et ne peut pas citer dix valeurs. ───────────────── */
      meilleures5,
      pires5,
      secteurs,
      transactions,
      historique_indice: historiqueIndice,
      actualites: { phare, autres: autresActus },
      /* Brief v2 : cours de chaque valeur (« Votre séance », calculé à l'envoi,
         jamais stocké), courbe du jour du Composite, agenda des sept jours. */
      cours_seance: coursSeance(actions),
      intraday_indice: pointsIntraday(relevesIndice),
      agenda: construireAgenda({
        seance,
        dividendes: divAgenda,
        assemblees: agAgenda,
        dernierBulletin: dernierBoc?.[0]?.dernier_bulletin ?? null,
      }),
      /* Brief v3 : trio d'indices + YTD, compartiments Actions/Obligations,
         top 3 liquidité, dividendes à venir J+45 avec rendement net au cours
         du jour, avis/publications officiels et climat de marché 0-100. */
      indices_phares: construireIndicesPhares(indices, indicesDebutAnnee, seance),
      compartiments: construireCompartiments({
        actions,
        obligations: obligationsJour,
        instruments: instrumentsActions,
      }),
      top_capitaux: construireTopCapitaux(actions, 3),
      dividendes_a_venir: construireDividendesAVenir({
        seance,
        dividendes: divCalendrier,
        cours: coursSeance(actions),
        jours: 45,
        max: 6,
      }),
      publications_officielles: construirePublicationsOfficielles({
        seance,
        publications: publicationsRecentes,
        avisBoc: avisBocRecents,
        jours: 4,
        max: 3,
      }),
      climat_marche: construireClimatMarche(stressRows?.[0] ?? null, seance),
      duree_s: dureeVoix,
      /* Quelle voix a parlé, et pourquoi pas celle de l'auteur le cas échéant. */
      voix_moteur: voixMoteur,
      voix_raison: voixRaison,
      /* Ce dont a besoin le rendu animé (remotion/seance.tsx). Même lecture,
         mêmes variables que la voix : la version animée ne relit JAMAIS la
         base, elle ne fait que mettre en mouvement ces nombres-là. */
      video: {
        /* Le modèle du jour et l'angle retenu (recit.mjs), puis le PLAN :
           chaque scène, sa phrase, son début et sa durée mesurés sur la voix. */
        modele: RECIT.modele,
        angle: RECIT.angle,
        accroche: RECIT.accroche,
        faits: RECIT.faits,
        plan: PLAN,
        /* Toutes les valeurs cotées, pour la carte du marché (modèle mosaïque)
           et le classement des capitaux. */
        cotes: [...cotes]
          .sort((a, b) => b.variation_pct - a.variation_pct)
          .map((a) => ({ code: a.code, variation_pct: a.variation_pct, part_pct: (cap(a) / (T || 1)) * 100 })),
        indices: donneesRecit.indices,
        seconde: donneesRecit.seconde,
        volume: donneesRecit.volume,
        cours_lourde: donneesRecit.lourde.cours,
        meilleures: donneesRecit.meilleures.map(({ code, variation_pct }) => ({ code, variation_pct })),
        pires: donneesRecit.pires.map(({ code, variation_pct }) => ({ code, variation_pct })),
        part_baissiere_pct: partB,
        frise: [...cotes].sort((a, b) => cap(b) - cap(a)).slice(0, 8).map((a) => a.code),
        noms: Object.fromEntries(cotes.map((a) => [a.code, a.designation ?? a.code])),
      },
      /* Le texte lu voyage avec la fiche : la video n'ayant pas de sous-titres,
         c'est la seule transcription dont dispose un visiteur sourd, et le seul
         contenu indexable de la section. */
      texte: TEXTE,
      fichier: sortie,
      controles,
      /* Motif écrit : un refus doit se lire dans la fiche, pas seulement se deviner. */
      cloture,
      publiable,
    },
    null,
    2,
  ),
  'utf8',
);
console.log(
  publiable
    ? 'seance publiable'
    : 'SEANCE NON PUBLIABLE : ' +
        Object.entries(controles)
          .filter(([, v]) => !v)
          .map(([k]) => k)
          .join(', ') +
        (cloture.confirmee ? '' : ` (${cloture.raison})`),
);
