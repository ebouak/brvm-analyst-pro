# Porte e-mail sur les vidéos offertes de l'Academy

Date : 2026-11-30. Décision de l'exploitant (carte blanche).

## Objectif

Sur les vidéos des leçons gratuites, après un moment de lecture, demander une
adresse e-mail. Un seul champ : la personne continue la vidéo et son compte
gratuit est créé au passage.

## Décisions

1. **Où.** Vidéos des leçons offertes vues **sans session** :
   - Leçon 0 (`/formations/academy/lecon-0`, page statique, ouverte à tous) ;
   - leçons `LECONS_OFFERTES` (`lib/academy/leconsOffertes.ts`) rendues par
     `AcademyShell` → `LessonVideo`. Le serveur passe `porteEmail = freeTrial && !connecte` :
     en pratique la leçon `public` (Leçon 1 du Niveau 1). La leçon `compte` exige déjà une
     session, la porte ne s'y montre donc jamais.
   - Exclus : visite guidée (`VisiteGuidee`), vidéo du simulateur SGI, landing.
   - Les pages restent rendues au serveur : transcription, carte des acteurs et texte de
     leçon restent lisibles et indexables. Seule la lecture vidéo est arrêtée.
2. **Quand.** `SEUIL_PORTE_S = 45` secondes de lecture réelle (`cumulerLecture` ignore
   sauts et reculs), **ou** tête de lecture au-delà de 45 s (sinon avancer la barre
   contournerait la porte). L'introduction reste libre. Jamais pour une session, jamais
   à nouveau sur un navigateur où une adresse a été donnée (`localStorage`
   `wb_academy_porte_email`, lu et écrit sous try/catch). La session est revérifiée côté
   client (`getSession` + `onAuthStateChange`) car la Leçon 0 est statique.
3. **Comportement.** La vidéo s'arrête, une fenêtre modale s'ouvre (`role="dialog"`,
   `aria-modal`, focus piégé, Échap = « Plus tard »). « Plus tard » ferme la fenêtre ; la
   vidéo reste arrêtée sous un voile posé sur le lecteur, avec « Continuer la vidéo » qui
   rouvre la fenêtre. Toute reprise (contrôles natifs, clavier) est annulée tant que la
   porte est fermée.
4. **Envoi.** `signInWithOtp({ shouldCreateUser: true, captchaToken, emailRedirectTo })`,
   jeton Turnstile obtenu comme sur `/login` (même widget, même clé de site).
   `emailRedirectTo` = `/auth/callback?next=<leçon>` : le client navigateur est en PKCE, il
   faut l'échange de code du retour existant ; `next` est filtré (chemin interne seul).
   Succès seulement : drapeau posé, porte levée, lecture reprise, message
   « Vérifiez votre boîte mail : un lien vous connecte et enregistre votre progression. »
   Échec (débit, adresse refusée, captcha, autre) : message en clair, porte maintenue.
5. **Repli code.** `/login` fonctionne par code à 8 chiffres : le modèle d'e-mail Supabase
   peut ne contenir qu'un code. Sous le message de succès, un champ facultatif « Le
   courriel contient un code plutôt qu'un lien ? » appelle `verifyOtp`. Non vérifié ici :
   voir « Non vérifié ».
6. **Analytique.** `phCapture` (déjà soumis au bandeau de consentement) :
   `porte_email_vue`, `porte_email_envoye` (`marketing: bool`), `porte_email_ferme`. Propriété
   `lecon` seulement, jamais l'adresse.

## RGPD — mini-checklist

- **Données** : adresse e-mail (compte Supabase Auth). Si la case marketing est cochée,
  la même adresse dans `newsletter_subscribers`, `source = 'academy_video'`. Drapeau
  localStorage sans donnée personnelle.
- **Finalité** : accès au cours et suivi de progression ; newsletter à part.
- **Base légale** : contrat (le compte EST l'accès demandé, pas de case) ; consentement pour
  la newsletter — case **séparée, décochée**, puis double opt-in existant
  (`/api/newsletter/subscribe`, aucune nouvelle table ni migration).
- **Conservation** : celle du compte ; newsletter : jusqu'au désabonnement, non confirmée
  30 j après le dernier e-mail de confirmation (0133).
- **Droits** : export `GET /api/account/export`, suppression `DELETE /api/account/delete`,
  désabonnement par lien. Ligne d'information + lien `/confidentialite` dans la fenêtre.
- **Sécurité** : clé publique seule côté navigateur ; Turnstile ; écriture newsletter par la
  route serveur (service_role, 5 essais / 10 min / IP) ; aucune adresse dans les journaux
  ni dans PostHog. Un échec de l'inscription newsletter est affiché, jamais avalé.

## Non vérifié

- Le contenu réel du modèle d'e-mail Supabase (lien et/ou code), d'où le repli code.
- `/auth/callback` doit figurer dans la liste des URL de redirection Supabase (c'est le cas
  pour Google ; un lien magique partagerait la même règle).
