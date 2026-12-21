import PorteEmailVideo from './PorteEmailVideo';

/**
 * Version vidéo d'une leçon (motion design + voix off). Les fichiers passent
 * par /api/academy/video/…, qui vérifie l'accès avant de signer l'URL.
 * `preload="metadata"` : rien n'est téléchargé tant que la personne ne lance
 * pas la lecture. Sur une leçon offerte vue sans session, la porte e-mail
 * (lib/academy/porteEmail.ts) arrête la lecture après l'introduction.
 */
export default function LessonVideo({
  slug,
  numero,
  watermark,
  porteEmail = false,
}: {
  slug: string;
  numero: number;
  watermark?: string | null;
  /** Leçon offerte vue sans session : adresse demandée après l'introduction. */
  porteEmail?: boolean;
}) {
  const base = `/api/academy/video/${slug}/lecon-${numero}`;
  return (
    <figure className="mb-6 overflow-hidden rounded-xl border border-border bg-surface">
      <PorteEmailVideo
        active={porteEmail}
        lecon={`${slug}/${numero}`}
        src={`${base}.mp4`}
        poster={`${base}.jpg`}
        preload="metadata"
        className="aspect-video w-full bg-bg"
        ariaLabel={`Version vidéo de la leçon ${numero}`}
        watermark={watermark ?? 'WESTBOURSE Academy'}
      />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-muted">
        <span>Version vidéo de la leçon · lecture uniquement sur la plateforme</span>
        <span className="text-faint">Le texte complet suit, à lire à votre rythme.</span>
      </figcaption>
    </figure>
  );
}
