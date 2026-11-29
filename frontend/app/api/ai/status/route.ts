import { redacteursDisponibles } from '@/lib/server/redacteur';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supa = createClient();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return Response.json({ error: 'Non authentifié' }, { status: 401 });

  // Même liste, même ordre que la cascade réellement utilisée par l'assistant.
  const ordre = (await redacteursDisponibles()).map((r) => r.fournisseur);
  const dispo = new Set(ordre);
  return Response.json({
    deepseek: dispo.has('deepseek'),
    anthropic: dispo.has('anthropic'),
    gemini: dispo.has('gemini'),
    xai: dispo.has('xai'),
    openai: dispo.has('openai'),
    active: ordre[0] ?? null,
  });
}
