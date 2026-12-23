'use server';
import { redirect } from 'next/navigation';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { enregistrerOpposition } from '@/lib/crm/opposition';

/**
 * Confirmée par un BOUTON : un scanner de liens qui ouvre l'URL ne doit pas
 * opposer la personne à sa place. Jeton mal formé ou inconnu : même réponse que
 * le succès (pas d'oracle). Seule une panne d'infrastructure diffère : on ne dit
 * jamais « c'est noté » quand rien n'a été enregistré.
 */
export async function confirmerOpposition(formData: FormData): Promise<void> {
  const jeton = String(formData.get('t') ?? '');
  let echec = false;
  if (/^[a-f0-9]{48}$/.test(jeton)) {
    // Le jeton vient d'une relance CRM ou d'une carte de vœux (0304).
    const svc = getServiceClient();
    const [crm, voeux] = await Promise.all([
      svc.from('crm_actions').select('email_norm').eq('jeton_opposition', jeton).maybeSingle(),
      svc.from('voeux_envois').select('email_norm').eq('jeton_opposition', jeton).maybeSingle(),
    ]);
    const email = crm.data?.email_norm ?? voeux.data?.email_norm;
    if (email) {
      echec = !(await enregistrerOpposition(email, 'lien'));
    } else if (crm.error || voeux.error) {
      echec = true;
    }
  }
  if (echec) {
    console.error('crm_opposition : enregistrement impossible');
    redirect(`/crm/opposition?erreur=1&t=${encodeURIComponent(jeton)}`);
  }
  redirect('/crm/opposition?fait=1');
}
