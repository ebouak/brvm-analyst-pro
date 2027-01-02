/**
 * Étape de `cf:build` : sépare le programme du site de son entrée.
 *
 * Cloudflare refuse une mise en ligne dont le DÉMARRAGE dépasse 1 s de calcul
 * (erreur 10021, vue le 2027-01-02). Or wrangler recolle tout en un fichier de
 * 40 Mo, que le moteur lit en entier avant la première visite : 0,68 s mesurée
 * en local. L'entrée n'appelle pourtant le programme qu'à la première demande
 * (`await import`). On le prépare donc à part, comme wrangler l'aurait fait, et
 * `wrangler.jsonc` (`rules`) le joint en module séparé : il n'est lu qu'à ce moment.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OPEN = resolve('.open-next');
const SORTIE = join(OPEN, 'serveur');
const ENTREE = join(OPEN, 'worker.js');
const APPEL = './server-functions/default/handler.mjs';

const entree = readFileSync(ENTREE, 'utf8');
if (!entree.includes(`import("${APPEL}")`)) throw new Error("[cf-demarrage] l'entrée d'OpenNext a changé : appel du programme introuvable");

const config = join(OPEN, 'serveur.jsonc');
writeFileSync(config, JSON.stringify({
  name: 'serveur', main: APPEL, compatibility_date: '2026-12-01', compatibility_flags: ['nodejs_compat'], minify: true,
}));
rmSync(SORTIE, { recursive: true, force: true });
const r = spawnSync('npx', ['wrangler', 'deploy', '--dry-run', '--outdir', SORTIE, '-c', config], {
  encoding: 'utf8', env: { ...process.env, OPEN_NEXT_DEPLOY: '1' }, maxBuffer: 1 << 28,
});
if (r.status !== 0) throw new Error(`[cf-demarrage] préparation refusée\n${r.stdout}\n${r.stderr}`.slice(0, 4000));

renameSync(join(SORTIE, 'handler.js'), join(SORTIE, 'programme.mjs'));
for (const f of ['handler.js.map', 'README.md']) rmSync(join(SORTIE, f), { force: true });
// Adresse en variable : avec un texte direct, wrangler recollerait le programme.
writeFileSync(ENTREE, `const PROGRAMME = ['.', 'serveur', 'programme.mjs'].join('/');\n${entree.replace(`import("${APPEL}")`, 'import(PROGRAMME)')}`);
console.log(`[cf-demarrage] programme séparé : ${readdirSync(SORTIE).join(', ')}`);
