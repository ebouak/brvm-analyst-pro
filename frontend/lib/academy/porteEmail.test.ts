import { describe, expect, it } from 'vitest';
import {
  SEUIL_PORTE_S,
  cumulerLecture,
  doitBloquer,
  emailValide,
  lienRetour,
  messageErreurEnvoi,
  normaliserEmail,
} from './porteEmail';

const base = { cumul: 0, position: 0, connecte: false, emailDonne: false, active: true };

describe('cumulerLecture', () => {
  it('ajoute la lecture continue', () => {
    expect(cumulerLecture(10, 5, 5.25)).toBeCloseTo(10.25);
  });
  it('ignore un saut en avant (barre de progression)', () => {
    expect(cumulerLecture(10, 5, 60)).toBe(10);
  });
  it('ignore un recul', () => {
    expect(cumulerLecture(10, 30, 2)).toBe(10);
  });
  it('ignore une valeur non numérique', () => {
    expect(cumulerLecture(10, Number.NaN, 3)).toBe(10);
  });
  it('atteint le seuil après 45 s de lecture par pas de 250 ms', () => {
    let cumul = 0;
    let t = 0;
    for (let i = 0; i < 180; i++) {
      const suivant = t + 0.25;
      cumul = cumulerLecture(cumul, t, suivant);
      t = suivant;
    }
    expect(cumul).toBeCloseTo(SEUIL_PORTE_S);
  });
});

describe('doitBloquer', () => {
  it('laisse l’introduction libre', () => {
    expect(doitBloquer({ ...base, cumul: 44, position: 44 })).toBe(false);
  });
  it('bloque après 45 s de lecture', () => {
    expect(doitBloquer({ ...base, cumul: 45, position: 45 })).toBe(true);
  });
  it('bloque si la tête de lecture dépasse le seuil sans lecture (contournement par saut)', () => {
    expect(doitBloquer({ ...base, cumul: 2, position: 70 })).toBe(true);
  });
  it('ne bloque jamais une personne connectée', () => {
    expect(doitBloquer({ ...base, cumul: 90, position: 90, connecte: true })).toBe(false);
  });
  it('ne bloque plus une fois l’adresse donnée sur ce navigateur', () => {
    expect(doitBloquer({ ...base, cumul: 90, position: 90, emailDonne: true })).toBe(false);
  });
  it('ne bloque pas une vidéo hors périmètre', () => {
    expect(doitBloquer({ ...base, cumul: 90, position: 90, active: false })).toBe(false);
  });
});

describe('emailValide / normaliserEmail', () => {
  it('accepte une adresse ordinaire', () => {
    expect(emailValide(' nom@exemple.ci ')).toBe(true);
  });
  it.each(['', 'nom', 'nom@', 'nom@exemple', 'n om@exemple.com', 'nom@exemple.c'])('refuse « %s »', (e) => {
    expect(emailValide(e)).toBe(false);
  });
  it('normalise casse et espaces', () => {
    expect(normaliserEmail('  Nom@Exemple.CI ')).toBe('nom@exemple.ci');
  });
});

describe('lienRetour', () => {
  it('passe par le retour d’authentification avec la leçon en destination', () => {
    expect(lienRetour('https://www.westbourse.com', '/formations/academy/lecon-0')).toBe(
      'https://www.westbourse.com/auth/callback?next=%2Fformations%2Facademy%2Flecon-0',
    );
  });
  it('conserve la requête de la leçon', () => {
    expect(lienRetour('http://localhost:3000', '/formations/academy/x?lecon=1')).toBe(
      'http://localhost:3000/auth/callback?next=%2Fformations%2Facademy%2Fx%3Flecon%3D1',
    );
  });
  it('refuse une destination externe', () => {
    expect(lienRetour('https://www.westbourse.com', '//evil.com')).toBe(
      'https://www.westbourse.com/auth/callback?next=%2Fformations',
    );
  });
});

describe('messageErreurEnvoi', () => {
  it('traduit la limite de débit', () => {
    expect(messageErreurEnvoi({ status: 429, message: 'email rate limit exceeded' })).toMatch(/Trop de demandes/);
    expect(
      messageErreurEnvoi({ message: 'For security purposes, you can only request this after 42 seconds.' }),
    ).toMatch(/Trop de demandes/);
  });
  it('traduit une adresse refusée', () => {
    expect(messageErreurEnvoi({ code: 'email_address_invalid', message: 'Email address is invalid' })).toMatch(
      /pas valide/,
    );
  });
  it('traduit un échec du captcha', () => {
    expect(messageErreurEnvoi({ message: 'captcha protection: request disallowed' })).toMatch(/anti-robot/);
  });
  it('rend une erreur inconnue telle quelle, jamais avalée', () => {
    expect(messageErreurEnvoi({ message: 'Database error saving new user' })).toBe(
      'L’envoi a échoué : Database error saving new user',
    );
  });
});
