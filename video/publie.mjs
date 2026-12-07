/**
 * Publication de la video de seance : site, canal Telegram, Facebook, TikTok.
 *
 * La legende est composee a partir de seance.json, c'est-a-dire des memes
 * nombres que la voix et les images. Rien ici ne reformule le marche : si un
 * chiffre change, il change dans la video et dans la legende ensemble.
 *
 * DEUX REFUS DELIBERES :
 *  - une seance jugee non publiable par genere.mjs n'est jamais envoyee ;
 *  - une plateforme non configuree est ignoree sans faire echouer le cron.
 *    Seul l'echec d'une plateforme reellement configuree est rouge.
 *
 *   node publie.mjs
 */
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entetesSupabase } from './supabaseEntetes.mjs';
import { configR2, envoyerR2, urlR2 } from './r2.mjs';
import { sujet, texte, html, esc as echappe } from './brief.mjs';
import { marqueurBucket, publierChaine } from './chaineWhatsapp.mjs';
import { cheminDestination, cheminTermine } from './cloture.mjs';
import { creerReseaux, publierVideoLinkedIn, commentaireLinkedIn } from './reseaux.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.VIDEO_OUT || `${RACINE}/gan-harness/video`;
const FICHE = `${OUT}/seance.json`;

if (!existsSync(FICHE)) {
  console.error(`seance.json introuvable dans ${OUT} — lancer genere.mjs d'abord.`);
  process.exit(1);
}
const m = JSON.parse(readFileSync(FICHE, 'utf8'));
const VIDEO = m.fichier;
if (!existsSync(VIDEO)) {
  console.error(`video introuvable : ${VIDEO}`);
  process.exit(1);
}

if (!m.publiable) {
  const manque = Object.entries(m.controles)
    .filter(([, v]) => !v)
    .map(([k]) => k)
    .join(', ');
  console.log(`PUBLICATION ANNULEE — la seance ne passe pas les controles : ${manque}`);
  if (m.cloture && !m.cloture.confirmee) console.log(`  clôture : ${m.cloture.raison}`);
  console.log("Aucun envoi. Mieux vaut un jour sans video qu'un post public faux.");
  process.exit(0);
}

/* ----------------------------------------------------------- 1. legende */

const fr = (x, d = 2) => x.toFixed(d).replace('.', ',');
const sg = (x, d = 2) => `${x >= 0 ? '+' : '−'}${fr(Math.abs(x), d)}`;

const LEGENDE = [
  `BRVM — seance du ${m.date_fr}.`,
  m.composite
    ? `BRVM Composite ${sg(m.composite.variation_pct)} % a ${fr(m.composite.valeur)} points.`
    : '',
  `${m.hausses} hausses, ${m.baisses} baisses, ${m.stables} stables sur ${m.valeurs} valeurs.`,
  `${m.capitaux_estimes ? 'Environ ' : ''}${fr(m.capitaux_fcfa / 1e9)} Md FCFA echanges.`,
  `Plus forte hausse ${m.plus_forte_hausse.code} ${sg(m.plus_forte_hausse.variation_pct)} %, ` +
    `plus forte baisse ${m.plus_forte_baisse.code} ${sg(m.plus_forte_baisse.variation_pct)} %.`,
  'Chiffres issus de la seance officielle de la BRVM.',
  m.capitaux_estimes
    ? "Capitaux estimes par cours x titres, la valeur officielle n'etant pas publiee."
    : '',
  'Information de marche, pas un conseil en investissement.',
  'Analyse complete : westbourse.com',
  '#BRVM #Bourse #UEMOA #Abidjan #CoteDIvoire #Finance #Investissement #WESTBOURSE',
]
  .filter(Boolean)
  .join('\n');

const TITRE = `BRVM — seance du ${m.date_fr}`;
const octets = readFileSync(VIDEO);
console.log(`${TITRE} · ${(octets.length / 1e6).toFixed(2)} Mo · ${m.duree_s.toFixed(1)} s`);

const echecs = [];
let envois = 0;
/* Ce qui sera repris dans la notification du soir : une ligne par destination,
   redigee pour un humain qui ne lira pas les journaux du runner. */
const journal = [];

/* Quelle version part ? Écrit par rendu-anime.mjs. Un repli vers la vidéo
   fixe n'est pas une panne de publication — les chiffres sont les mêmes —
   mais il ne doit JAMAIS passer inaperçu : ce dépôt a déjà vécu une panne
   invisible de sept semaines derrière un workflow vert. */
/* Même règle pour la voix : un repli vers la voix de synthèse se dit. */
if (m.voix_moteur === 'elevenlabs') journal.push('Voix : voix de l’auteur (ElevenLabs)');
else if (m.voix_moteur === 'denise' && m.voix_raison && m.voix_raison !== 'ElevenLabs non configuré') {
  journal.push(`Voix de l’auteur EN ÉCHEC — voix de synthèse utilisée (${m.voix_raison})`);
}
if (m.rendu === 'remotion') journal.push('Rendu : version animée (Remotion)');
else if (m.rendu === 'repli-ffmpeg') {
  journal.push(`Rendu animé EN ÉCHEC — version fixe publiée (${m.rendu_raison ?? 'raison inconnue'})`);
}

/* -------------------------------------------------- 2. landing page --- */

/* La vidéo est hebergee dans le bucket public `seance-video` et lue par la
   landing. Cette etape passe AVANT les reseaux sociaux : le site doit etre
   servi meme quand aucune plateforme n'est configuree.

   Le fichier porte la date de la seance, jamais un nom fixe : chaque journee a
   son URL propre, donc aucun cache de CDN ne peut servir la video d'hier sous
   les chiffres d'aujourd'hui. Seul `derniere.json`, minuscule, est reecrit — et
   avec un cache court. */
