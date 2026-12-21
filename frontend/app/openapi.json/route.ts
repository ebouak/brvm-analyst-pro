import { NextResponse } from 'next/server';

export const revalidate = 3600;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com').replace(/\/+$/, '');

const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'WESTBOURSE BRVM Public API (en préparation)',
    version: '1.0.0',
    description:
      `Spécification préliminaire de l'API REST en préparation pour les données de marché de la BRVM (Bourse Régionale des Valeurs Mobilières, Abidjan — 8 pays de l'UEMOA). L'accès est actuellement en liste d'attente sur ${SITE_URL}/developers dans l'attente de l'accord des fournisseurs de données. Les cours sont exprimés en francs CFA (FCFA, code XOF). Contenu strictement informatif et pédagogique : ne constitue pas un conseil en investissement.`,
    contact: {
      name: 'WESTBOURSE',
      url: `${SITE_URL}/contact`,
    },
  },
  externalDocs: {
    description: `Liste d'attente API développeurs et plan documentaire IA (${SITE_URL}/llms.txt)`,
    url: `${SITE_URL}/developers`,
  },
  servers: [
    {
      url: SITE_URL,
      description: 'Production',
    },
  ],
  security: [{ ApiKeyAuth: [] }],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: `Accès en liste d'attente sur ${SITE_URL}/developers (en attente de l'accord des fournisseurs de données).`,
      },
    },
    schemas: {
      ErreurApi: {
        type: 'object',
        required: ['error'],
        properties: {
          error: { type: 'string', example: 'Clé API manquante ou invalide.' },
        },
      },
      ActionResume: {
        type: 'object',
        required: ['code', 'nom', 'cours', 'variation_pct', 'volume', 'valeur_echangee'],
        properties: {
          code: { type: 'string', example: 'SNTS' },
          nom: { type: 'string', nullable: true, example: 'SONATEL' },
          cours: { type: 'number', nullable: true, example: 28150 },
          variation_pct: { type: 'number', nullable: true, example: 0.54 },
          volume: { type: 'integer', nullable: true, example: 21619 },
          valeur_echangee: { type: 'number', nullable: true, example: 608600000 },
        },
      },
      PointHistoriqueAction: {
        type: 'object',
        required: ['date', 'cours', 'variation_pct', 'volume'],
        properties: {
          date: { type: 'string', format: 'date', example: '2026-12-04' },
          cours: { type: 'number', nullable: true, example: 28150 },
          variation_pct: { type: 'number', nullable: true, example: 0.54 },
          volume: { type: 'integer', nullable: true, example: 21619 },
        },
      },
      IndiceBrvm: {
        type: 'object',
        required: ['code', 'nom', 'valeur', 'variation_pct'],
        properties: {
          code: { type: 'string', example: 'BRVMC' },
          nom: { type: 'string', nullable: true, example: 'BRVM Composite' },
          valeur: { type: 'number', nullable: true, example: 438.68 },
          variation_pct: { type: 'number', nullable: true, example: 0.5 },
        },
      },
      ObligationBrvm: {
        type: 'object',
        required: [
          'code',
          'designation',
          'emetteur',
          'taux_coupon_pct',
          'maturite',
          'cours',
          'volume',
          'ytm_pct',
          'duration_modifiee',
        ],
        properties: {
          code: { type: 'string', example: 'EOSB.O1' },
          designation: { type: 'string', nullable: true, example: 'ETAT DU SENEGAL 6.50% 2023-2028' },
          emetteur: { type: 'string', nullable: true, example: 'ETAT DU SENEGAL' },
          taux_coupon_pct: { type: 'number', nullable: true, example: 6.5 },
          maturite: { type: 'string', nullable: true, example: '2028-12-31' },
          cours: { type: 'number', nullable: true, example: 99.5 },
          volume: { type: 'integer', nullable: true, example: 150 },
          ytm_pct: { type: 'number', nullable: true, example: 6.7 },
          duration_modifiee: { type: 'number', nullable: true, example: 2.4 },
        },
      },
    },
    responses: {
      Unauthorized: {
        description: 'Clé API manquante ou invalide.',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErreurApi' } } },
      },
      Forbidden: {
        description: 'Client API désactivé.',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErreurApi' } } },
      },
      NotFound: {
        description: 'Ressource ou séance introuvable.',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErreurApi' } } },
      },
      TooManyRequests: {
        description: 'Quota de requêtes dépassé.',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErreurApi' } } },
      },
    },
  },
  paths: {
    '/api/public/v1/actions': {
      get: {
        summary: 'Actions cotées à la dernière séance BRVM',
        description: 'Retourne toutes les actions de la dernière séance BRVM (cours en FCFA, variation, volume et valeur échangée).',
        security: [{ ApiKeyAuth: [] }],
        responses: {
          '200': {
            description: 'Liste des actions de la dernière séance.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['source', 'date', 'count', 'actions'],
                  properties: {
                    source: { type: 'string', example: 'WESTBOURSE — BRVM' },
                    date: { type: 'string', format: 'date', example: '2026-12-04' },
                    count: { type: 'integer', example: 47 },
                    actions: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/ActionResume' },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/api/public/v1/actions/{code}': {
      get: {
        summary: "Cours et historique récent (90 séances) d'une action BRVM",
        description: "Retourne le dernier cours et l'historique des 90 dernières séances disponibles pour le ticker demandé.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'code',
            in: 'path',
            required: true,
            description: 'Code mnémonique BRVM de l’action (ex. SNTS, ONTBF, ETIT).',
            schema: { type: 'string', example: 'SNTS' },
          },
        ],
        responses: {
          '200': {
            description: "Dernier cours et historique d'une action BRVM.",
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['source', 'code', 'cours', 'variation_pct', 'date', 'historique'],
                  properties: {
                    source: { type: 'string', example: 'WESTBOURSE — BRVM' },
                    code: { type: 'string', example: 'SNTS' },
                    cours: { type: 'number', nullable: true, example: 28150 },
                    variation_pct: { type: 'number', nullable: true, example: 0.54 },
                    date: { type: 'string', format: 'date', example: '2026-12-04' },
                    historique: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PointHistoriqueAction' },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/api/public/v1/indices': {
      get: {
        summary: 'Indices BRVM de la dernière séance',
        description: 'Retourne les indices BRVM de la dernière séance disponible (BRVM-Composite, BRVM-30, indices sectoriels).',
        security: [{ ApiKeyAuth: [] }],
        responses: {
          '200': {
            description: 'Liste des indices de la dernière séance.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['source', 'date', 'indices'],
                  properties: {
                    source: { type: 'string', example: 'WESTBOURSE — BRVM' },
                    date: { type: 'string', format: 'date', example: '2026-12-04' },
                    indices: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/IndiceBrvm' },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/api/public/v1/obligations': {
      get: {
        summary: 'Obligations cotées BRVM avec YTM et duration modifiée',
        description: 'Retourne les obligations de la dernière séance avec le rendement à l’échéance (YTM) et la duration modifiée dérivés.',
        security: [{ ApiKeyAuth: [] }],
        responses: {
          '200': {
            description: 'Liste des obligations de la dernière séance.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['source', 'date', 'count', 'obligations'],
                  properties: {
                    source: { type: 'string', example: 'WESTBOURSE — BRVM' },
                    date: { type: 'string', format: 'date', example: '2026-12-04' },
                    count: { type: 'integer', example: 30 },
                    obligations: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/ObligationBrvm' },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
  },
};

export async function GET() {
  return NextResponse.json(OPENAPI_SPEC, {
    headers: {
      'Content-Type': 'application/openapi+json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
