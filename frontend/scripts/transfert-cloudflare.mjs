// Départ UNIQUE des clés du site, de Vercel vers Cloudflare (2027-01-02).
// Accord explicite de l'exploitant.
//
// Les variables « sensibles » de Vercel ne se relisent plus dans son tableau de
// bord : seule une construction Vercel y a accès. Ce script les chiffre avec la
// clé PUBLIQUE de Cloudflare et dépose le coffre dans le bucket R2 PRIVÉ. Seule
// la construction Cloudflare (`cles-reception.mjs`) peut l'ouvrir ; elle l'efface.
//
// Production seulement. Il ne fait JAMAIS échouer la construction du site et
// n'écrit que des noms. À SUPPRIMER dès la réception vérifiée.
import crypto from 'node:crypto';
import { chiffrer } from './cles-coffre.mjs';

const BUCKET = 'westbourse-academy-private';
const OBJET = 'transfert/cles-cloudflare.json';
// Clé de chiffrement seulement : publique par nature.
const PUBLIQUE = `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEA1THW94kMKKqjz2FRKWCN
FBDmYKwfiQ8bh5VReW0kSJ10ADXffScZv/LE2O0pNsYrF4UCPwB9I8R+2PL9lAFd
Um51V/InQXkqy1zM/ORtbcOnl6AXki+lSqZWxtDkvYcqN/vR1zvppP5adr1dAyGL
Tqy0gLfRS6FJsNSzy4/R/pR4XafTf5NASkSc7+Z0ZZkJQcUOhpUsSuV1vEoQ1wFY
UHNf32jUn0ZTWn8GkwGnVnso62Vq1e+NFuu+wJq5w5n2EJBWoBIP9dPuJDoYmQdl
Iw+L0TJQpcs4Dn+9oASOeIfY6yQp8/f5tGRe+VZOu74fKSuDr19bFfisQtSGDpNV
a0L+MIYdzM5OUS+Bhj+7lHY6hUC5QXiiWQ07PhmJRMtvthGee6rHA6dDIqG1UdiU
1rC3rbSIJsY0ke46aSv9hTlL2nu9Q3x0YpoQikDHWkNWC5QyeUls3dBSkOXxn4Ab
t4oP8CLL2gg4Js4IZSf6/4l6h4mnBZXHPE931GpX6BMDEoCE/f3jLDVhxNNWkjOw
FkbFp4SBNunzrNbzODZFGx240W23fhtjSsegZII1X2j4XY7ph3D8ZnGK1y1f8Mkw
byP/6I6ZUj9XIMaH/45ZvCExKzRF0yI6XIXxr/3GyP5vcSr54qh8RS8+Z92N4FRe
nqi23VoCxkC96Tnly48tKb8CAwEAAQ==
-----END PUBLIC KEY-----
`;

// Liste fermée : ni NEXT_PUBLIC_* (déjà publiques), ni variables de Vercel.
export const CLES = [
  'ACADEMY_BILAN_MODE', 'ACADEMY_RELANCES_MODE', 'ALERTS_EMAIL_FROM', 'ALERTS_EMAIL_TO',
  'BLAND_API_KEY', 'BLAND_HASH_SECRET', 'BLAND_NUMERO_EXPLOITANT',
  'CHARIOW_API_KEY', 'CHARIOW_WEBHOOK_SECRET', 'CRON_SECRET', 'DOSSIER_RENDER_SECRET',
  'GITHUB_OPS_TOKEN', 'OPS_CALLBACK_SECRET', 'PORTFOLIO_DIGEST_MODE',
  'POSTHOG_API_HOST', 'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_PROJECT_ID', 'QA_INGEST_SECRET',
  'R2_ACCESS_KEY_ID', 'R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_BUCKET_PRIVE', 'R2_PUBLIC_URL',
  'R2_SECRET_ACCESS_KEY', 'RECAP_SECRET', 'RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET',
  'SUPABASE_SERVICE_ROLE_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID',
  'TELEGRAM_OPS_BOT_TOKEN', 'TELEGRAM_OPS_WEBHOOK_SECRET', 'TELEGRAM_WEBHOOK_SECRET',
  'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TURNSTILE_SECRET_KEY', 'TYPESAFE_API_KEY',
  'VOIX_ALERTE_SECRET', 'WAHA_API_KEY', 'WAHA_URL', 'WAHA_WEBHOOK_HMAC_KEY', 'WHATSAPP_CHAINE_URL',
];

const sha = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();

/** Requête PUT signée (SigV4) vers R2. Même méthode que lib/server/sigv4.ts. */
export function requeteDepot(env, corps, date = new Date()) {
  const hote = `${env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`;
  const chemin = `/${BUCKET}/${OBJET}`;
  const amz = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const portee = `${amz.slice(0, 8)}/auto/s3/aws4_request`;
  const e = { host: hote, 'x-amz-content-sha256': sha(corps), 'x-amz-date': amz };
  const signes = Object.keys(e).join(';');
  const canon = ['PUT', chemin, '', ...Object.entries(e).map(([k, v]) => `${k}:${v}`), '', signes, e['x-amz-content-sha256']].join('\n');
  const cle = ['auto', 's3', 'aws4_request'].reduce(hmac, hmac(`AWS4${env.R2_SECRET_ACCESS_KEY.trim()}`, amz.slice(0, 8)));
  const signature = crypto.createHmac('sha256', cle).update(['AWS4-HMAC-SHA256', amz, portee, sha(canon)].join('\n')).digest('hex');
  const { host, ...entetes } = e;
  return {
    url: `https://${host}${chemin}`,
    options: {
      method: 'PUT', body: corps, signal: AbortSignal.timeout(15_000),
      headers: { ...entetes, authorization: `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY_ID.trim()}/${portee}, SignedHeaders=${signes}, Signature=${signature}` },
    },
  };
}

/** N'écrit que des NOMS et un code HTTP, jamais une valeur ni une réponse brute. */
export async function deposer(env, { appel = fetch, journal = console.log, publique = PUBLIQUE } = {}) {
  if (env.VERCEL_ENV !== 'production') return { depose: false };
  const presentes = CLES.filter((c) => env[c]);
  const absentes = CLES.filter((c) => !env[c]);
  if (absentes.length) journal(`[transfert] absentes de Vercel : ${absentes.join(', ')}`);
  const coffre = chiffrer(publique, Object.fromEntries(presentes.map((c) => [c, env[c]])));
  const { url, options } = requeteDepot(env, coffre);
  const r = await appel(url, options);
  journal(`[transfert] ${r.ok ? `coffre déposé, ${presentes.length} clés sur ${CLES.length}` : `dépôt refusé (HTTP ${r.status})`}`);
  return { depose: r.ok };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await deposer(process.env).catch((e) => console.log(`[transfert] interrompu (${e?.name ?? 'erreur'})`));
}
