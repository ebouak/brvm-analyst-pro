import { afterEach, describe, expect, it, vi } from 'vitest';
import { ipVisiteur, paysVisiteur, versionEnLigne } from './hebergeur';

const h = (o: Record<string, string>) => new Headers(o);
afterEach(() => vi.unstubAllEnvs());

describe('chez Cloudflare', () => {
  const ici = () => { vi.stubEnv('VERCEL', ''); vi.stubEnv('HEBERGEUR', 'cloudflare'); };

  it("lit cf-connecting-ip et ignore un x-forwarded-for forgé par le visiteur", () => {
    ici();
    expect(ipVisiteur(h({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9', 'cf-connecting-ip': '203.0.113.9' }))).toBe('203.0.113.9');
  });
  it("n'utilise jamais x-forwarded-for en repli : il serait falsifiable", () => {
    ici();
    expect(ipVisiteur(h({ 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '1.2.3.4' }))).toBeNull();
  });
  it('lit cf-ipcountry et écarte inconnu (XX), Tor (T1) et un en-tête Vercel forgé', () => {
    ici();
    expect(paysVisiteur(h({ 'cf-ipcountry': 'CI' }))).toBe('CI');
    expect(paysVisiteur(h({ 'cf-ipcountry': 'XX' }))).toBeNull();
    expect(paysVisiteur(h({ 'cf-ipcountry': 'T1' }))).toBeNull();
    expect(paysVisiteur(h({ 'x-vercel-ip-country': 'SN' }))).toBeNull();
  });
});

describe('chez Vercel : comportement inchangé', () => {
  it('premier x-forwarded-for, et un cf-connecting-ip forgé est ignoré', () => {
    vi.stubEnv('VERCEL', '1'); vi.stubEnv('HEBERGEUR', '');
    expect(ipVisiteur(h({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1', 'cf-connecting-ip': '6.6.6.6' }))).toBe('198.51.100.7');
    expect(paysVisiteur(h({ 'x-vercel-ip-country': 'SN', 'cf-ipcountry': 'FR' }))).toBe('SN');
  });
});

describe('ailleurs (poste de développement)', () => {
  it("garde l'adresse pour les limites locales, mais aucun pays", () => {
    vi.stubEnv('VERCEL', ''); vi.stubEnv('HEBERGEUR', '');
    expect(ipVisiteur(h({ 'x-forwarded-for': '127.0.0.1' }))).toBe('127.0.0.1');
    expect(ipVisiteur(h({ 'x-real-ip': '127.0.0.2' }))).toBe('127.0.0.2');
    expect(ipVisiteur(h({}))).toBeNull();
    expect(paysVisiteur(h({ 'x-vercel-ip-country': 'SN', 'cf-ipcountry': 'SN' }))).toBeNull();
  });
});

describe('versionEnLigne', () => {
  it('prend le commit de Vercel, sinon celui gravé au build Cloudflare', () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'aaa'); vi.stubEnv('COMMIT_CLOUDFLARE', 'bbb');
    expect(versionEnLigne()).toBe('aaa');
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', '');
    expect(versionEnLigne()).toBe('bbb');
    vi.stubEnv('COMMIT_CLOUDFLARE', '');
    expect(versionEnLigne()).toBeUndefined();
  });
});