/* Deux fichiers, dans cet ordre : les reglages propres au worker video (jeton
   et canal Telegram) vivent a cote de lui, ceux du site restent dans
   frontend/. Ne lire que le second laissait le canal muet alors que sa
   configuration etait bien presente — constate le 2026-09-08.

   La marque d'ordre d'octets est retiree : PowerShell 5.1 en ajoute une avec
   `Set-Content -Encoding utf8`, et la premiere cle du fichier devient alors
   introuvable. */
const envLocal = [`${RACINE}/video/.env.local`, `${RACINE}/frontend/.env.local`]
  .filter((f) => existsSync(f))
  .map((f) => readFileSync(f, 'utf8').replace(/^﻿/, ''))
  .join('\n');
const lire = (...cles) => {
  for (const k of cles) {
    if (process.env[k]) return process.env[k].trim();
    /* pas de variable nommee m ici : m est la fiche de seance, plus haut. */
    const trouve = envLocal.match(new RegExp('^' + k + '=(.*)$', 'm'));
    if (trouve) return trouve[1].trim().replace(/^"|"$/g, '');
  }
  return '';
};
const URL_SB = lire('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
const SERVICE = lire('SUPABASE_SERVICE_ROLE_KEY');
const BUCKET = 'seance-video';
/* Depuis le 2026-12-05, la vidéo, l'affiche et derniere.json vont sur
   Cloudflare R2 (clé `seance-video/<chemin>`, servie par R2_PUBLIC_URL) : le
   projet Supabase avait été restreint pour dépassement du stockage et du
   trafic sortant, que les vidéos consommaient. Sans configuration R2, ancien
   chemin Supabase. Les marqueurs de verrou restent chez Supabase. */
const R2 = configR2({
  R2_ACCOUNT_ID: lire('R2_ACCOUNT_ID'),
  R2_ACCESS_KEY_ID: lire('R2_ACCESS_KEY_ID'),
  R2_SECRET_ACCESS_KEY: lire('R2_SECRET_ACCESS_KEY'),
  R2_BUCKET: lire('R2_BUCKET'),
  R2_PUBLIC_URL: lire('R2_PUBLIC_URL'),
});
const publiqueSeance = (chemin) =>
  R2 ? urlR2(R2, `${BUCKET}/${chemin}`) : `${URL_SB}/storage/v1/object/public/${BUCKET}/${chemin}`;

/* VERROUS PAR DESTINATION. Depuis que la vidéo part à la fin de chaque
   `bdfin.yml` (déclenché plusieurs fois par séance), deux exécutions peuvent
   viser la même séance. Avant CHAQUE envoi irréversible, on prend un marqueur
   `publication/<séance>/<destination>.json` en création seule (409 s'il
   existe) : c'est la revérification juste avant l'envoi, et elle est
   atomique. Un envoi en échec retire son marqueur pour qu'une relance
   réessaie. Sans clé service (essai local), pas de verrou : comportement
   d'avant. */
const verrou = (destination) =>
  URL_SB && SERVICE
    ? marqueurBucket({ urlSupabase: URL_SB, entetes: entetesSupabase(SERVICE), seance: m.seance, chemin: cheminDestination(m.seance, destination) })
    : null;
/**
 * 'libre' (marqueur pris, ou pas de verrou), 'fait' (déjà publié pour cette
 * séance) ou 'illisible' (le stockage ne répond pas : on n'envoie PAS, et
 * c'est compté en échec — un doublon public ne se rattrape pas).
 */
const prendre = async (v, nom) => {
  if (!v) return 'libre';
  try {
    return (await v.creer()) ? 'libre' : 'fait';
  } catch (e) {
    console.error(`${nom} : verrou illisible — ${e.message}`);
    journal.push(`${nom} : ECHEC — verrou illisible (${e.message})`);
    return 'illisible';
  }
};

/* URL publique de la vidéo du jour, renseignée par l'étape 2 : la Chaîne
   WhatsApp (étape 3b) la fait télécharger par la passerelle. */
let urlVideoPublique = null;

const verrouSite = URL_SB && SERVICE ? verrou('site') : null;
const etatSite = URL_SB && SERVICE ? await prendre(verrouSite, 'Site') : null;
if (etatSite === 'illisible') {
  echecs.push('landing');
} else if (etatSite === 'fait') {
  /* Déjà hébergée pour cette séance : on ne réécrit pas (une relance aurait
     pu tirer un autre modèle). L'URL reste connue pour la Chaîne. */
  urlVideoPublique = publiqueSeance(`seance/${m.seance}.mp4`);
  console.log('Landing : deja hebergee pour cette seance — rien reecrit');
  journal.push('Site : déjà en ligne (relance ignorée)');
} else if (etatSite === 'libre') {
  try {
    const envoyer = async (chemin, corps, type, cache) => {
      if (R2) return envoyerR2(R2, `${BUCKET}/${chemin}`, corps, type, cache);
      const r = await fetch(`${URL_SB}/storage/v1/object/${BUCKET}/${chemin}`, {
        method: 'POST',
        headers: {
          ...entetesSupabase(SERVICE),
          'Content-Type': type,
          /* Constate le 2026-09-03 : ce service renvoie `no-cache` quoi qu'on
             envoie — teste en en-tete ET en champ multipart. L'en-tete reste
             la, correct, pour le jour ou il sera honore. Sans consequence sur
             la justesse : le chemin porte la date, donc un cache perime ne
             peut jamais afficher la video d'hier sous les chiffres du jour. */
          'cache-control': `max-age=${cache}`,
          /* upsert : relancer la meme seance remplace le fichier au lieu
             d'echouer sur un doublon. */
          'x-upsert': 'true',
        },
        body: corps,
      });
      if (!r.ok) throw new Error(`${chemin} → ${r.status} ${(await r.text()).slice(0, 200)}`);
    };
    const publique = publiqueSeance;

    const cheminVideo = `seance/${m.seance}.mp4`;
    await envoyer(cheminVideo, octets, 'video/mp4', 31536000);

    /* L'affiche est facultative : une vidéo sans vignette reste lisible, mais
       l'absence du fichier ne doit pas empecher la publication. */
    let affiche = null;
    const fAffiche = `${OUT}/affiche.jpg`;
    if (existsSync(fAffiche)) {
      const cheminAffiche = `seance/${m.seance}.jpg`;
      await envoyer(cheminAffiche, readFileSync(fAffiche), 'image/jpeg', 31536000);
      affiche = publique(cheminAffiche);
    }

    const url = publique(cheminVideo);
    urlVideoPublique = url;

    /* Version 16:9 du site (modèle verre), rendue de la MÊME lecture : un
       ajout, jamais une condition. Si elle manque ou si son envoi échoue, le
       site affiche la verticale et le reste de la publication continue. */
    let url_paysage = null, affiche_paysage = null;
    if (m.paysage && existsSync(m.paysage)) {
      try {
        const cheminPaysage = `seance/${m.seance}-paysage.mp4`;
        await envoyer(cheminPaysage, readFileSync(m.paysage), 'video/mp4', 31536000);
        const fAff = `${OUT}/affiche-paysage.jpg`;
        if (existsSync(fAff)) {
          await envoyer(`seance/${m.seance}-paysage.jpg`, readFileSync(fAff), 'image/jpeg', 31536000);
          affiche_paysage = publique(`seance/${m.seance}-paysage.jpg`);
        }
        url_paysage = publique(cheminPaysage);
        journal.push('Site : version 16:9 en ligne');
      } catch (e) {
        console.error(`Landing 16:9 : ECHEC — ${e.message}`);
        journal.push(`Site : version 16:9 EN ÉCHEC, verticale affichée — ${e.message}`);
      }
    } else if (m.paysage_raison) {
      journal.push(`Site : version 16:9 non rendue, verticale affichée (${m.paysage_raison})`);
    }

    /* `fichier` et `paysage` sont des chemins locaux sans interet pour le site,
       et qui trahiraient l'arborescence de la machine de build. On les
       remplace par les URL. */
    const { fichier, paysage, ...reste } = m;
    await envoyer(
      'derniere.json',
      JSON.stringify({ ...reste, url, affiche, url_paysage, affiche_paysage }, null, 2),
      'application/json',
      60,
    );
    console.log(`Landing : hebergee sur ${R2 ? 'R2' : 'Supabase'} (${url})`);
    journal.push(`Site : en ligne sur westbourse.com`);
    envois++;
  } catch (e) {
    console.error(`Landing : ECHEC — ${e.message}`);
    journal.push(`Site : ECHEC — ${e.message}`);
    echecs.push('landing');
    await verrouSite?.retirer().catch(() => {});
  }
} else {
  console.log('Landing : ignore (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY absents)');
}

/* ------------------------------------------------- 3. canal Telegram --- */

/* Canal public de diffusion, a ne pas confondre avec TELEGRAM_CHAT_ID, qui
   est la conversation privee ou part le recapitulatif d'exploitation. Deux
   destinations volontairement distinctes : les melanger ferait paraitre des
   journaux techniques devant le public.

   La video est envoyee en piece jointe, pas en lien : le format vertical se
   lit nativement dans Telegram, sans quitter l'application. */
/* `lire` et non process.env : le canal doit pouvoir etre essaye en local
   depuis .env.local avant d'etre confie au cron. */
const CANAL = lire('TELEGRAM_CANAL');
const JETON_TG = lire('TELEGRAM_BOT_TOKEN');
/* Renseigne apres publication dans le canal, puis transmis au worker de
   cloture pour qu'il renvoie la MEME video sans la televerser a nouveau. */
let fileIdVideo = null;

const verrouCanal = CANAL && JETON_TG ? verrou('telegram-canal') : null;
const etatCanal = CANAL && JETON_TG ? await prendre(verrouCanal, 'Canal Telegram') : null;
if (etatCanal === 'illisible') echecs.push('canal-telegram');
if (etatCanal === 'fait') {
  console.log('Canal Telegram : deja publie pour cette seance — rien envoye');
  journal.push('Canal Telegram : déjà publié (relance ignorée)');
}
if (etatCanal === 'libre') {
  try {
    const form = new FormData();
    form.set('chat_id', CANAL);
    form.set('video', new Blob([octets], { type: 'video/mp4' }), 'westbourse-seance.mp4');
    /* 1024 caracteres est le plafond d'une legende Telegram. La notre en fait
       environ 500 : la coupe n'est qu'un filet de securite. */
    form.set('caption', LEGENDE.slice(0, 1024));
    form.set('supports_streaming', 'true');

    const r = await fetch(`https://api.telegram.org/bot${JETON_TG}/sendVideo`, {
      method: 'POST',
      body: form,
    });
    const rep = await r.json().catch(() => ({}));
    /* Le message d'erreur de Telegram peut contenir l'URL appelee, donc le
       jeton : on ne relaie que la description. */
    if (!rep.ok) throw new Error(rep.description ?? `HTTP ${r.status}`);

    /* LE file_id EST CE QUI REND LA VIDEO SOUTENABLE EN PRIVE. Telegram permet
       de renvoyer un fichier deja televerse en ne citant que son identifiant :
       un televersement, N envois. Sans lui, adresser 1 Mo a chaque abonne
       serait autant de televersements, et l'envoi prive serait a deconseiller.
       Le worker de cloture le lit ensuite (TELEGRAM_VIDEO_FILE_ID). */
    fileIdVideo = rep.result?.video?.file_id ?? null;
    if (fileIdVideo) console.log(`  file_id : ${fileIdVideo.slice(0, 24)}…`);

    console.log(`Canal Telegram : publie (${CANAL})`);
    journal.push('Canal Telegram : publie');
    envois++;
  } catch (e) {
    console.error(`Canal Telegram : ECHEC — ${e.message}`);
    journal.push(`Canal Telegram : ECHEC — ${e.message}`);
    echecs.push('canal-telegram');
    await verrouCanal?.retirer().catch(() => {});
  }
} else if (etatCanal === null) {
  console.log('Canal Telegram : ignore (TELEGRAM_CANAL / TELEGRAM_BOT_TOKEN absents)');
}

/* --------------------------------------------- 3b. Chaîne WhatsApp --- */

/* Chaîne publique WESTBOURSE, publiée par la passerelle WAHA (non officielle).
   La vidéo n'est pas renvoyée : la passerelle la télécharge depuis le bucket,
   d'où la dépendance à l'étape 2. Un marqueur par séance empêche une relance
   manuelle du workflow de publier deux fois (voir chaineWhatsapp.mjs). */
const WAHA_URL = lire('WAHA_URL');
const WAHA_CLE = lire('WAHA_API_KEY');
const CHAINE_ID = lire('WHATSAPP_CHAINE_ID');

if (WAHA_URL && WAHA_CLE && CHAINE_ID && urlVideoPublique) {
  try {
    const etat = await publierChaine({
      m,
      urlVideo: urlVideoPublique,
      waha: { url: WAHA_URL, cle: WAHA_CLE },
      chaineId: CHAINE_ID,
      marqueur: marqueurBucket({ urlSupabase: URL_SB, entetes: entetesSupabase(SERVICE), seance: m.seance }),
    });
    console.log(`Chaîne WhatsApp : ${etat === 'publie' ? 'publiee' : 'deja publiee pour cette seance — rien envoye'}`);
    journal.push(`Chaîne WhatsApp : ${etat === 'publie' ? 'publiée' : 'déjà publiée (relance ignorée)'}`);
    if (etat === 'publie') envois++;
  } catch (e) {
    console.error(`Chaîne WhatsApp : ECHEC — ${e.message}`);
    journal.push(`Chaîne WhatsApp : ECHEC — ${e.message}`);
    echecs.push('chaine-whatsapp');
  }
} else if (WAHA_URL && WAHA_CLE && CHAINE_ID) {
  // Configurée mais sans vidéo hébergée : l'échec du site est déjà compté.
  console.log("Chaîne WhatsApp : ignoree (video non hebergee, voir l'etape site)");
  journal.push('Chaîne WhatsApp : non publiée (vidéo non hébergée)');
} else {
  console.log('Chaîne WhatsApp : ignoree (WAHA_URL / WAHA_API_KEY / WHATSAPP_CHAINE_ID absents)');
}

/* ---------------------------------------------------------- 4. Facebook */

/* Video de Page via l'API Graph. L'hote graph-video est celui prevu pour les
   televersements ; graph tout court fonctionne mais n'est pas garanti sur les
   fichiers volumineux. */
const FB_PAGE = process.env.FB_PAGE_ID;
const FB_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN;
const FB_V = process.env.FB_API_VERSION || 'v21.0';

const verrouFb = FB_PAGE && FB_TOKEN ? verrou('facebook') : null;
const etatFb = FB_PAGE && FB_TOKEN ? await prendre(verrouFb, 'Facebook') : null;
if (etatFb === 'illisible') echecs.push('facebook');
if (etatFb === 'fait') {
  console.log('Facebook : deja publie pour cette seance — rien envoye');
  journal.push('Facebook : déjà publié (relance ignorée)');
}
if (etatFb === 'libre') {
  try {
    const brouillon = process.env.FB_BROUILLON === 'true';
    const form = new FormData();
    form.set('access_token', FB_TOKEN);
    form.set('title', TITRE);
    form.set('description', LEGENDE);
    /* FB_BROUILLON=true depose sur la Page sans publier. */
    form.set('published', brouillon ? 'false' : 'true');
    form.set('source', new Blob([octets], { type: 'video/mp4' }), 'westbourse-seance.mp4');

    const r = await fetch(`https://graph-video.facebook.com/${FB_V}/${FB_PAGE}/videos`, {
      method: 'POST',
      body: form,
    });
    const rep = await r.json().catch(() => ({}));
    if (!r.ok || rep.error) {
      throw new Error(`${r.status} ${rep.error?.message ?? JSON.stringify(rep).slice(0, 300)}`);
    }
    console.log(`Facebook : ${brouillon ? 'depose' : 'publie'} (id ${rep.id})`);
    journal.push(`Facebook : ${brouillon ? 'brouillon depose' : 'publie'}`);
    envois++;
  } catch (e) {
    console.error(`Facebook : ECHEC — ${e.message}`);
    journal.push(`Facebook : ECHEC — ${e.message}`);
    echecs.push('facebook');
    await verrouFb?.retirer().catch(() => {});
  }
} else if (etatFb === null) {
  console.log('Facebook : ignore (FB_PAGE_ID / FB_PAGE_ACCESS_TOKEN absents)');
}

/* ---------------------------------------------------------- 4b. LinkedIn */

/* Profil LinkedIn de l'exploitant, connecté depuis /admin/reseaux (jeton dans
   `social_tokens`, 60 jours, alerte quotidienne de sante:reseaux à J-10). Un
   verrou par séance dans `publications_sociales` : relancer le workflow ne
   republie pas. Une connexion absente ou coupée est ignorée ; un jeton expiré
   ou une API qui refuse est un ECHEC, donc dans le récapitulatif du soir. */
const reseaux = URL_SB && SERVICE ? creerReseaux({ urlSupabase: URL_SB, service: SERVICE }) : null;

if (reseaux) {
  try {
    const j = await reseaux.jeton('linkedin');
    if (!j.ok) {
      console.log(`LinkedIn : ignore (${j.raison})`);
      if (j.alerter) {
        journal.push(`LinkedIn : ECHEC — ${j.raison}`);
        echecs.push('linkedin');
      }
    } else if (!j.compteId) {
      throw new Error('identifiant du profil absent, reconnectez LinkedIn');
    } else if (!(await reseaux.prendreVerrou(m.seance, 'linkedin'))) {
      console.log('LinkedIn : deja publiee pour cette seance — rien envoye');
      journal.push('LinkedIn : déjà publiée (relance ignorée)');
    } else {
      try {
        const urn = await publierVideoLinkedIn({
          token: j.token,
          auteur: j.compteId,
          octets,
          commentaire: commentaireLinkedIn(LEGENDE),
          titre: TITRE,
        });
        await reseaux.terminer(m.seance, 'linkedin', { statut: 'publie', postId: urn });
        console.log(`LinkedIn : publiee (${urn})`);
        journal.push('LinkedIn : publiée');
        envois++;
      } catch (e) {
        await reseaux.terminer(m.seance, 'linkedin', { statut: 'echec', erreur: e.message });
        throw e;
      }
    }
  } catch (e) {
    console.error(`LinkedIn : ECHEC — ${e.message}`);
    journal.push(`LinkedIn : ECHEC — ${e.message}`);
    echecs.push('linkedin');
  }
} else {
  console.log('LinkedIn : ignore (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY absents)');
}

/* ------------------------------------------------------------ 5. TikTok */

/* Deux chemins selon l'etat de l'application developpeur :
   - inbox  : depose un brouillon dans l'appli, l'utilisateur finit la
              publication. Fonctionne avec la portee video.upload, sans audit.
   - direct : publie reellement. Exige la portee video.publish ET une
              application auditee par TikTok.
   Le defaut est inbox parce que c'est le seul qui fonctionne sans audit :
   mieux vaut un chemin qui marche qu'un chemin rouge tous les jours. */
const TT_MODE = process.env.TIKTOK_MODE || 'inbox';
const TT_PRIVACITE = process.env.TIKTOK_PRIVACY || 'PUBLIC_TO_EVERYONE';

/* Un jeton d'acces TikTok expire en 24 heures. Fige dans un secret, il rendrait
   le cron rouge des le deuxieme jour. On echange donc le jeton de
   rafraichissement a chaque execution, quand il est fourni ; TIKTOK_ACCESS_TOKEN
   ne sert plus qu'aux essais manuels a chaud. */
const rafraichirTikTok = async () => {
  const cle = process.env.TIKTOK_CLIENT_KEY;
  const secret = process.env.TIKTOK_CLIENT_SECRET;
  const refresh = process.env.TIKTOK_REFRESH_TOKEN;
  if (!cle || !secret || !refresh) return process.env.TIKTOK_ACCESS_TOKEN || null;

  const r = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: cle,
      client_secret: secret,
      grant_type: 'refresh_token',
      refresh_token: refresh,
    }),
  });
  const rep = await r.json().catch(() => ({}));
  if (!r.ok || !rep.access_token) {
    throw new Error(
      `rafraichissement → ${r.status} ${rep.error_description ?? rep.error ?? JSON.stringify(rep).slice(0, 200)}`,
    );
  }
  /* TikTok fait tourner le jeton de rafraichissement. S'il change et que le
     secret n'est pas mis a jour, la chaine casse silencieusement dans un an
     ou dans un jour. On le dit fort plutot que de le decouvrir en panne. */
  if (rep.refresh_token && rep.refresh_token !== refresh) {
    console.warn(
      'TikTok : le jeton de rafraichissement a change. Mettre a jour le secret ' +
        'TIKTOK_REFRESH_TOKEN, sinon la prochaine execution echouera.',
    );
  }
  return rep.access_token;
};

