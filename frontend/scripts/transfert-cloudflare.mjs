// Copie UNIQUE des clés du site, de Vercel vers Cloudflare (2027-01).
//
// Les variables « sensibles » de Vercel ne se relisent plus dans son tableau de
// bord : seule une construction Vercel y a accès. Ce script les envoie donc
// directement à Cloudflare depuis la construction, sans jamais les afficher.
//
// Inerte sans CF_TRANSFERT_TOKEN. Il ne fait JAMAIS échouer la construction du
// site : au pire, rien n'est copié. À SUPPRIMER une fois la copie vérifiée.
const COMPTE = '74eaa9d3e5b2d11e3b8d624d4657ac96';
const PROGRAMME = 'westbourse-essai';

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

/** N'écrit que des NOMS et des codes HTTP, jamais une valeur ni une réponse brute. */
export async function transferer(env, { appel = fetch, journal = console.log } = {}) {
  const jeton = env.CF_TRANSFERT_TOKEN?.trim();
  if (!jeton || env.VERCEL_ENV !== 'production') return { actif: false, copiees: [], absentes: [], echecs: [] };
  const url = `https://api.cloudflare.com/client/v4/accounts/${COMPTE}/workers/scripts/${PROGRAMME}/secrets`;
  const bilan = { actif: true, copiees: [], absentes: [], echecs: [] };
  for (const name of CLES) {
    if (!env[name]) { bilan.absentes.push(name); continue; }
    try {
      const r = await appel(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, text: env[name], type: 'secret_text' }),
        signal: AbortSignal.timeout(15_000),
      });
      if (r.ok) bilan.copiees.push(name); else bilan.echecs.push(`${name} (HTTP ${r.status})`);
      if (r.status === 401 || r.status === 403) break; // jeton refusé : inutile d'insister
    } catch { bilan.echecs.push(`${name} (réseau)`); }
  }
  journal(`[transfert] copiées ${bilan.copiees.length}/${CLES.length}`);
  if (bilan.absentes.length) journal(`[transfert] absentes de Vercel : ${bilan.absentes.join(', ')}`);
  if (bilan.echecs.length) journal(`[transfert] échecs : ${bilan.echecs.join(', ')}`);
  return bilan;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await transferer(process.env).catch(() => console.log('[transfert] interrompu'));
}
