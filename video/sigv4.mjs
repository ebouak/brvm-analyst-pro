/**
 * Signature AWS SigV4 pour l'API S3 de Cloudflare R2 — sans dépendance.
 * PUR (horloge injectée), testé sur les exemples officiels AWS (sigv4.test.mjs).
 *
 * DUPLICATION ASSUMÉE : frontend/lib/server/sigv4.ts en est la copie TypeScript
 * (deux paquets distincts, comme scraper/src/hebdo/pure/). Corriger des deux côtés.
 */
import crypto from 'node:crypto';

export const HASH_VIDE = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const sha256 = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();

/** Encodage URI d'AWS : tout sauf A-Z a-z 0-9 - _ . ~ (et / dans un chemin). */
export function encoder(s, garderSlash = false) {
  const e = encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return garderSlash ? e.replace(/%2F/g, '/') : e;
}

/** Horodatage AWS (AAAAMMJJTHHMMSSZ). */
export const horodatage = (d) => d.toISOString().replace(/[:-]|\.\d{3}/g, '');

function cle(secret, jour, region, service) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, jour), region), service), 'aws4_request');
}

function requeteCanonique(methode, chemin, query, entetes, signes, hashCorps) {
  const q = Object.keys(query).sort().map((k) => `${encoder(k)}=${encoder(String(query[k]))}`).join('&');
  const h = signes.map((k) => `${k}:${String(entetes[k]).trim()}\n`).join('');
  return [methode, encoder(chemin, true), q, h, signes.join(';'), hashCorps].join('\n');
}

/**
 * En-têtes signés d'une requête. `entetes` doit contenir `host` ; on y ajoute
 * x-amz-date et x-amz-content-sha256, puis Authorization.
 */
export function signerEntetes({ methode, chemin, query = {}, entetes, hashCorps, cleAcces, secret, region = 'auto', service = 's3', date }) {
  const amz = horodatage(date);
  const jour = amz.slice(0, 8);
  const tous = { ...Object.fromEntries(Object.entries(entetes).map(([k, v]) => [k.toLowerCase(), v])), 'x-amz-content-sha256': hashCorps, 'x-amz-date': amz };
  const signes = Object.keys(tous).sort();
  const portee = `${jour}/${region}/${service}/aws4_request`;
  const aSigner = ['AWS4-HMAC-SHA256', amz, portee, sha256(requeteCanonique(methode, chemin, query, tous, signes, hashCorps))].join('\n');
  const signature = crypto.createHmac('sha256', cle(secret, jour, region, service)).update(aSigner).digest('hex');
  return { ...tous, authorization: `AWS4-HMAC-SHA256 Credential=${cleAcces}/${portee}, SignedHeaders=${signes.join(';')}, Signature=${signature}` };
}

/** Paramètres d'une URL présignée (GET par défaut), à ajouter à `https://host + chemin`. */
export function presigner({ methode = 'GET', hote, chemin, cleAcces, secret, region = 'auto', service = 's3', date, expireSecondes }) {
  const amz = horodatage(date);
  const jour = amz.slice(0, 8);
  const portee = `${jour}/${region}/${service}/aws4_request`;
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cleAcces}/${portee}`,
    'X-Amz-Date': amz,
    'X-Amz-Expires': String(expireSecondes),
    'X-Amz-SignedHeaders': 'host',
  };
  const aSigner = ['AWS4-HMAC-SHA256', amz, portee, sha256(requeteCanonique(methode, chemin, query, { host: hote }, ['host'], 'UNSIGNED-PAYLOAD'))].join('\n');
  const signature = crypto.createHmac('sha256', cle(secret, jour, region, service)).update(aSigner).digest('hex');
  const q = Object.keys(query).sort().map((k) => `${encoder(k)}=${encoder(query[k])}`).join('&');
  return `${q}&X-Amz-Signature=${signature}`;
}

export const hashOctets = sha256;