/* Source du jeton : `social_tokens` d'abord (connexion faite depuis
   /admin/reseaux, rafraîchie et réécrite en un seul endroit). Les secrets
   TIKTOK_* ne servent plus que tant que la table n'est pas en service —
   migration absente ou compte jamais connecté. Une publication COUPÉE par
   l'exploitant ne retombe pas sur les secrets : couper, c'est couper. */
let TT_TOKEN = null;
let ttParTable = false;
let ttDecide = false;
let ttDepose = false;
let ttCoupe = false;
try {
  const j = reseaux ? await reseaux.jeton('tiktok') : { ok: false, table: false };
  if (j.ok) {
    TT_TOKEN = j.token;
    ttParTable = true;
  } else if (j.table === false || j.raison === 'compte non connecté') {
    TT_TOKEN = await rafraichirTikTok();
  } else {
    ttDecide = true;
    ttCoupe = Boolean(j.coupe);
    console.log(`TikTok : ignore (${j.raison})`);
    if (j.alerter) {
      journal.push(`TikTok : ECHEC — ${j.raison}`);
      echecs.push('tiktok');
    }
  }
} catch (e) {
  console.error(`TikTok : ECHEC — ${e.message}`);
  echecs.push('tiktok');
}
const tt = async (chemin, corps) => {
  const r = await fetch(`https://open.tiktokapis.com/v2${chemin}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TT_TOKEN}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(corps),
  });
  const rep = await r.json().catch(() => ({}));
  const code = rep.error?.code;
  if (!r.ok || (code && code !== 'ok')) {
    throw new Error(
      `${chemin} → ${r.status} ${rep.error?.message ?? JSON.stringify(rep).slice(0, 300)}`,
    );
  }
  return rep.data ?? {};
};

/* Compte connecté depuis /admin/reseaux : la vidéo est PRÉPARÉE, pas publiée.
   Les règles d'audit de TikTok (Content Sharing Guidelines) exigent à chaque
   envoi un choix explicite — visibilité, interactions, déclaration commerciale
   — fait par l'exploitant sur /admin/reseaux/tiktok. TikTok ira chercher la
   vidéo sur westbourse.com (domaine vérifié), qui relaie le bucket. */
if (TT_TOKEN && ttParTable) {
  const site = (lire('SITE_URL') || 'https://www.westbourse.com').replace(/\/+$/, '');
  try {
    const nouveau = await reseaux.proposer(m.seance, 'tiktok', {
      type: 'video',
      titre: LEGENDE.slice(0, 2200),
      media: [`${site}/api/seance/${m.seance}/video.mp4`],
      duree_s: m.duree_s ?? null,
    });
    const libelle = nouveau
      ? `à valider sur ${site}/admin/reseaux/tiktok`
      : 'déjà préparée pour cette séance (relance ignorée)';
    console.log(`TikTok : ${libelle}`);
    journal.push(`TikTok : ${libelle}`);
  } catch (e) {
    console.error(`TikTok : ECHEC — ${e.message}`);
    journal.push(`TikTok : ECHEC — ${e.message}`);
    echecs.push('tiktok');
  }
  TT_TOKEN = null;
  ttDecide = true;
}

if (TT_TOKEN) {
  try {
    const taille = octets.length;
    /* Un seul morceau : la video pese quelques Mo, tres en dessous du seuil
       a partir duquel TikTok impose un decoupage. */
    const source_info = {
      source: 'FILE_UPLOAD',
      video_size: taille,
      chunk_size: taille,
      total_chunk_count: 1,
    };
    const corps =
      TT_MODE === 'direct'
        ? {
            post_info: {
              title: LEGENDE.slice(0, 2200),
              privacy_level: TT_PRIVACITE,
              disable_comment: false,
              disable_duet: false,
              disable_stitch: false,
            },
            source_info,
          }
        : { source_info };

    const init = await tt(
      TT_MODE === 'direct' ? '/post/publish/video/init/' : '/post/publish/inbox/video/init/',
      corps,
    );

    const up = await fetch(init.upload_url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Range': `bytes 0-${taille - 1}/${taille}`,
      },
      body: octets,
    });
    if (!up.ok) {
      throw new Error(`televersement → ${up.status} ${(await up.text()).slice(0, 300)}`);
    }

    if (ttParTable) await reseaux.terminer(m.seance, 'tiktok', { statut: 'publie', postId: init.publish_id });
    /* Déposé : une erreur après ce point (lecture du statut) ne doit plus
       repasser la ligne en `echec`, sinon une relance déposerait un doublon. */
    ttDepose = true;
    const etat = await tt('/post/publish/status/fetch/', { publish_id: init.publish_id });
    console.log(
      `TikTok : ${TT_MODE === 'direct' ? 'publie' : 'depose en brouillon'} ` +
        `(${init.publish_id}, statut ${etat.status ?? 'inconnu'})`,
    );
    if (TT_MODE !== 'direct') {
      console.log("  → a valider depuis la boite de reception de l'appli TikTok.");
    }
    journal.push(
      TT_MODE === 'direct'
        ? 'TikTok : publie'
        : "TikTok : brouillon depose — A VALIDER dans l'appli (boite de reception)",
    );
    envois++;
  } catch (e) {
    console.error(`TikTok : ECHEC — ${e.message}`);
    journal.push(`TikTok : ECHEC — ${e.message}`);
    echecs.push('tiktok');
    if (ttParTable && !ttDepose) await reseaux.terminer(m.seance, 'tiktok', { statut: 'echec', erreur: e.message }).catch(() => {});
  }
} else if (!echecs.includes('tiktok') && !ttDecide) {
  console.log('TikTok : ignore (ni TIKTOK_REFRESH_TOKEN ni TIKTOK_ACCESS_TOKEN)');
}

/* ------------------------------------------- 5b. Relais WhatsApp exploitant */

/**
 * DUPLICATION ASSUMÉE ENTRE 3 PAQUETS :
 *   1. `frontend/lib/server/whatsappExploitant.ts`
 *   2. `scraper/src/social/relaisWhatsapp.ts`
 *   3. `video/publie.mjs` (ici)
 * Règles identiques : `auto` vaut `false` par défaut ; clé `""` présente dans
 * `ops_settings` = désactivation explicite (sans repli env) ; destinataire
 * limité aux conversations privées (`@c.us`, `@s.whatsapp.net`, `@lid`) ;
 * « couper, c'est couper » si `ttCoupe` ; cadence 2–4 s entre vidéo et texte ;
 * si la vidéo part et seul le texte échoue, le verrou reste posé.
 */
const estConversationPriveeWa = (chatId) => /^[0-9]+@(c\.us|s\.whatsapp\.net|lid)$/.test(chatId);
const pauseCadenceWa = () => new Promise((r) => setTimeout(r, 2000 + Math.floor(Math.random() * 2000)));

const lireRelaisWhatsappExploitant = async () => {
  const envChat = lire('WHATSAPP_EXPLOITANT_CHAT_ID') || null;
  let destPresente = false;
  let destReglage = null;
  let auto = false;
  if (URL_SB && SERVICE) {
    try {
      const r = await fetch(
        `${URL_SB}/rest/v1/ops_settings?cle=in.(tiktok_whatsapp_destinataire,tiktok_whatsapp_auto)&select=cle,valeur`,
        { headers: entetesSupabase(SERVICE), signal: AbortSignal.timeout(10_000) },
      );
      if (r.ok) {
        const rows = await r.json();
        for (const row of rows) {
          if (row.cle === 'tiktok_whatsapp_destinataire') {
            destPresente = true;
            if (typeof row.valeur === 'string') {
              const s = row.valeur.trim();
              destReglage = s && estConversationPriveeWa(s) ? s : null;
            }
          }
          if (row.cle === 'tiktok_whatsapp_auto' && typeof row.valeur === 'boolean') {
            auto = row.valeur;
          }
        }
      }
    } catch {
      /* meilleur effort : fallback env si pas de clé lue */
    }
  }
  if (destPresente) {
    return { dest: destReglage, auto: destReglage ? auto : false };
  }
  const destEnv = envChat && estConversationPriveeWa(envChat) ? envChat : null;
  return { dest: destEnv, auto };
};

const relaisWa = ttCoupe ? { dest: null, auto: false } : await lireRelaisWhatsappExploitant();
if (!ttCoupe && relaisWa.dest && reseaux && !ttParTable && !ttDepose && urlVideoPublique) {
  const site = (lire('SITE_URL') || 'https://www.westbourse.com').replace(/\/+$/, '');
  await reseaux
    .proposer(m.seance, 'tiktok', {
      type: 'video',
      titre: LEGENDE.slice(0, 2200),
      media: [`${site}/api/seance/${m.seance}/video.mp4`],
      duree_s: m.duree_s ?? null,
    })
    .catch(() => {});
}

if (!ttCoupe && relaisWa.auto && relaisWa.dest && WAHA_URL && WAHA_CLE && urlVideoPublique) {
  const verrouWaExpl = verrou('whatsapp-exploitant');
  const etatWaExpl = await prendre(verrouWaExpl, 'Relais WhatsApp exploitant');
  if (etatWaExpl === 'fait') {
    console.log('WhatsApp exploitant (relais TikTok) : déjà envoyé pour cette séance');
    journal.push('WhatsApp exploitant : déjà envoyé (relance ignorée)');
  } else if (etatWaExpl === 'libre') {
    let videoEnvoyee = false;
    try {
      const baseWaha = WAHA_URL.replace(/\/+$/, '');
      const headersWaha = { 'X-Api-Key': WAHA_CLE, 'Content-Type': 'application/json' };
      const rVid = await fetch(`${baseWaha}/api/sendVideo`, {
        method: 'POST',
        headers: headersWaha,
        body: JSON.stringify({
          session: process.env.WAHA_SESSION || 'default',
          chatId: relaisWa.dest,
          file: { url: urlVideoPublique, mimetype: 'video/mp4', filename: `westbourse-seance-${m.seance}.mp4` },
          caption: `🎬 Vidéo TikTok prête · séance du ${m.date_fr}\n⬇️ Enregistrez la vidéo puis copiez le message suivant.`,
          convert: false,
        }),
        signal: AbortSignal.timeout(180_000),
      });
      if (!rVid.ok) throw new Error(`sendVideo HTTP ${rVid.status}`);
      videoEnvoyee = true;

      await pauseCadenceWa();

      const rTxt = await fetch(`${baseWaha}/api/sendText`, {
        method: 'POST',
        headers: headersWaha,
        body: JSON.stringify({
          session: process.env.WAHA_SESSION || 'default',
          chatId: relaisWa.dest,
          text: LEGENDE.slice(0, 4096),
          linkPreview: false,
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!rTxt.ok) throw new Error(`sendText HTTP ${rTxt.status}`);

      console.log('WhatsApp exploitant (relais TikTok) : vidéo + hashtags envoyés');
      journal.push('WhatsApp exploitant (relais TikTok) : envoyé');
    } catch (e) {
      console.error(`WhatsApp exploitant : ECHEC — ${e.message}`);
      journal.push(`WhatsApp exploitant : ${videoEnvoyee ? 'vidéo partie, texte en échec' : 'non envoyé'} (${e.message})`);
      // Ne retirer le verrou que si la vidéo n'est PAS partie : évite tout doublon vidéo sur relance.
      if (!videoEnvoyee) await verrouWaExpl?.retirer().catch(() => {});
    }
  }
}

/* ------------------------------------------------- 6. notification du soir */

/* Pourquoi cette etape existe. TikTok en mode `inbox` depose un BROUILLON : la
   video n'est publiee que si quelqu'un ouvre l'appli et valide. Un cron muet
   rendrait donc ce mode inutilisable — personne ne se souvient d'un geste
   quotidien dont rien ne l'avertit. La notification est ce qui rend le choix
   du brouillon tenable, plutot que theorique.
   Meme canaux que le reste du projet ; sans configuration, on se tait. */
/* ---- Le brief de clôture ----------------------------------------------
   Ce message partait jusqu'ici avec, pour tout contenu, la date, le décompte
   hausses/baisses et les lignes du JOURNAL D'EXPLOITATION — « Canal Telegram :
   publie » se lisait donc comme une phrase du brief. Deux choses étaient en
   cause : le journal n'avait rien à faire dans le corps, et le corps n'avait
   rien d'un brief.

   Ce qu'un brief de clôture doit porter, et que la légende Telegram portait
   déjà : le niveau de l'indice ET sa variation, la respiration du marché
   (hausses / baisses / stables), les capitaux traités, les valeurs qui ont
   mené la séance des deux côtés, et la concentration — la part du premier
   échange dans le total, seul chiffre qui dise si la séance s'est jouée sur
   un titre ou sur le marché.

   Rien n'est calculé ici : tout vient de `seance.json`, c'est-à-dire de la
   MÊME lecture que les images et la voix de la vidéo. Une seconde source
   serait une seconde chance de se contredire. */

/* Le brief vit dans son propre module : il a grossi d'une poignée de lignes
   à une vraie publication, et sa mise en page n'a rien à faire au milieu de
   la logique de publication.  ne fait que composer — il ne
   lit rien, n'envoie rien, et se teste seul. */
const SUJET = sujet(m);
const briefTexte = texte(m);
const briefHtml = () => html(m);

const notifier = async (texte, html, sujet) => {
  const jeton = lire("TELEGRAM_BOT_TOKEN");
  const salon = lire("TELEGRAM_CHAT_ID");
  if (jeton && salon) {
    try {
      await fetch(`https://api.telegram.org/bot${jeton}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: salon, text: texte, disable_web_page_preview: true }),
      });
    } catch (e) {
      console.error(`Telegram : ${e.message}`);
    }
  }
  const resend = lire("RESEND_API_KEY");
  const de = lire("ALERTS_EMAIL_FROM");
  const a = lire("ALERTS_EMAIL_TO");
  if (resend && de && a) {
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: de,
          to: a.split(',').map((x) => x.trim()),
          // Le sujet porte le chiffre : un objet qui dit seulement « séance
          // du … » oblige à ouvrir pour apprendre quoi que ce soit.
          subject: sujet,
          text: texte,
          ...(html ? { html } : {}),
        }),
      });
    } catch (e) {
      console.error(`Resend : ${e.message}`);
    }
  }
};

