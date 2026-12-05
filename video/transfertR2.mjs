#!/usr/bin/env node
/**
 * Transfert Supabase Storage → Cloudflare R2 (2026-12-05).
 *
 *   node transfertR2.mjs                       copie ce qui manque sur R2 (idempotent)
 *   node transfertR2.mjs --supprimer-source    puis retire de Supabase chaque objet
 *                                              dont la copie R2 a la MÊME taille
 *
 * Destinations — ne jamais les intervertir :
 *   academy-videos  → bucket R2 PRIVÉ  (R2_BUCKET_PRIVE), vidéos payantes
 *   academy-lecon0  → bucket R2 PUBLIC (R2_BUCKET), leçon 0 et guides ouverts
 * Clé R2 = `<bucket Supabase>/<chemin>`, comme le reste du site.
 *
 * Un objet n'est retiré de Supabase qu'après une relecture HEAD de R2 donnant
 * la même taille. Code 1 si une copie ou une vérification échoue : un run vert
 * prouve que tout est sur R2.
 */
import { entetesSupabase } from './supabaseEntetes.mjs';
import { configR2, envoyerR2, tailleR2 } from './r2.mjs';

const URL_SB = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const CLE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const R2 = configR2();
const PRIVE = process.env.R2_BUCKET_PRIVE ?? '';
if (!URL_SB || !CLE || !R2 || !PRIVE) {
  console.error('Requis : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, R2_* (dont R2_BUCKET_PRIVE).');
  process.exit(1);
}
const SUPPRIMER = process.argv.includes('--supprimer-source');
const ROUTES = [
  { source: 'academy-videos', r2: { ...R2, bucket: PRIVE } },
  { source: 'academy-lecon0', r2: R2 },
];
const ENTETES = { ...entetesSupabase(CLE), 'user-agent': 'westbourse-transfert-r2/1', 'content-type': 'application/json' };

async function lister(bucket, prefixe = '') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${URL_SB}/storage/v1/object/list/${bucket}`, {
      method: 'POST', headers: ENTETES,
      body: JSON.stringify({ prefix: prefixe, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!r.ok) throw new Error(`liste ${bucket}/${prefixe} → ${r.status}`);
    const page = await r.json();
    for (const o of page) {
      const nom = prefixe ? `${prefixe}/${o.name}` : o.name;
      if (o.id === null) out.push(...(await lister(bucket, nom)));
      else if (o.name !== '.emptyFolderPlaceholder') {
        out.push({ nom, taille: Number(o.metadata?.size ?? -1), type: o.metadata?.mimetype ?? 'application/octet-stream' });
      }
    }
    if (page.length < 1000) return out;
  }
}

let copies = 0, deja = 0, retires = 0, echecs = 0;
for (const { source, r2 } of ROUTES) {
  const objets = await lister(source);
  console.log(`${source} : ${objets.length} objets → R2 ${r2.bucket}`);
  for (const o of objets) {
    const cle = `${source}/${o.nom}`;
    try {
      let taille = await tailleR2(r2, cle);
      if (taille !== o.taille) {
        const r = await fetch(`${URL_SB}/storage/v1/object/${source}/${o.nom}`, { headers: ENTETES });
        if (!r.ok) throw new Error(`téléchargement → ${r.status}`);
        await envoyerR2(r2, cle, Buffer.from(await r.arrayBuffer()), o.type, 31536000);
        taille = await tailleR2(r2, cle);
        if (taille !== o.taille) throw new Error(`taille R2 ${taille} ≠ source ${o.taille}`);
        copies++;
      } else deja++;
      if (SUPPRIMER) {
        const d = await fetch(`${URL_SB}/storage/v1/object/${source}`, {
          method: 'DELETE', headers: ENTETES, body: JSON.stringify({ prefixes: [o.nom] }),
        });
        if (!d.ok) throw new Error(`suppression Supabase → ${d.status}`);
        retires++;
      }
    } catch (e) {
      echecs++;
      console.error(`ÉCHEC ${cle} : ${e.message}`);
    }
  }
}
console.log(`Copiés ${copies} · déjà présents ${deja} · retirés de Supabase ${retires} · échecs ${echecs}`);
if (echecs) process.exit(1);
