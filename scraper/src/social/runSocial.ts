import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { sendTelegramText } from '../alerts/channels.js';
import {
  envoyerImageUrlWaha,
  envoyerTexteWahaSansApercu,
  pauseEntreEnvois,
  wahaConfiguree,
} from '../whatsapp/passerelle.js';
import { jetonUtilisable, type ReseauSocial } from './jetons.js';
import {
  CLE_WHATSAPP_AUTO,
  CLE_WHATSAPP_DESTINATAIRE,
  peutRelayerTiktok,
  resoudreConfigRelais,
  type ConfigRelaisScraper,
  type ReglageRelaisRow,
} from './relaisWhatsapp.js';
import { prendreVerrou, terminer, ignorer, proposer } from './verrou.js';
import { publierLinkedIn } from './linkedin.js';
import { PLAFOND_SOCIAL_JOUR, repartir, texteLinkedIn, texteTikTok, type ArticleSocial } from './texte.js';

/**
 * Articles PUBLIÉS aujourd'hui vers les réseaux. Appelée par le cron des
 * articles (17:00 UTC) après WhatsApp/Telegram, et seule par `social:articles`
 * pour une reprise manuelle.
 */
const SITE = (process.env.SITE_URL || 'https://www.westbourse.com').replace(/\/+$/, '');

export interface ResultatSocial {
  linkedin: number;
  /** Publications TikTok préparées, en attente de validation. */
  tiktok: number;
  echecs: number;
  ignores: number;
}

async function alerter(sujet: string, corps: string): Promise<void> {
  try {
    await sendTelegramText({ subject: sujet, body: corps, operateur: true });
  } catch (e) {
    logger.error({ err: (e as Error).message }, 'réseaux : alerte Telegram impossible');
  }
}

async function lireRelaisWhatsappExploitant(sb: ReturnType<typeof getSupabase>): Promise<ConfigRelaisScraper> {
  try {
    const { data } = await sb
      .from('ops_settings')
      .select('cle, valeur')
      .in('cle', [CLE_WHATSAPP_DESTINATAIRE, CLE_WHATSAPP_AUTO]);
    return resoudreConfigRelais(
      (data ?? []) as ReglageRelaisRow[],
      process.env.WHATSAPP_EXPLOITANT_CHAT_ID ?? null,
    );
  } catch {
    return resoudreConfigRelais([], process.env.WHATSAPP_EXPLOITANT_CHAT_ID ?? null);
  }
}

