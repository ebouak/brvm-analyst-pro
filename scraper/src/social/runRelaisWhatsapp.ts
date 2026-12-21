import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { sendTelegramText } from '../alerts/channels.js';
import {
  envoyerImageUrlWaha,
  envoyerTexteWahaSansApercu,
  envoyerVideoUrlWaha,
  pauseEntreEnvois,
  wahaConfiguree,
} from '../whatsapp/passerelle.js';
import {
  CLE_WHATSAPP_AUTO,
  CLE_WHATSAPP_DESTINATAIRE,
  composerLegendeMedia,
  composerTexteRelais,
  peutRelayerTiktok,
  resoudreConfigRelais,
  urlMediaRelaisAutorisee,
  type ReglageRelaisRow,
} from './relaisWhatsapp.js';

export interface OptionsRelaisWhatsapp {
  depuis?: string;
  maxLot?: number;
  dryRun?: boolean;
}

export interface ResultatRelaisWhatsapp {
  candidats: number;
  envoyes: number;
  ignores: number;
  echecs: number;
  raisonArret?: string;
}

interface PublicationRelaisRow {
  cible: string;
  cible_id: string;
  statut: string;
  contenu: Record<string, unknown> | null;
  lance_le: string;
}

async function alerter(sujet: string, corps: string): Promise<void> {
  try {
    await sendTelegramText({ subject: sujet, body: corps, operateur: true });
  } catch (e) {
    logger.error({ err: (e as Error).message }, 'relais-whatsapp : alerte Telegram impossible');
  }
}

/**
 * Rattrape automatiquement vers WhatsApp (conversation « Vous » / exploitant)
 * les publications TikTok restées en attente (`a_valider` / `echec`) et non encore relayées.
 */
