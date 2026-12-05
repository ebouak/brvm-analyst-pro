#!/usr/bin/env node
/**
 * Copie idempotente des vidéos existantes de Supabase Storage vers Cloudflare R2.
 *
 *   node migrer-r2.mjs                          lecture à blanc (tous les buckets)
 *   node migrer-r2.mjs --ecrire                 copie réellement vers R2
 *   node migrer-r2.mjs --bucket academy-lecon0  un seul bucket
 *
 * NE SUPPRIME RIEN sur Supabase Storage : copie seule jusqu'à vérification
 * complète de la lecture en production.
 *
 * Routage strict des buckets R2 (aligné sur frontend/lib/server/r2.ts) :
 *   - seance-video   → R2_BUCKET (public, media.westbourse.com), sans les
 *                      marqueurs chaine/ et publication/ qui restent sur Supabase
 *   - academy-lecon0 → R2_BUCKET (public, media.westbourse.com)
 *   - academy-videos → R2_BUCKET_PRIVE (privé, SANS domaine public, URLs présignées)
 *
 * Clé R2 : `<bucket Supabase>/<chemin>` (ex. `academy-lecon0/sgi-simulateur.mp4`).
 */
import { pathToFileURL } from 'node:url';
import { envoyerR2, tailleR2 } from './r2.mjs';
import { entetesSupabase } from './supabaseEntetes.mjs';

export const BUCKETS_MIGRABLES = ['seance-video', 'academy-lecon0', 'academy-videos'];

const MIME_PAR_EXT = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  json: 'application/json; charset=utf-8',
  vtt: 'text/vtt; charset=utf-8',
  mp3: 'audio/mpeg',
  pdf: 'application/pdf',
};

/** Détermine si un objet Supabase doit être copié vers R2. */
export function doitCopier(bucket, nom) {
  if (!nom || nom === '.emptyFolderPlaceholder' || nom.endsWith('/.emptyFolderPlaceholder')) {
    return false;
  }
  if (bucket === 'seance-video') {
    if (nom.startsWith('chaine/') || nom.startsWith('publication/')) return false;
  }
  return true;
}

/** Retourne le bucket R2 cible (`public` ou `prive`) pour un bucket Supabase. */
export function destinationR2(bucket, { bucketPublic, bucketPrive }) {
  if (bucket === 'seance-video' || bucket === 'academy-lecon0') {
    if (!bucketPublic) throw new Error('R2_BUCKET (public) requis.');
    return { cible: 'public', bucketR2: bucketPublic };
  }
  if (bucket === 'academy-videos') {
    if (!bucketPrive) throw new Error('R2_BUCKET_PRIVE (privé) requis pour academy-videos.');
    if (bucketPrive === bucketPublic) {
      throw new Error('R2_BUCKET_PRIVE doit être distinct de R2_BUCKET (risque d’exposition publique).');
    }
    return { cible: 'prive', bucketR2: bucketPrive };
  }
  throw new Error(`Bucket inconnu : ${bucket}`);
}

/** Déduit le Content-Type d'après l'extension. */
export function typeMime(nom) {
  const ext = nom.split('.').pop()?.toLowerCase() ?? '';
  return MIME_PAR_EXT[ext] ?? 'application/octet-stream';
}

/** Durée de cache HTTP (secondes) selon la nature de l'objet. */
export function cacheSecondes(bucket, nom) {
  if (bucket === 'seance-video' && nom === 'derniere.json') return 300;
  if (bucket === 'academy-videos') return 3600;
  return 31536000;
}

/**
 * Réécrit les URLs Supabase Storage dans `seance-video/derniere.json` vers
 * `R2_PUBLIC_URL/seance-video/...` afin que la page d'accueil lise le MP4 et
 * l'affiche depuis R2 (zéro trafic sortant Supabase).
 */
export function reecrireDerniereJson(texte, urlSupabase, urlPubliqueR2) {
  const ancien = `${urlSupabase.replace(/\/$/, '')}/storage/v1/object/public/seance-video/`;
  const nouveau = `${urlPubliqueR2.replace(/\/$/, '')}/seance-video/`;
  const donnees = JSON.parse(texte);
  const champs = ['url', 'affiche', 'url_paysage', 'affiche_paysage'];
  for (const champ of champs) {
    if (typeof donnees[champ] === 'string' && donnees[champ].startsWith(ancien)) {
      donnees[champ] = nouveau + donnees[champ].slice(ancien.length);
    }
  }
  return JSON.stringify(donnees, null, 2);
}

/** Encode chaque segment d'un chemin d'objet Storage sans toucher aux `/`. */
export function encoderChemin(nom) {
  return nom.split('/').map(encodeURIComponent).join('/');
}

/** Liste récursivement les objets d'un bucket Supabase Storage. */
async function listerSupabase(urlSb, entetes, bucket, prefixe = '') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${urlSb}/storage/v1/object/list/${bucket}`, {
      method: 'POST',
      headers: { ...entetes, 'content-type': 'application/json' },
      body: JSON.stringify({
        prefix: prefixe,
        limit: 1000,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });
    const texte = await r.text();
    if (!r.ok) throw new Error(`Liste ${bucket}/${prefixe} : HTTP ${r.status} ${texte.slice(0, 200)}`);
    const page = texte ? JSON.parse(texte) : [];
    for (const o of page) {
      const nom = prefixe ? `${prefixe}/${o.name}` : o.name;
      if (o.id === null) out.push(...(await listerSupabase(urlSb, entetes, bucket, nom)));
      else out.push({ nom, taille: Number(o.metadata?.size ?? 0) });
    }
    if (page.length < 1000) return out;
  }
}

/** Télécharge un objet (bucket public ou privé) depuis Supabase Storage. */
async function telechargerSupabase(urlSb, entetes, bucket, nom) {
  const r = await fetch(`${urlSb}/storage/v1/object/${bucket}/${encoderChemin(nom)}`, {
    method: 'GET',
    headers: entetes,
  });
  if (!r.ok) {
    throw new Error(`Téléchargement ${bucket}/${nom} : HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  }
  return Buffer.from(await r.arrayBuffer());
}

