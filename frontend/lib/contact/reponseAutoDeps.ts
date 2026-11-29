import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { genererBrouillon, type TraceGeneration } from './brouillon';
import { envoyerReponseContact } from './envoi';
import { FICHE_PRODUIT } from './ficheProduit';
import { modeDepuisFlag, plafondJour } from './reponseAutoPur';
import { traiterReponseAuto, type DepsReponseAuto, type LigneContact } from './reponseAuto';

/**
 * Câblage serveur de la réponse automatique (base, IA, envoi, Telegram).
 * La logique est dans reponseAuto.ts (testée avec des dépendances factices).
 * Serveur seulement (service_role, clés IA) : ne jamais l'importer d'un composant
 * client. Pas de `import 'server-only'` : la route de contact, testée sous vitest,
 * l'importe, et ce paquet y lèverait.
 */

/** Temps accordé à l'IA pour un message (tous fournisseurs, outils et seconde chance compris). */
const ECHEANCE_IA_MS = 60_000;
const COLONNES = 'id, prenom, email, canal, statut, page, message, created_at';

/** Erreurs PostgREST « colonne / table absente » : la migration 0290 n'est pas encore appliquée. */
const MIGRATION_ABSENTE = new Set(['42703', '42P01', 'PGRST204', 'PGRST205']);

/**
 * Rapport à l'exploitant sur Telegram (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID).
 *
 * Pas `alerterExploitant` : il coupe tout message à 900 caractères, or le rapport
 * du mode ombre doit porter la RÉPONSE COMPLÈTE pour que l'exploitant puisse la
 * juger. Même discipline que lui : un canal non configuré est ignoré, l'URL porte
 * le jeton du bot donc l'erreur brute n'est jamais journalisée, et un échec ne
 * fait jamais échouer l'appelant.
 */
async function envoyerTelegram(texte: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: texte, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    return r.ok;
  } catch {
    return false;
  }
}

export function depsServeur(db: SupabaseClient = getServiceClient()): DepsReponseAuto {
  return {
    lireMode: async () => {
      const { data, error } = await db.from('feature_flags').select('acces, mode').eq('code', 'contact_reponse_auto').maybeSingle();
      if (error) {
        if (MIGRATION_ABSENTE.has(error.code ?? '')) {
          console.warn('[contact-auto] migration 0290 non appliquée : réponse automatique inactive');
          return { mode: 'off' as const };
        }
        return { mode: 'off' as const, erreur: error.code ?? error.message };
      }
      return { mode: modeDepuisFlag(data as { acces?: string | null; mode?: string | null } | null) };
    },

    reserver: async (id) => {
      // Une seule tentative par message : le premier appel qui passe auto_statut
      // de NULL à « en_cours » l'obtient, les autres reçoivent null.
      const { data, error } = await db
        .from('contact_messages')
        .update({ auto_statut: 'en_cours' })
        .eq('id', id)
        .is('auto_statut', null)
        .eq('statut', 'nouveau')
        .eq('canal', 'email')
        .select(COLONNES)
        .maybeSingle();
      if (error) throw new Error(`réservation impossible (${error.code ?? error.message})`);
      return (data as LigneContact | null) ?? null;
    },

    compterReponsesAdresse24h: async (l) => {
      const depuis = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { count, error } = await db
        .from('contact_messages')
        .select('id', { count: 'exact', head: true })
        .eq('email', (l.email ?? '').trim().toLowerCase())
        .neq('id', l.id)
        .in('auto_statut', ['en_cours', 'ombre', 'envoye'])
        .gte('auto_at', depuis);
      // Un comptage illisible n'ouvre PAS la porte : on lève, le message va à la console.
      if (error) throw new Error(`comptage par adresse impossible (${error.code ?? error.message})`);
      return count ?? 0;
    },

    compterTentativesJour: async (l, depuis) => {
      const { count, error } = await db
        .from('contact_messages')
        .select('id', { count: 'exact', head: true })
        .neq('id', l.id)
        .gte('auto_at', depuis.toISOString());
      if (error) throw new Error(`comptage journalier impossible (${error.code ?? error.message})`);
      return count ?? 0;
    },

    demarrerTentative: async (id) => {
      const { error } = await db.from('contact_messages').update({ auto_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new Error(`début de tentative non enregistré (${error.code ?? error.message})`);
    },

    generer: async (m) => {
      const trace: TraceGeneration = { sortiesOutils: [], finishReason: undefined };
      const r = await genererBrouillon(db, m, { echeance: Date.now() + ECHEANCE_IA_MS, trace });
      return {
        brouillon: r.brouillon,
        ...('raison' in r ? { raison: r.raison } : {}),
        sortiesOutils: trace.sortiesOutils,
        finishReason: trace.finishReason,
      };
    },

    envoyer: (id, texte) =>
      envoyerReponseContact(db, id, texte, {
        userId: null,
        auto: true,
        // Écrit dans la MÊME mise à jour que « répondu » : jamais l'un sans l'autre.
        champsSucces: { auto_statut: 'envoye', auto_raison: null },
      }),

    enregistrer: async (id, patch) => {
      const { error } = await db.from('contact_messages').update(patch).eq('id', id);
      if (error) throw new Error(`enregistrement impossible (${error.code ?? error.message})`);
    },

    auditer: async (id, e) => {
      const { error } = await db.from('admin_audit_logs').insert({
        actor_user_id: null,
        actor_role: 'auto',
        action: 'contact.reply_auto',
        resource_type: 'contact_message',
        resource_id: id,
        severity: e.severity,
        metadata: { ok: e.ok, ...e.metadata },
      });
      if (error) throw new Error('audit non écrit');
    },

    rapporter: envoyerTelegram,
    maintenant: () => new Date(),
    plafondJour: plafondJour(process.env.CONTACT_REPONSE_AUTO_MAX_JOUR),
    sourcesFixes: [FICHE_PRODUIT],
  };
}

/** Point d'entrée de la route de contact : ne lève jamais. */
export async function tenterReponseAuto(id: string): Promise<void> {
  try {
    await traiterReponseAuto(id, depsServeur());
  } catch (e) {
    console.error('[contact-auto] échec inattendu :', (e as Error).name);
  }
}