/* Le brief d'abord, le journal d'exploitation ENSUITE et clairement séparé.
   Les mêler, c'était faire lire « Canal Telegram : publie » comme une phrase
   du brief. L'exploitant a toujours besoin de savoir où la vidéo est partie ;
   le lecteur n'a pas à le subir au milieu des chiffres. */
const journalLignes = journal.length ? journal : ['Aucune destination configurée.'];

const corpsTexte = [
  briefTexte,
  '',
  '— — —',
  'Diffusion :',
  ...journalLignes.map((l) => `  ${l}`),
].join('\n');

const corpsHtml = [
  briefHtml(),
  '<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:600px;margin:16px auto 0;color:#9aa0a6;font-size:11px">',
  '<p style="margin:0 0 4px;letter-spacing:.06em;text-transform:uppercase">Diffusion</p>',
  journalLignes.map((l) => `<p style="margin:0 0 2px">${echappe(l)}</p>`).join(''),
  '</div>',
].join('');

/* Une seule notification d'exploitation par séance, même si plusieurs
   passages publient chacun une partie. Verrou illisible : on notifie quand
   même — un doublon vers l'exploitant vaut mieux qu'un silence. */
const etatNotif = await prendre(verrou('notification'), 'Notification du soir');
if (etatNotif !== 'fait') await notifier(corpsTexte, corpsHtml, SUJET);
else console.log('Notification du soir : deja envoyee pour cette seance');

/* ------------------------------------------------------------- 7. bilan */

if (echecs.length) {
  console.error(`Echec de publication : ${echecs.join(', ')}`);
  process.exit(1);
}

/* Séance entièrement publiée : la porte (porte.mjs) ne relancera plus le
   rendu pour elle. Posé seulement sans AUCUN échec, sinon une relance doit
   pouvoir compléter ; les verrous par destination empêchent les doublons. */
if (URL_SB && SERVICE) {
  try {
    await marqueurBucket({ urlSupabase: URL_SB, entetes: entetesSupabase(SERVICE), seance: m.seance, chemin: cheminTermine(m.seance) }).creer();
  } catch (e) {
    console.error(`Marqueur de séance publiée non posé — ${e.message}`);
  }
}
if (envois === 0) {
  console.log('Aucune plateforme configuree — video generee, rien envoye.');
}

/* Transmission du file_id a l'etape suivante du workflow.
   GITHUB_OUTPUT plutot qu'un fichier a nous : c'est le canal prevu entre deux
   etapes d'un meme job, et il disparait avec l'execution — un identifiant
   Telegram n'a aucune raison de survivre a la seance qu'il designe. */
if (fileIdVideo && process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `video_file_id=${fileIdVideo}\n`, 'utf8');
}
