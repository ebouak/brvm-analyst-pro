/**
 * POST /api/forum/[id]/award
 * Award a post with an emoji badge and increment author's reputation.
 * Supports: 💡 (insight), 🔥 (trending), ⭐ (excellent)
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { AWARD_TYPES } from '@/lib/forum/types';

export const dynamic = 'force-dynamic';

/**
 * Request body schema for awarding a post.
 */
const awardPostSchema = z.object({
  award_type: z.enum((AWARD_TYPES as unknown) as [string, ...string[]], {
    errorMap: () => ({ message: `Award type must be one of: ${AWARD_TYPES.join(', ')}` }),
  }),
});

type AwardPostInput = z.infer<typeof awardPostSchema>;

interface RouteParams {
  id: string;
}

export async function POST(req: Request, props: { params: Promise<RouteParams> }) {
  const params = await props.params;
  const sb = createClient();
  const postId = params.id;

  // Check authentication
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Authentification requise pour décerner un prix.' },
      { status: 401 }
    );
  }

  // Parse and validate request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Requête JSON invalide.' },
      { status: 400 }
    );
  }

  const validationResult = awardPostSchema.safeParse(body);
  if (!validationResult.success) {
    const errors = validationResult.error.flatten().fieldErrors;
    const message = Object.entries(errors)
      .flatMap(([field, msgs]) => msgs.map(m => `${field}: ${m}`))
      .join('; ');
    return NextResponse.json(
      { error: message || 'Validation échouée.' },
      { status: 400 }
    );
  }

  const { award_type } = validationResult.data as AwardPostInput;

  // Get post and author
  const { data: post, error: postError } = await sb
    .from('forum_posts')
    .select('id, author_id')
    .eq('id', postId)
    .single();

  if (postError || !post) {
    return NextResponse.json(
      { error: 'Post non trouvé.' },
      { status: 404 }
    );
  }

  const authorId = post.author_id;
  if (!authorId) {
    return NextResponse.json(
      { error: 'Impossible de récompenser un post anonyme.' },
      { status: 400 }
    );
  }

  // Pas de récompense sur son propre message : elle créditerait sa propre
  // réputation. La base le refuse aussi (migration 0297), quel que soit le
  // chemin d'écriture.
  if (authorId === user.id) {
    return NextResponse.json(
      { error: 'Impossible de récompenser son propre message.' },
      { status: 403 }
    );
  }

  // Insertion simple : l'index unique (post_id, user_id, award_type) empêche
  // de décerner deux fois le même badge. La réputation de l'auteur est
  // créditée par le déclencheur update_reputation_on_award (0077), seul
  // habilité à écrire reputation_score (garde de colonnes 0295).
  const { error: interactionError } = await sb
    .from('post_interactions')
    .insert({
      post_id: postId,
      user_id: user.id,
      interaction_type: 'award',
      award_type,
    });

  if (interactionError && interactionError.code !== '23505') {
    console.error('Error inserting award:', interactionError);
    return NextResponse.json(
      { error: 'Erreur lors du prix.' },
      { status: 500 }
    );
  }

  // Get updated award count for this award type
  const { count } = await sb
    .from('post_interactions')
    .select('*', { count: 'exact', head: true })
    .eq('post_id', postId)
    .eq('interaction_type', 'award')
    .eq('award_type', award_type);

  // Réputation relue après le crédit du déclencheur (author_profiles est en
  // lecture publique).
  const { data: profile } = await sb
    .from('author_profiles')
    .select('reputation_score')
    .eq('user_id', authorId)
    .maybeSingle();

  return NextResponse.json({
    awarded: true,
    award_type,
    award_count: count ?? 0,
    author_reputation: profile?.reputation_score ?? 0,
  });
}
