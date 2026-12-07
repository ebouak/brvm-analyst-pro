'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Download, Send } from 'lucide-react';
import {
  ecarterTikTok,
  envoyerTikTokSurWhatsapp,
  marquerTikTokPublieManuellement,
  publierTikTok,
  statutPublicationTikTok,
} from '@/app/admin/reseaux/tiktok/actions';
import {
  LIBELLE_VISIBILITE,
  MESSAGE_MARQUE_PRIVEE,
  MESSAGE_SANS_OPTION,
  choixInitial,
  declaration,
  etiquetteCommerciale,
  validerChoix,
  type ChoixPublication,
  type CreatorInfo,
  type TypeContenu,
} from '@/lib/social/tiktokRegles';
import { composerTextePublicationManuel } from '@/lib/social/relaisWhatsapp';

/**
 * Écran « Publier sur TikTok », conforme aux Content Sharing Guidelines quand
 * `info` est disponible, avec relais manuel 1-clic vers WhatsApp (+ copie texte
 * & hashtags + téléchargement) utilisable même tant que TikTok bloque l'API.
 */
export default function PublierTikTok({
  cible,
  cibleId,
  type,
  media,
  titre,
  description,
  dureeS,
  info,
  whatsappPret,
  relaisWhatsappLe,
}: {
  cible: string;
  cibleId: string;
  type: TypeContenu;
  media: string[];
  titre: string;
  description: string;
  dureeS: number | null;
  info: CreatorInfo | null;
  whatsappPret: boolean;
  relaisWhatsappLe?: string | null;
}) {
  const [c, setC] = useState<ChoixPublication>(() => choixInitial(titre, description));
  const [pending, start] = useTransition();
  const [pendingWa, startWa] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [msgWa, setMsgWa] = useState<{ ok: boolean; texte: string } | null>(null);
  const [copie, setCopie] = useState(false);
  const [publishId, setPublishId] = useState<string | null>(null);
  const [statut, setStatut] = useState<string | null>(null);
  const router = useRouter();
  const maj = (p: Partial<ChoixPublication>) => setC((x) => ({ ...x, ...p }));

  const verdict = useMemo(
    () => (info ? validerChoix(c, info, type, dureeS) : null),
    [c, info, type, dureeS],
  );
  const etiquette = etiquetteCommerciale(c, type);
  const decl = declaration(c);
  const marquePrivee = c.commercial && c.contenuDeMarque;
  const textePret = useMemo(
    () => composerTextePublicationManuel({ titre: c.titre, description: c.description, type }),
    [c.titre, c.description, type],
  );

  // Règle 5 : suivre le traitement jusqu'à un état final (3 minutes au plus).
  useEffect(() => {
    if (!publishId) return;
    let fini = false;
    let n = 0;
    const tic = async () => {
      if (fini || n++ > 36) return;
      const s = await statutPublicationTikTok(publishId);
      if (s) setStatut(s.raison ? `${s.statut} (${s.raison})` : s.statut);
      if (s && (s.statut === 'PUBLISH_COMPLETE' || s.statut === 'FAILED')) return;
      setTimeout(tic, 5000);
    };
    tic();
    return () => {
      fini = true;
    };
  }, [publishId]);

  if (publishId) {
    return (
      <div className="space-y-2 rounded-panel border border-up/40 bg-surface p-5 text-sm">
        <p className="text-up">Publication envoyée à TikTok.</p>
        <p className="text-muted">
          Le traitement par TikTok peut prendre quelques minutes avant que la publication apparaisse sur le profil.
        </p>
        <p className="text-ivory">Statut : {statut ?? 'en attente…'}</p>
      </div>
    );
  }

  const nom = info?.creator_nickname ?? info?.creator_username ?? 'compte non autorisé';

  async function copierTexte() {
    try {
      await navigator.clipboard.writeText(textePret);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      setMsgWa({ ok: false, texte: 'Copie bloquée par le navigateur.' });
    }
  }

  return (
    <div className="space-y-4 rounded-panel border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {info?.creator_avatar_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={info.creator_avatar_url} alt="" width={36} height={36} className="rounded-full" />
          )}
          <p className="text-sm text-ivory">
            {info ? (
              <>
                Publication sur le compte TikTok <b>{nom}</b>
                {info.creator_username ? <span className="text-muted"> (@{info.creator_username})</span> : null}
              </>
            ) : (
              <>
                Prêt pour publication manuelle ({type === 'video' ? 'vidéo MP4' : 'visuel'})
                {relaisWhatsappLe ? (
                  <span className="ml-2 rounded-full border border-up/40 bg-up/10 px-2 py-0.5 text-[11px] text-up">
                    Relayé WhatsApp
                  </span>
                ) : null}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pendingWa || !whatsappPret}
            title={!whatsappPret ? 'Configurez votre numéro WhatsApp et WAHA en haut de page' : undefined}
            onClick={() => {
              setMsgWa(null);
              startWa(async () => {
                const r = await envoyerTikTokSurWhatsapp(cible, cibleId, c.titre, c.description);
                setMsgWa(r.ok ? { ok: true, texte: r.message } : { ok: false, texte: r.raison });
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-up px-3.5 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
          >
            <Send size={13} aria-hidden />
            {pendingWa ? 'Envoi WhatsApp…' : 'Envoyer sur mon WhatsApp'}
          </button>

          <button
            type="button"
            onClick={copierTexte}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg px-3 py-2 text-xs text-ivory hover:border-accent/40"
          >
            {copie ? <Check size={13} className="text-up" aria-hidden /> : <Copy size={13} aria-hidden />}
            {copie ? 'Copié ✓' : 'Copier texte + hashtags'}
          </button>

          <a
            href={media[0]}
            download={type === 'video' ? `westbourse-${cibleId}.mp4` : `westbourse-${cibleId}.jpg`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg px-3 py-2 text-xs text-muted hover:text-ivory"
          >
            <Download size={13} aria-hidden />
            Télécharger
          </a>
        </div>
      </div>

      {msgWa && (
        <p role="status" className={`text-xs font-medium ${msgWa.ok ? 'text-up' : 'text-down'}`}>
          {msgWa.texte}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <div>
          {type === 'video' ? (
            <video src={media[0]} controls playsInline preload="metadata" className="w-full rounded-lg border border-border" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={media[0]} alt="Aperçu de la photo" className="w-full rounded-lg border border-border" />
          )}
          <p className="mt-1 text-[11px] text-faint">Aperçu du contenu publié.</p>
        </div>

        <div className="space-y-3 text-sm">
          <label className="block">
            <span className="text-xs text-muted">Titre</span>
            <textarea
              value={c.titre}
              onChange={(e) => maj({ titre: e.target.value })}
              rows={type === 'video' ? 5 : 2}
              className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-ivory"
            />
          </label>
          {type === 'photo' && (
            <label className="block">
              <span className="text-xs text-muted">Description / hashtags</span>
              <textarea
                value={c.description}
                onChange={(e) => maj({ description: e.target.value })}
                rows={4}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-ivory"
              />
            </label>
          )}

          {info ? (
            <>
              <label className="block">
                <span className="text-xs text-muted">Who can view this post</span>
                <select
                  value={c.visibilite ?? ''}
                  onChange={(e) => maj({ visibilite: e.target.value || null })}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-ivory"
                >
                  <option value="" disabled>
                    — Choisir —
                  </option>
                  {info.privacy_level_options.map((o) => (
                    <option
                      key={o}
                      value={o}
                      disabled={o === 'SELF_ONLY' && marquePrivee}
                      title={o === 'SELF_ONLY' && marquePrivee ? MESSAGE_MARQUE_PRIVEE : undefined}
                    >
                      {LIBELLE_VISIBILITE[o] ?? o}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className="space-y-1">
                <legend className="text-xs text-muted">Allow users to</legend>
                <label className={`flex items-center gap-2 ${info.comment_disabled ? 'opacity-40' : ''}`}>
                  <input type="checkbox" checked={c.commentaires} disabled={info.comment_disabled} onChange={(e) => maj({ commentaires: e.target.checked })} />
                  Comment
                </label>
                {type === 'video' && (
                  <>
                    <label className={`flex items-center gap-2 ${info.duet_disabled ? 'opacity-40' : ''}`}>
                      <input type="checkbox" checked={c.duo} disabled={info.duet_disabled} onChange={(e) => maj({ duo: e.target.checked })} />
                      Duet
                    </label>
                    <label className={`flex items-center gap-2 ${info.stitch_disabled ? 'opacity-40' : ''}`}>
                      <input type="checkbox" checked={c.collage} disabled={info.stitch_disabled} onChange={(e) => maj({ collage: e.target.checked })} />
                      Stitch
                    </label>
                  </>
                )}
              </fieldset>

              <fieldset className="space-y-1 rounded-lg border border-border p-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={c.commercial}
                    onChange={(e) => maj({ commercial: e.target.checked, votreMarque: false, contenuDeMarque: false })}
                  />
                  Disclose post content
                </label>
                <p className="text-[11px] text-faint">Indiquez si la publication fait la promotion de vous-même, d’une marque, d’un produit ou d’un service.</p>
                {c.commercial && (
                  <div className="space-y-1 pl-5">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={c.votreMarque} onChange={(e) => maj({ votreMarque: e.target.checked })} />
                      Your brand
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={c.contenuDeMarque}
                        onChange={(e) => maj({ contenuDeMarque: e.target.checked, visibilite: e.target.checked && c.visibilite === 'SELF_ONLY' ? null : c.visibilite })}
                      />
                      Branded content
                    </label>
                    {etiquette && <p className="text-xs text-accent">{etiquette}</p>}
                    {c.contenuDeMarque && <p className="text-[11px] text-faint">{MESSAGE_MARQUE_PRIVEE}</p>}
                  </div>
                )}
              </fieldset>

              <p className="text-xs text-muted">
                {decl.texte.split(/(Branded Content Policy|Music Usage Confirmation)/).map((morceau, i) => {
                  const lien = decl.liens.find((l) => l.libelle === morceau);
                  return lien ? (
                    <a key={i} href={lien.url} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                      {morceau}
                    </a>
                  ) : (
                    <span key={i}>{morceau}</span>
                  );
                })}
              </p>
            </>
          ) : (
            <p className="rounded-lg border border-border/70 bg-bg/50 px-3 py-2 text-xs text-muted">
              Envoi API TikTok indisponible tant que l’application TikTok n’est pas autorisée : utilisez{' '}
              <b className="text-ivory">Envoyer sur mon WhatsApp</b> pour publier manuellement en 10 secondes.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {info && (
              <button
                type="button"
                disabled={pending || !verdict?.ok}
                title={verdict && !verdict.ok && c.commercial && !c.votreMarque && !c.contenuDeMarque ? MESSAGE_SANS_OPTION : undefined}
                onClick={() =>
                  start(async () => {
                    setMessage(null);
                    const r = await publierTikTok(cible, cibleId, c);
                    if (r.ok) setPublishId(r.publishId);
                    else setMessage(r.raison);
                  })
                }
                className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg transition disabled:opacity-40"
              >
                {pending ? 'Publication…' : 'Publier sur TikTok'}
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await marquerTikTokPublieManuellement(cible, cibleId);
                  router.refresh();
                })
              }
              className="rounded-lg border border-up/40 px-3 py-2 text-xs text-up hover:bg-up/10"
            >
              Marquer publié manuellement
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await ecarterTikTok(cible, cibleId);
                  router.refresh();
                })
              }
              className="rounded-lg border border-border px-3 py-2 text-xs text-muted hover:text-ivory"
            >
              Écarter
            </button>
          </div>
          {verdict && !verdict.ok && <p className="text-xs text-faint">{verdict.raison}</p>}
          {message && (
            <p role="alert" className="text-xs text-down">
              {message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