const mo = (octets) => (octets / 1048576).toFixed(1);

async function main() {
  const urlSb = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
  const cleSb = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  const compte = process.env.R2_ACCOUNT_ID ?? '';
  const cleAcces = process.env.R2_ACCESS_KEY_ID ?? '';
  const secret = process.env.R2_SECRET_ACCESS_KEY ?? '';
  const bucketPublic = process.env.R2_BUCKET ?? '';
  const bucketPrive = process.env.R2_BUCKET_PRIVE ?? '';
  const urlPublique = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '');

  if (!urlSb || !cleSb) {
    console.error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.');
    process.exit(1);
  }
  if (!compte || !cleAcces || !secret || !bucketPublic || !urlPublique) {
    console.error('Configuration R2 incomplète (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL).');
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const ecrire = args.includes('--ecrire');
  const iBucket = args.indexOf('--bucket');
  const choixBucket = iBucket >= 0 ? args[iBucket + 1] : 'tous';
  const buckets = choixBucket === 'tous' ? BUCKETS_MIGRABLES : [choixBucket];

  // Valide toutes les destinations avant de lancer le moindre transfert.
  for (const b of buckets) destinationR2(b, { bucketPublic, bucketPrive });

  // Une clé sb_secret_ est refusée si le User-Agent ressemble à un navigateur.
  const entetesSb = { ...entetesSupabase(cleSb), 'user-agent': 'westbourse-migrer-r2/1' };

  console.log(`${ecrire ? 'COPIE RÉELLE → R2' : 'LECTURE À BLANC'} (aucune suppression Supabase) — buckets : ${buckets.join(', ')}`);

  let totalCopies = 0;
  let totalOctetsCopies = 0;
  let totalDejaPresents = 0;
  let totalIgnores = 0;

  for (const bucket of buckets) {
    const dest = destinationR2(bucket, { bucketPublic, bucketPrive });
    const cfgR2 = { compte, cleAcces, secret, bucket: dest.bucketR2, urlPublique };
    const tous = await listerSupabase(urlSb, entetesSb, bucket);
    const aTraiter = tous.filter((o) => doitCopier(bucket, o.nom));
    const ignores = tous.length - aTraiter.length;
    totalIgnores += ignores;

    let copiesBucket = 0;
    let octetsBucket = 0;
    let dejaBucket = 0;

    console.log(`\n[${bucket} → ${dest.bucketR2} (${dest.cible})] ${tous.length} objets sur Supabase, ${aTraiter.length} éligibles (${ignores} ignorés)`);

    for (const objet of aTraiter) {
      const cleR2 = `${bucket}/${objet.nom}`;
      const estDerniere = bucket === 'seance-video' && objet.nom === 'derniere.json';
      const tailleDistante = await tailleR2(cfgR2, cleR2);

      if (!estDerniere && tailleDistante !== null && tailleDistante === objet.taille) {
        dejaBucket++;
        totalDejaPresents++;
        continue;
      }

      if (!ecrire) {
        copiesBucket++;
        octetsBucket += objet.taille;
        totalCopies++;
        totalOctetsCopies += objet.taille;
        const motif = estDerniere ? 'rafraîchir + réécrire URLs' : tailleDistante === null ? 'absent sur R2' : `taille différente (R2=${tailleDistante}, SB=${objet.taille})`;
        console.log(`  [à copier] ${cleR2} (${mo(objet.taille)} Mo — ${motif})`);
        continue;
      }

      const brut = await telechargerSupabase(urlSb, entetesSb, bucket, objet.nom);
      const corps = estDerniere
        ? Buffer.from(reecrireDerniereJson(brut.toString('utf8'), urlSb, urlPublique), 'utf8')
        : brut;
      await envoyerR2(cfgR2, cleR2, corps, typeMime(objet.nom), cacheSecondes(bucket, objet.nom));
      copiesBucket++;
      octetsBucket += corps.length;
      totalCopies++;
      totalOctetsCopies += corps.length;
      console.log(`  [copié] ${cleR2} (${mo(corps.length)} Mo)`);
    }

    console.log(`  → ${bucket} : ${copiesBucket} ${ecrire ? 'copiés' : 'à copier'} (${mo(octetsBucket)} Mo), ${dejaBucket} déjà identiques sur R2.`);
  }

  console.log(`\nBilan : ${totalCopies} fichiers (${mo(totalOctetsCopies)} Mo) ${ecrire ? 'copiés vers R2' : 'à copier vers R2'}, ${totalDejaPresents} déjà présents, ${totalIgnores} ignorés (marqueurs/placeholders). Aucun fichier supprimé sur Supabase.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`Erreur migration R2 : ${err.message}`);
    process.exit(1);
  });
}
