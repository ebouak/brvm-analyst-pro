# Réponse automatique aux messages du formulaire de contact (email)

Statut : livrée en **mode ombre** (rien n'est envoyé). Migration `0290_contact_reponse_auto.sql`.
Prolonge `2026-10-21-contact-reponses-design.md` : le brouillon IA et la console existent ; ce
chantier retire l'humain de la boucle **seulement quand l'exploitant l'a décidé**, et seulement
quand plusieurs vérifications indépendantes passent.

## Décisions

1. **Mode ombre par défaut.** Le réglage vit dans `feature_flags` (`code = contact_reponse_auto`),
   colonne `mode` : `off | ombre | actif`. `acces = 'disabled'` (kill switch de `/admin/features`)
   force `off`. Ligne absente, mode vide ou inconnu = `off` : l'envoi n'a jamais lieu « par défaut ».
   Pourquoi une colonne et pas `acces` : sa contrainte n'admet que `free/premium/pro/disabled`, et
   y glisser trois états rendrait « free » (« ouvert à tous ») synonyme d'« envoyer sans relire ».
2. **Un seul module d'envoi** (`lib/contact/envoi.ts`) pour la console et l'automatique. Le
   destinataire est **relu dans la ligne du message** : aucun paramètre ne permet d'écrire à une
   autre adresse. Le comportement de la console est inchangé.
3. **Hors du chemin du visiteur** : `after()` (Next 15) après l'accusé, `maxDuration = 90`, IA
   bornée à 60 s. Une erreur ne remonte jamais au visiteur.
4. **Une tentative par message** : réservation atomique `auto_statut NULL → en_cours`.

## Chaîne de traitement (`lib/contact/reponseAuto.ts`)

```
mode ? ── off ──► fin (rien n'est écrit)
  │       illisible ──► [À TRAITER] « réglage illisible », rien n'est tenté
  ▼
réserver (atomique) ─ déjà pris ─► fin
  ▼
éligibilité : email seul · adresse du message · statut « nouveau » · pas un rebond / une absence
              · ≤ 1 réponse par adresse / 24 h · plafond global/jour (20, CONTACT_REPONSE_AUTO_MAX_JOUR)
  ▼
masquage (e-mails, téléphones) ─► genererBrouillon (DeepSeek → Gemini → Grok, outils de marché)
  ▼
4 portes, TOUTES évaluées : validation (validerBrouillon) · chiffres · troncature · conseil
  │ une échoue ──► message reste « nouveau », [À TRAITER] + raison + portes
  ▼
ombre : brouillon rangé (colonne `brouillon`), [OMBRE] sur Telegram, RIEN ne part
actif : envoi partagé + Auto-Submitted, statut « répondu » + `auto_statut = envoye` dans UNE écriture,
        audit (acteur « auto »), [ENVOYÉ] sur Telegram
```

### Les portes

- **Validation** : `validerBrouillon` (préambule d'assistant, Markdown, téléphone, adresses et liens
  hors liste).
- **Chiffres** : `chiffresEtrangers` du chatbot WhatsApp (source unique). Sources admises : retours
  d'outils de la génération, fiche produit fixe, message du visiteur (masqué). Un seul chiffre
  inconnu refuse tout le texte.
- **Troncature** : `finish_reason` du dernier appel (via `callAgentLlm(..., { surFin })`, option
  facultative, comportement des autres appelants inchangé). Seuls `stop`, `end_turn`,
  `stop_sequence` passent ; si le fournisseur est muet (`null`), le texte doit finir comme une
  phrase (ou une URL).
- **Conseil** (`lib/contact/gardeConseil.ts`, pur) : impératifs d'achat/vente, « je vous recommande »,
  « vous devriez acheter », « à acheter », objectif/prix cible, BUY/SELL/HOLD, promesses de gain…
  Texte normalisé (sans accents). Le filtre **pèche par excès** : un faux positif envoie à la
  console, un faux négatif enverrait une recommandation d'achat. Exemption : phrase procédurale
  (« pour acheter des actions, ouvrez un compte-titres auprès d'une SGI ») — c'est le cœur de la
  réponse aux débutants.

## Rapport Telegram

`[OMBRE]`, `[ENVOYÉ]`, `[À TRAITER]` + raison + résultat de chaque porte + lien console + question
(masquée) + réponse complète. Ni adresse e-mail ni numéro. Total ≤ 3 400 caractères (question ≤ 700,
la réponse prend le reste). L'échec de Telegram est journalisé, jamais bloquant.

> `alerterExploitant` n'est **pas** utilisé pour ce rapport : il tronque tout message à 900
> caractères, ce qui couperait la réponse que l'exploitant doit juger. Un envoi Telegram dédié
> (`reponseAutoDeps.ts`) reprend sa discipline : canal non configuré ignoré, jeton jamais journalisé.

## Ce que voit le visiteur (mode actif)

Le même email que celui de la console (signature, avertissement, bloc d'offre lu au catalogue),
plus une **mention fixe** : « Cette réponse a été rédigée automatiquement par l'assistant de
WESTBOURSE… répondez à cet email : un membre de l'équipe vous lira » (`Reply-To` = support@). En-tête
`Auto-Submitted: auto-replied` (RFC 3834). L'accusé de réception existant part toujours avant.

## RGPD

Donnée nouvelle : `contact_messages.auto_statut`, `auto_raison`, `auto_at` — un code d'état, une
raison technique, un instant. Pas de texte, pas d'adresse. Même table, RLS sans policy
(service_role seul), purge 12 mois après la dernière activité (inchangée). Le fournisseur d'IA ne
reçoit que prénom + message **masqué**. Mention dans `/confidentialite` et `docs/RGPD.md`.

## Passer d'un mode à l'autre

```sql
update public.feature_flags set mode = 'actif' where code = 'contact_reponse_auto';  -- envoie
update public.feature_flags set mode = 'ombre' where code = 'contact_reponse_auto';  -- rédige, ne
                                                                                      -- envoie pas
update public.feature_flags set mode = 'off'   where code = 'contact_reponse_auto';  -- coupe
```

Coupure d'urgence sans SQL : passer la fonctionnalité à « Désactivée » dans `/admin/features`.
Prise en compte immédiate (le réglage est relu à chaque message, sans cache).

## Critère pour passer en « actif »

Une à deux semaines d'ombre : lire chaque rapport, compter les `[À TRAITER]` (faux positifs du
filtre ?) et les `[OMBRE]` qu'on aurait corrigés avant envoi. Passer en actif si aucune réponse
préparée n'aurait dû être corrigée. **Décision de l'exploitant.**

## Risques résiduels (assumés)

- **Relais d'envoi** : le formulaire accepte n'importe quelle adresse ; en mode actif, un tiers peut
  provoquer l'envoi d'**une** réponse à l'adresse d'un autre. Atténuants : texte borné par les
  portes (aucun lien hors domaines, aucune adresse, aucun téléphone), une réponse par adresse et par
  24 h, plafond global/jour, limite par IP existante (5 / 10 min), mention fixe et lien vers une
  personne. Même exposition que l'accusé, avec un contenu moins fixe.
- **Envoi incertain** (Resend 5xx / délai) : le message redevient « nouveau » et le rapport le dit
  (« INCERTAIN ») pour ne pas doubler à la main.
- **Instance interrompue** (fonction tuée en plein traitement) : le message reste « nouveau »
  (`auto_statut = en_cours`), visible dans la console ; pas de reprise automatique.
- **Filtre de conseil** : liste de motifs, pas un classifieur ; d'où le mode ombre.
- **Migration non appliquée** : le réglage est lu en premier ; colonne ou ligne absente = `off`
  silencieux (un seul avertissement serveur), jamais d'erreur côté visiteur.

## Tests

`lib/contact/` : `gardeConseil.test.ts` (refus et admis), `reponseAutoPur.test.ts` (réglage,
éligibilité, masquage, portes, rapport et sa borne), `reponseAuto.test.ts` (off / ombre / actif et
chaque échec, avec dépendances factices), `envoi.test.ts` (chemin console inchangé, chemin
automatique). `tests/contact-accuse.test.ts` inchangé et vert.
