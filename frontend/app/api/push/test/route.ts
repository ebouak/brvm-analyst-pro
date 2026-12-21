import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import webpush from 'web-push';
import { endpointPushValide, MAX_ENVOIS_TEST } from '@/lib/pushEndpoint';

// Configure VAPID à la première requête (singleton lazy)
let vapidConfigured = false;
function ensureVapid() {
  if (vapidConfigured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    throw new Error('Variables VAPID manquantes (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT)');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

export async function POST() {
  try {
    ensureVapid();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Configuration VAPID invalide' },
      { status: 500 }
    );
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const { data: subs, error: dbError } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', user.id);

  if (dbError) {
    return NextResponse.json({ error: 'Erreur base de données' }, { status: 500 });
  }

  if (!subs || subs.length === 0) {
    return NextResponse.json({ error: 'Aucune souscription trouvée pour cet utilisateur' }, { status: 404 });
  }

  const payload = JSON.stringify({
    title: 'WESTBOURSE',
    body: 'Test de notification push — tout fonctionne correctement !',
    url: '/dashboard',
    tag: 'brvm-test',
  });

  // Lignes antérieures à la validation de l'endpoint : on n'envoie qu'aux
  // services de push connus, et au plus MAX_ENVOIS_TEST abonnements.
  const cibles = subs.filter((s) => endpointPushValide(s.endpoint)).slice(0, MAX_ENVOIS_TEST);
  if (cibles.length === 0) {
    return NextResponse.json({ error: 'Aucune souscription valide pour cet utilisateur' }, { status: 404 });
  }

  const results = await Promise.allSettled(
    cibles.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload
      )
    )
  );

  const failed = results.filter((r) => r.status === 'rejected').length;
  const ok = results.length - failed;

  return NextResponse.json({ sent: ok, failed });
}