async function imagePaysage(slug: string): Promise<Buffer | null> {
  try {
    const r = await fetch(`${SITE}/api/articles/${slug}/image`, { signal: AbortSignal.timeout(30_000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function publierArticlesSociaux(aujourdhui: string): Promise<ResultatSocial> {
  const sb = getSupabase();
  const res: ResultatSocial = { linkedin: 0, tiktok: 0, echecs: 0, ignores: 0 };
  const debut = `${aujourdhui}T00:00:00Z`;
  const { data, error } = await sb
    .from('articles')
    .select('id, slug, type, titre, chapo')
    .eq('statut', 'publie')
    .gte('publie_le', debut)
    .order('publie_le');
  if (error) throw new Error(`articles (réseaux) : ${error.message}`);
  const articles = (data ?? []) as ArticleSocial[];
  if (articles.length === 0) return res;

  const relaisWa = await lireRelaisWhatsappExploitant(sb);
  const wahaPrete = wahaConfiguree();

  for (const reseau of ['linkedin', 'tiktok'] as ReseauSocial[]) {
    const jeton = await jetonUtilisable(reseau);
    const relaisActif =
      reseau === 'tiktok' &&
      peutRelayerTiktok({
        coupe: !jeton.ok ? jeton.coupe : false,
        auto: relaisWa.auto,
        destinataire: relaisWa.destinataire,
        wahaPrete,
      });

    if (!jeton.ok) {
      logger.info({ reseau, raison: jeton.raison }, 'réseaux : abstention API directe');
      if (jeton.alerter) {
        await alerter(
          `Réseaux : ${reseau} en panne`,
          `${articles.length} article(s) du jour non publiés directement sur ${reseau} : ${jeton.raison}.`,
        );
      }
      if (!relaisActif) continue;
    }

    const { data: lignes, error: eL } = await sb
      .from('publications_sociales')
      .select('cible_id, statut, lance_le')
      .eq('cible', 'article')
      .eq('reseau', reseau)
      .in('cible_id', articles.map((a) => a.id));
    if (eL) throw new Error(`publications_sociales : ${eL.message}`);
    const traces = (lignes ?? []) as { cible_id: string; statut: string; lance_le: string }[];
    const dejaTraites = new Set(traces.filter((t) => t.statut !== 'echec').map((t) => t.cible_id));
    const dejaAujourdhui = traces.filter((t) => ['publie', 'en_cours', 'a_valider'].includes(t.statut) && t.lance_le >= debut).length;
    const { aPublier, auDela } = repartir(articles.filter((a) => !dejaTraites.has(a.id)), dejaAujourdhui);

    for (const a of auDela) {
      await ignorer('article', a.id, reseau, `plafond de ${PLAFOND_SOCIAL_JOUR} articles par jour atteint`);
      res.ignores++;
    }

    if (reseau === 'tiktok') {
      let relaisEnvoyes = 0;
      let relaisEchecs = 0;

      for (const a of aPublier) {
        const t = texteTikTok(a);
        const mediaUrl = `${SITE}/api/articles/${a.slug}/photo.jpg`;
        const contenu: Record<string, unknown> = {
          type: 'photo',
          titre: t.titre,
          description: t.description,
          media: [mediaUrl],
          lien: `${SITE}/actualites/${a.slug}`,
        };

        if (await proposer('article', a.id, 'tiktok', contenu)) {
          res.tiktok++;
          if (relaisActif && relaisWa.destinataire) {
            const legende = `📰 Publication BRVM prête\n${t.titre}\n\n⬇️ Enregistrez l’image puis copiez le texte + hashtags ci-dessous.`;
            const rImg = await envoyerImageUrlWaha(relaisWa.destinataire, mediaUrl, legende, `${a.slug}.jpg`);
            let okPack = rImg.ok;
            let errPack = rImg.erreur ?? '';
            if (rImg.ok) {
              await pauseEntreEnvois();
              const rTxt = await envoyerTexteWahaSansApercu(relaisWa.destinataire, `${t.titre}\n\n${t.description}`);
              if (!rTxt.ok) {
                okPack = false;
                errPack = rTxt.erreur ?? 'sendText en échec';
              }
            }

            if (okPack) {
              relaisEnvoyes++;
              await sb
                .from('publications_sociales')
                .update({ contenu: { ...contenu, relais_whatsapp_le: new Date().toISOString() } })
                .eq('cible', 'article')
                .eq('cible_id', a.id)
                .eq('reseau', 'tiktok');
            } else {
              relaisEchecs++;
              logger.warn({ slug: a.slug, err: errPack }, 'réseaux : relais WhatsApp TikTok en échec');
              await alerter('Réseaux : relais WhatsApp TikTok en échec', `« ${a.titre} » non relayé sur WhatsApp (${errPack}).`);
            }
            await pauseEntreEnvois();
          }
        }
      }

      if (res.tiktok > 0) {
        const suffixeRelais = relaisActif
          ? ` Relais WhatsApp : ${relaisEnvoyes} envoyé(s)${relaisEchecs > 0 ? `, ${relaisEchecs} échec(s)` : ''}.`
          : '';
        await alerter(
          'TikTok : publications à valider',
          `${res.tiktok} article(s) prêt(s) pour TikTok.${suffixeRelais} À publier ici : ${SITE}/admin/reseaux/tiktok`,
        );
      }
      continue;
    }

    if (!jeton.ok) continue;

    for (const a of aPublier) {
      if (!(await prendreVerrou('article', a.id, reseau))) continue;
      try {
        if (!jeton.compteId) throw new Error('identifiant du profil LinkedIn absent, reconnectez LinkedIn');
        const postId = await publierLinkedIn({ token: jeton.token, auteur: jeton.compteId, texte: texteLinkedIn(a, SITE), image: await imagePaysage(a.slug), titreImage: a.titre });
        await terminer('article', a.id, reseau, { statut: 'publie', postId });
        res.linkedin++;
        logger.info({ reseau, slug: a.slug, postId }, 'réseaux : publié');
      } catch (e) {
        const msg = (e as Error).message;
        await terminer('article', a.id, reseau, { statut: 'echec', erreur: msg });
        res.echecs++;
        logger.error({ reseau, slug: a.slug, err: msg }, 'réseaux : échec');
        await alerter(`Réseaux : échec ${reseau}`, `« ${a.titre} » n'est pas parti sur ${reseau} : ${msg}. Relance possible (social:articles).`);
      }
    }
  }
  return res;
}
