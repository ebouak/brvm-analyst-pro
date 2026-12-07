/**
 * Arrêt des e-mails Academy depuis un e-mail — SERVEUR uniquement.
 *
 * Deux familles de jetons, même format (48 hex), même page d'arrêt :
 *  - rappel de progression J+5 (`academy_reminder_logs.jeton_arret`, 0272)
 *    → pose `notification_prefs.academy_relances = false` ;
 *  - bilan hebdomadaire (`academy_bilans.jeton_arret`, 0299)
 *    → pose `notification_prefs.academy_bilan = false`.
 * Le jeton désigne la personne sans exposer son identifiant ni son adresse.
 * Chaque arrêt écrit la case de /parametres/alertes que la route d'envoi
 * relit : une seule source de vérité par e-mail.
 *
 * Appelé par la page à bouton (/academy/rappels/arret) et par l'URL « un clic »
 * (POST /api/academy/rappels/arret, RFC 8058).
 */
import { getServiceClient } from '@/lib/billing/serviceClient';
import { estJetonArret } from './relanceProgression';

export type IssueArret = 'fait' | 'inconnu' | 'erreur';
export type TypeEmailAcademy = 'relance' | 'bilan';

type Svc = ReturnType<typeof getServiceClient>;

/** Table absente (migration pas encore appliquée) : aucun jeton ne peut s'y trouver. */
const TABLE_ABSENTE = new Set(['42P01', 'PGRST205']);

const SOURCES: { type: TypeEmailAcademy; table: string; colonne: 'academy_relances' | 'academy_bilan' }[] = [
  { type: 'relance', table: 'academy_reminder_logs', colonne: 'academy_relances' },
  { type: 'bilan', table: 'academy_bilans', colonne: 'academy_bilan' },
];

/**
 * Retrouve la personne et le type d'e-mail d'un jeton. `null` = inconnu
 * (ou purgé), `'erreur'` = lecture impossible (on ne conclut rien).
 */
async function resoudre(
  svc: Svc,
  jeton: string,
): Promise<{ userId: string; source: (typeof SOURCES)[number] } | null | 'erreur'> {
  for (const source of SOURCES) {
    const { data, error } = await svc.from(source.table).select('user_id').eq('jeton_arret', jeton).maybeSingle();
    if (error) {
      if (source.type === 'bilan' && TABLE_ABSENTE.has(error.code ?? '')) continue;
      console.error(`[academy-arret] lecture du jeton impossible (${source.table}) :`, error.message);
      return 'erreur';
    }
    const uid = (data as { user_id?: string } | null)?.user_id;
    if (uid) return { userId: uid, source };
  }
  return null;
}

/** Type d'e-mail d'un jeton, pour adapter le texte de la page. Aucune écriture. */
export async function typeJetonAcademy(jeton: unknown): Promise<TypeEmailAcademy | null> {
  if (!estJetonArret(jeton)) return null;
  const r = await resoudre(getServiceClient(), jeton);
  return r && r !== 'erreur' ? r.source.type : null;
}

export async function arreterEmailAcademy(
  jeton: unknown,
): Promise<{ issue: IssueArret; type: TypeEmailAcademy | null }> {
  // Jeton mal formé : inutile d'interroger la base.
  if (!estJetonArret(jeton)) return { issue: 'inconnu', type: null };
  const svc = getServiceClient();

  const r = await resoudre(svc, jeton);
  if (r === 'erreur') return { issue: 'erreur', type: null };
  // Inconnu ou purgé (conservation 6 mois) : on ne prétend pas avoir arrêté.
  if (!r) return { issue: 'inconnu', type: null };

  // service_role : le verrou 0162 ne s'applique pas, et seule la colonne de cet
  // e-mail est écrite — aucune liaison WhatsApp/Telegram n'est touchée.
  const { error: errMaj } = await svc
    .from('notification_prefs')
    .upsert({ user_id: r.userId, [r.source.colonne]: false }, { onConflict: 'user_id' });
  if (errMaj) {
    console.error('[academy-arret] enregistrement du retrait impossible :', errMaj.message);
    return { issue: 'erreur', type: r.source.type };
  }
  return { issue: 'fait', type: r.source.type };
}

/** Compatibilité : l'issue seule. */
export async function arreterRappelsAcademy(jeton: unknown): Promise<IssueArret> {
  return (await arreterEmailAcademy(jeton)).issue;
}
