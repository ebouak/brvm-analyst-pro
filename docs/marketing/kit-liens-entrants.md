# Kit liens entrants WESTBOURSE — version sans API ouverte (2026-12-07)

Réécriture du kit « 100 backlinks ». Règle : l'API n'est **pas** ouverte (accord des
fournisseurs de données en attente, voir `/developers`). Elle n'apparaît que sous la forme
« API en liste d'attente », jamais comme un service disponible avec clé.

Retiré jusqu'à l'accord : annuaires d'API (RapidAPI, Postman, APIs.guru, SwaggerHub,
public-apis), article « accédez aux données en JSON », jeux de données Kaggle / Hugging Face /
Zenodo (redistribution de données BRVM). Reporté : Wikidata (2 sources tierces d'abord),
Trustpilot / G2 / Capterra (avis à solliciter), partenariat Sika Finance (décision de
l'exploitant). Adresse de contact sur toutes les fiches : `support@westbourse.com`.

---

## 1. Textes de fiche

### Français

- **Accroche (≤ 80)** : `Analyse de la BRVM : cours, notes A–F, dividendes, SGI, fiscalité UEMOA.`
- **Bio courte (≤ 150)** : `WESTBOURSE analyse la BRVM (8 pays UEMOA) : cours relevés en séance, notes A–F, rendement net d'IRVM, comparateur SGI, formation gratuite.`
- **Présentation (≤ 400)** :
  `WESTBOURSE est une plateforme francophone d'information sur la Bourse Régionale des Valeurs Mobilières (BRVM, Abidjan), qui couvre les 8 pays de l'UEMOA. Elle réunit les cours relevés environ toutes les 15 minutes en séance, une notation quantitative A–F par action, le rendement net d'impôt et d'inflation, un comparateur des frais des SGI et une formation gratuite.`
- **Description complète (≤ 1000)** :
  `WESTBOURSE (https://www.westbourse.com) rend l'information financière de la BRVM (Côte d'Ivoire, Sénégal, Bénin, Burkina Faso, Mali, Niger, Togo, Guinée-Bissau) lisible, sourcée et vérifiable. Chaque société cotée a sa fiche : cours en francs CFA, fondamentaux tirés des états financiers publiés, calendrier des dividendes et notation quantitative A–F. La plateforme propose aussi un contrôle quotidien de la qualité des données face au Bulletin officiel de la cote (/qualite-donnees), un calculateur de fiscalité IRVM/IRC et de rendement réel (/fiscalite, /rendement-vrai), un comparateur des frais des SGI agréées (/comparateur-sgi), un indice de nervosité et un Stress Monitor (/nervosite, /stress-monitor), et des cours gratuits sans compte (/formation-bourse-brvm). Une API est en préparation, avec une liste d'attente (/developers). Contenu informatif et pédagogique, sans conseil en investissement.`

### English

- **Tagline (≤ 80)**: `BRVM stock market analytics: quotes, A–F scores, dividends, broker fees.`
- **Short bio (≤ 150)**: `Market information for the BRVM (Abidjan, 8 WAEMU countries): intraday quotes, A–F scores, after-tax yields, broker fee comparison, free courses.`
- **Pitch (≤ 400)**:
  `WESTBOURSE is an independent market information and investor education platform for the BRVM, the regional stock exchange of the 8 WAEMU countries in West Africa. It offers quotes refreshed about every 15 minutes during the session, quantitative A–F stock scores, after-tax and inflation-adjusted return tools, a broker fee comparison, a market Stress Monitor and free lessons.`
- **Full profile (≤ 1000)**:
  `WESTBOURSE provides structured market information, quantitative scoring and investor education for the BRVM (Bourse Régionale des Valeurs Mobilières, Abidjan — Côte d'Ivoire, Senegal, Benin, Burkina Faso, Mali, Niger, Togo, Guinea-Bissau). It covers every listed company with prices in CFA francs, fundamentals from published financial statements, dividend calendars and A–F quantitative scores (/societes); bond yields and duration; a fee comparison of licensed brokers (/comparateur-sgi); WAEMU tax and real-return calculators (/fiscalite, /rendement-vrai); market stress monitoring (/stress-monitor); and free courses (/formation-bourse-brvm). A data API is in preparation with a waiting list (/developers). Informational and educational only; not investment advice.`

### Champs annexes

- **Catégories** : Finance, Investing, Fintech, Education, Africa.
- **Langue** : français (interface), données en FCFA (XOF).
- **Prix** : gratuit, avec offre Premium (renvoyer vers `/pricing`, n'écrire aucun montant).
- **Réseaux** : LinkedIn, Facebook, TikTok déjà en ligne ; X et YouTube à créer puis à ajouter
  dans `sameAs` (`frontend/app/layout.tsx`).

---

## 2. Article Dev.to / Medium — sans l'API

**Titre** : `Rendement d'une action à la BRVM : du dividende affiché à ce qui reste vraiment`
**Tags** : `finance`, `africa`, `investing`, `education`
**Canonical URL** : `https://www.westbourse.com/rendement-vrai`

```markdown
Sur la BRVM, la bourse commune aux huit pays de l'UEMOA, on compare souvent les actions par
leur « rendement du dividende ». Ce chiffre répond pourtant à une seule question : combien la
société a versé, rapporté au cours. Il ne dit pas ce que l'épargnant garde.

Trois étapes séparent le chiffre affiché du rendement réel.

## 1. L'impôt sur le dividende

À la BRVM, le dividende est soumis à l'impôt sur le revenu des valeurs mobilières (IRVM),
retenu à la source. Son taux dépend du pays de la société et du statut de l'investisseur.
En Côte d'Ivoire, il est de 12 % pour une personne physique et de 10 % pour une personne
morale depuis l'annexe fiscale à la loi de finances 2025.

Piège fréquent : certains montants publiés sont déjà nets d'impôt, d'autres bruts. Retirer
l'impôt d'un montant déjà net revient à le compter deux fois.

## 2. Les frais d'achat et de vente

Tout ordre passe par une SGI (société de gestion et d'intermédiation) agréée. Courtage, frais
de place et taxes s'ajoutent à l'achat et à la vente, et pèsent d'autant plus que l'ordre est
petit. Sur une détention courte, ils peuvent absorber une part importante du dividende.

## 3. L'inflation

Un rendement de 7 % avec une inflation de 4 % ne protège pas le même pouvoir d'achat qu'un
rendement de 7 % avec une inflation de 1 %. Le rendement réel se calcule ainsi :

    (1 + rendement nominal) / (1 + inflation) − 1

## Exemple fictif

Une société imaginaire cote 10 000 FCFA et verse un dividende brut de 700 FCFA (7 %).
- Après un IRVM de 12 % : 616 FCFA, soit 6,16 %.
- Avec une inflation hypothétique de 3 % : (1,0616 / 1,03) − 1 ≈ 3,07 %.

Les frais de SGI s'ajoutent encore, selon le courtier et la taille de l'ordre.

## Faire le calcul sur une vraie valeur

Le [calculateur de rendement réel](https://www.westbourse.com/rendement-vrai) de WESTBOURSE
applique ces étapes aux sociétés cotées, et le
[comparateur de SGI](https://www.westbourse.com/comparateur-sgi) aide à estimer les frais.

*Contenu pédagogique, sans conseil en investissement.*
```

---

## 3. Presse (Financial Afrik, Agence Ecofin)

L'e-mail de pitch et la tribune du kit d'origine peuvent partir tels quels : ils ne parlent
pas de l'API. Deux retouches :

- signer d'un nom de personne et de `support@westbourse.com` (pas d'adresse personnelle) ;
- dans la tribune, remplacer « TVA ou de la Taxe sur les Activités Financières (TAF) » par
  « des taxes applicables selon le pays » : le régime varie d'un État à l'autre et la
  tribune ne le détaille pas.

---

## 4. Les 15 sites, dans l'ordre

| # | Site | Pourquoi | Texte à utiliser |
|---|---|---|---|
| 1 | Bing Webmaster + IndexNow | indexation Bing / Copilot / ChatGPT Search | — (ajout du site + plan du site) |
| 2 | Crunchbase | fiche d'entité reprise par les LLM | Présentation FR / Full profile EN |
| 3 | Chaîne YouTube | `sameAs`, vidéos de séance | Bio courte |
| 4 | Compte X | `sameAs` | Bio courte |
| 5 | Product Hunt | lancement | Tagline + Pitch EN |
| 6 | AlternativeTo | page « alternative à » | Full profile EN |
| 7 | SaaSHub | annuaire | Pitch EN |
| 8 | Feedspot | flux `https://www.westbourse.com/rss.xml` | Bio courte |
| 9 | VC4A | écosystème africain | Description complète FR |
| 10 | F6S | écosystème startup | Full profile EN |
| 11 | Dev.to | article §2 avec canonical | Article §2 |
| 12 | Medium | même article, import avec canonical | Article §2 |
| 13 | Financial Afrik | tribune | §3 |
| 14 | Agence Ecofin | tribune | §3 |
| 15 | Wikidata | **seulement après** 2 sources tierces publiées (ex. 13 et 14) | fiche du kit, sans P6269 (API) |
