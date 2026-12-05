#!/usr/bin/env node
/**
 * Purge des archives datées du stockage Supabase (règles : purgeRegles.mjs).
 *
 *   node purgeStockage.mjs              lecture à blanc : liste, ne supprime rien
 *   node purgeStockage.mjs --ecrire     supprime
 *   node purgeStockage.mjs --jours 8    fenêtre de conservation (défaut 8, minimum 3)
 *
 * Passe par l'API Storage, JAMAIS par un DELETE SQL : storage.objects est
 * protégée par le déclencheur protect_objects_delete, et effacer la ligne
 * laisserait le fichier orphelin (toujours facturé).
 *
 * Échoue (code 1) si une liste ou une suppression échoue : un run vert doit
 * prouver que le stockage a réellement été allégé.
 */
import { entetesSupabase } from './supabaseEntetes.mjs';
import { BUCKETS, aSupprimer, dateLimite } from './purgeRegles.mjs';

const URL_SB = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const CLE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
if (!URL_SB || !CLE) {
  console.error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.');
  process.exit(1);
}
const args = process.argv.slice(2);
const ECRIRE = args.includes('--ecrire');
const iJ = args.indexOf('--jours');
const JOURS = iJ >= 0 ? Number(args[iJ + 1]) : 8;
const LIMITE = dateLimite(new Date(), JOURS);

// Une clé sb_secret_ est refusée si le User-Agent ressemble à un navigateur.
const ENTETES = { ...entetesSupabase(CLE), 'user-agent': 'westbourse-purge-stockage/1', 'content-type': 'application/json' };

async function appel(methode, chemin, corps) {
  const r = await fetch(`${URL_SB}/storage/v1/${chemin}`, { method: methode, headers: ENTETES, body: JSON.stringify(corps) });
  const texte = await r.text();
  if (!r.ok) throw new Error(`${methode} ${chemin} : HTTP ${r.status} ${texte.slice(0, 200)}`);
  return texte ? JSON.parse(texte) : null;
}

/** Liste récursive : un élément sans `id` est un dossier. */
async function lister(bucket, prefixe = '') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await appel('POST', `object/list/${bucket}`, {
      prefix: prefixe, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' },
    });
    for (const o of page) {
      const nom = prefixe ? `${prefixe}/${o.name}` : o.name;
      if (o.id === null) out.push(...(await lister(bucket, nom)));
      else out.push({ nom, taille: Number(o.metadata?.size ?? 0) });
    }
    if (page.length < 1000) return out;
  }
}

const mo = (o) => (o / 1048576).toFixed(1);
let totalOctets = 0;
let totalNb = 0;
console.log(`${ECRIRE ? 'SUPPRESSION' : 'LECTURE À BLANC'} — archives datées avant le ${LIMITE} (${JOURS} jours gardés)`);
for (const bucket of BUCKETS) {
  const objets = await lister(bucket);
  const cibles = aSupprimer(bucket, objets, LIMITE);
  const octets = cibles.reduce((s, o) => s + o.taille, 0);
  console.log(`${bucket} : ${objets.length} objets, ${cibles.length} à supprimer (${mo(octets)} Mo)`);
  if (ECRIRE) {
    for (let i = 0; i < cibles.length; i += 100) {
      const lot = cibles.slice(i, i + 100).map((o) => o.nom);
      await appel('DELETE', `object/${bucket}`, { prefixes: lot });
    }
  }
  totalOctets += octets;
  totalNb += cibles.length;
}
console.log(`Total : ${totalNb} fichiers, ${mo(totalOctets)} Mo ${ECRIRE ? 'supprimés' : 'supprimables'}.`);