export async function runRelaisWhatsapp(
  opts: OptionsRelaisWhatsapp = {},
): Promise<ResultatRelaisWhatsapp> {
  const sb = getSupabase();

  // « Couper, c'est couper » : si TikTok est coupé dans l'admin, aucun relais.
  const { data: tokenRow, error: eToken } = await sb
    .from('social_tokens')
    .select('actif')
    .eq('reseau', 'tiktok')
    .maybeSingle();
  if (eToken) throw new Error(`social_tokens (tiktok) : ${eToken.message}`);
  if (tokenRow && tokenRow.actif === false) {
    logger.info('relais-whatsapp : TikTok coupé dans social_tokens, arrêt');
    return { candidats: 0, envoyes: 0, ignores: 0, echecs: 0, raisonArret: 'tiktok_coupe' };
  }

  const { data: settingsRows, error: eSet } = await sb
    .from('ops_settings')
    .select('cle, valeur')
    .in('cle', [CLE_WHATSAPP_DESTINATAIRE, CLE_WHATSAPP_AUTO]);
  if (eSet) throw new Error(`ops_settings : ${eSet.message}`);

  const config = resoudreConfigRelais(
    (settingsRows ?? []) as ReglageRelaisRow[],
    process.env.WHATSAPP_EXPLOITANT_CHAT_ID ?? null,
  );
  const wahaPrete = opts.dryRun ? true : wahaConfiguree();

  if (
    !peutRelayerTiktok({
      coupe: false,
      auto: config.auto,
      destinataire: config.destinataire,
      wahaPrete,
    })
  ) {
    logger.info(
      { auto: config.auto, destinataireConfigure: Boolean(config.destinataire), wahaPrete },
      'relais-whatsapp : relais inactif ou passerelle WAHA non configurée',
    );
    return {
      candidats: 0,
      envoyes: 0,
      ignores: 0,
      echecs: 0,
      raisonArret: 'relais_inactif_ou_waha_non_configuree',
    };
  }

  const destinataire = config.destinataire!;
  const depuisIso =
    opts.depuis && /^\d{4}-\d{2}-\d{2}$/.test(opts.depuis)
      ? `${opts.depuis}T00:00:00Z`
      : new Date(Date.now() - 7 * 86_400_000).toISOString();
  const maxLot = Math.min(4, Math.max(1, Math.trunc(opts.maxLot ?? 4)));
  const r2PublicUrl = (process.env.R2_PUBLIC_URL || 'https://media.westbourse.com').trim();

  const { data: rows, error: ePub } = await sb
    .from('publications_sociales')
    // Pas de colonne `id` : la clé est (cible, cible_id, reseau), migration 0170.
    .select('cible, cible_id, statut, contenu, lance_le')
    .eq('reseau', 'tiktok')
    .in('statut', ['a_valider', 'echec'])
    .gte('lance_le', depuisIso)
    .order('lance_le', { ascending: true })
    .limit(20);
  if (ePub) throw new Error(`publications_sociales : ${ePub.message}`);

  let ignores = 0;
  const eligibles: {
    row: PublicationRelaisRow;
    contenu: Record<string, unknown>;
    mediaUrl: string;
    type: 'video' | 'photo';
    titre: string;
    description: string;
  }[] = [];

  for (const raw of (rows ?? []) as PublicationRelaisRow[]) {
    const contenu =
      raw.contenu && typeof raw.contenu === 'object' && !Array.isArray(raw.contenu)
        ? raw.contenu
        : null;
    if (!contenu) {
      ignores++;
      continue;
    }
    if (contenu.relais_whatsapp_le) continue;

    const mediaArr = Array.isArray(contenu.media) ? contenu.media : [];
    const mediaUrl = typeof mediaArr[0] === 'string' ? mediaArr[0].trim() : '';
    if (!mediaUrl || !urlMediaRelaisAutorisee(mediaUrl, r2PublicUrl)) {
      ignores++;
      continue;
    }

    const type: 'video' | 'photo' =
      contenu.type === 'video' || raw.cible === 'video' ? 'video' : 'photo';
    const titre = typeof contenu.titre === 'string' ? contenu.titre : `Publication ${raw.cible_id}`;
    const description = typeof contenu.description === 'string' ? contenu.description : '';
    eligibles.push({ row: raw, contenu, mediaUrl, type, titre, description });
  }

  const lot = eligibles.slice(0, maxLot);
  if (opts.dryRun) {
    logger.info(
      {
        candidats: eligibles.length,
        lot: lot.map((x) => ({ cible: x.row.cible, cible_id: x.row.cible_id, type: x.type })),
        ignores,
      },
      'relais-whatsapp : dry-run',
    );
    return {
      candidats: eligibles.length,
      envoyes: 0,
      ignores,
      echecs: 0,
      raisonArret: 'dry_run',
    };
  }

  let envoyes = 0;
  let echecs = 0;

  for (const item of lot) {
    const legende = composerLegendeMedia({
      cible: item.row.cible,
      cibleId: item.row.cible_id,
      type: item.type,
      titre: item.titre,
    });
    const texte = composerTexteRelais({
      titre: item.titre,
      description: item.description,
    });

    const rMedia =
      item.type === 'video'
        ? await envoyerVideoUrlWaha(
            destinataire,
            item.mediaUrl,
            legende,
            `westbourse-${item.row.cible_id}.mp4`,
          )
        : await envoyerImageUrlWaha(
            destinataire,
            item.mediaUrl,
            legende,
            `westbourse-${item.row.cible_id}.jpg`,
          );

    if (!rMedia.ok) {
      echecs++;
      const errMsg = rMedia.erreur ?? 'envoi média en échec';
      logger.warn(
        { cible: item.row.cible, cible_id: item.row.cible_id, err: errMsg },
        'relais-whatsapp : média non envoyé',
      );
      await alerter(
        'Relais WhatsApp TikTok en échec',
        `${item.row.cible} ${item.row.cible_id} non relayé (média : ${errMsg}).`,
      );
      await pauseEntreEnvois();
      continue;
    }

    // Estampiller immédiatement après l'envoi du média pour éviter tout doublon
    // vidéo si l'envoi du texte d'accompagnement venait à échouer ensuite.
    const { error: eMaj } = await sb
      .from('publications_sociales')
      .update({
        contenu: { ...item.contenu, relais_whatsapp_le: new Date().toISOString() },
      })
      .eq('cible', item.row.cible)
      .eq('cible_id', item.row.cible_id)
      .eq('reseau', 'tiktok');
    if (eMaj) {
      logger.warn({ err: eMaj.message }, 'relais-whatsapp : horodatage non écrit');
    }

    await pauseEntreEnvois();
    const rTxt = await envoyerTexteWahaSansApercu(destinataire, texte);
    if (!rTxt.ok) {
      echecs++;
      const errTxt = rTxt.erreur ?? 'sendText en échec';
      logger.warn(
        { cible: item.row.cible, cible_id: item.row.cible_id, err: errTxt },
        'relais-whatsapp : texte non envoyé (média déjà envoyé et verrouillé)',
      );
      await alerter(
        'Relais WhatsApp TikTok en échec',
        `${item.row.cible} ${item.row.cible_id} : média envoyé et verrouillé, mais texte non envoyé (${errTxt}).`,
      );
    } else {
      envoyes++;
    }

    await pauseEntreEnvois();
  }

  return {
    candidats: eligibles.length,
    envoyes,
    ignores,
    echecs,
  };
}
