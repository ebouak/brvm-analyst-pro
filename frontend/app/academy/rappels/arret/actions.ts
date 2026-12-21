'use server';
import { redirect } from 'next/navigation';
import { arreterEmailAcademy } from '@/lib/academy/arretRappels';

/**
 * Confirmée par un BOUTON : un scanner de liens qui ouvre l'URL ne doit pas
 * arrêter les e-mails à la place de la personne. On ne dit jamais « c'est
 * noté » quand rien n'a été enregistré (jeton inconnu ou panne).
 * Le jeton désigne soit un rappel de progression J+5, soit un bilan
 * hebdomadaire (0299) : seul l'e-mail concerné est arrêté.
 */
export async function confirmerArretRappels(formData: FormData): Promise<void> {
  const t = String(formData.get('t') ?? '');
  const { issue, type } = await arreterEmailAcademy(t);
  if (issue === 'fait') redirect(`/academy/rappels/arret?fait=${type === 'bilan' ? 'bilan' : '1'}`);
  if (issue === 'inconnu') redirect('/academy/rappels/arret?inconnu=1');
  redirect(`/academy/rappels/arret?erreur=1&t=${encodeURIComponent(t)}`);
}
