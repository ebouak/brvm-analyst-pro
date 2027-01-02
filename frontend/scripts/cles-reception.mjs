// Réception UNIQUE des clés du site, pendant la construction chez Cloudflare.
// Accord explicite de l'exploitant le 2027-01-02.
//
// 1er passage : crée une paire de clés. La privée reste dans le bucket privé de
//   l'essai, la publique est écrite au journal (elle ne sert qu'à chiffrer).
// Ensuite, si Vercel a déposé le coffre chiffré : l'ouvre, pose les secrets du
//   programme, puis efface le coffre ET la clé privée.
//
// N'écrit que des NOMS. Ne fait jamais échouer la construction.
// À SUPPRIMER une fois les clés reçues. Voir docs/ESSAI_CLOUDFLARE.md.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dechiffrer, nouvellePaire } from './cles-coffre.mjs';

const PRIVEE = 'westbourse-essai-cache/transfert/prive.pem';
const COFFRE = 'westbourse-academy-private/transfert/cles-cloudflare.json';
const dossier = mkdtempSync(join(tmpdir(), 'cles-'));
const dire = (m) => console.log(`[cles] ${m}`);
// La sortie de wrangler n'est jamais recopiée : seul son code compte.
const wrangler = (args, input) => spawnSync('npx', ['wrangler', ...args], { input, encoding: 'utf8', timeout: 90_000 });

function lire(objet, nom) {
  const f = join(dossier, nom);
  const r = wrangler(['r2', 'object', 'get', objet, '--file', f, '--remote']);
  if (r.status === 0) return { texte: readFileSync(f, 'utf8') };
  return { absent: /does not exist|not found|404/i.test(`${r.stdout}${r.stderr}`) };
}

try {
  if (!process.env.WORKERS_CI) throw new Error('hors Cloudflare');
  const privee = lire(PRIVEE, 'p');
  if (!privee.texte) {
    if (!privee.absent) throw new Error('lecture du bucket refusée');
    const paire = nouvellePaire();
    const f = join(dossier, 'n');
    writeFileSync(f, paire.privateKey, { mode: 0o600 });
    if (wrangler(['r2', 'object', 'put', PRIVEE, '--file', f, '--remote']).status !== 0) throw new Error('dépôt de la clé privée refusé');
    dire('paire créée, clé PUBLIQUE de chiffrement :');
    console.log(paire.publicKey);
  } else {
    const coffre = lire(COFFRE, 'c');
    if (!coffre.texte) throw new Error(coffre.absent ? 'aucun coffre déposé' : 'lecture du coffre refusée');
    const cles = dechiffrer(privee.texte, coffre.texte);
    if (wrangler(['secret', 'bulk'], JSON.stringify(cles)).status !== 0) throw new Error('pose des secrets refusée');
    dire(`${Object.keys(cles).length} secrets posés : ${Object.keys(cles).join(', ')}`);
    const efface = [COFFRE, PRIVEE].map((o) => wrangler(['r2', 'object', 'delete', o, '--remote']).status === 0);
    dire(efface.every(Boolean) ? 'coffre et clé privée effacés' : 'ATTENTION : effacement incomplet');
  }
} catch (e) {
  dire(`rien fait : ${e.message.slice(0, 80)}`);
} finally {
  rmSync(dossier, { recursive: true, force: true });
}
