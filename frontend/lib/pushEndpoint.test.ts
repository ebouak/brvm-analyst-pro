import { describe, it, expect } from 'vitest';
import { endpointPushValide, clePushValide } from './pushEndpoint';

describe('endpointPushValide', () => {
  it('accepte les services de push des navigateurs', () => {
    expect(endpointPushValide('https://fcm.googleapis.com/fcm/send/abc:def')).toBe(true);
    expect(endpointPushValide('https://updates.push.services.mozilla.com/wpush/v2/xyz')).toBe(true);
    expect(endpointPushValide('https://wns2-par02p.notify.windows.com/w/?token=abc')).toBe(true);
    expect(endpointPushValide('https://web.push.apple.com/QGz1')).toBe(true);
  });

  it('refuse un hôte quelconque, http, un port ou des identifiants', () => {
    expect(endpointPushValide('https://evil.example.com/x')).toBe(false);
    expect(endpointPushValide('http://fcm.googleapis.com/fcm/send/a')).toBe(false);
    expect(endpointPushValide('https://fcm.googleapis.com:8443/a')).toBe(false);
    expect(endpointPushValide('https://u:p@fcm.googleapis.com/a')).toBe(false);
    expect(endpointPushValide('https://169.254.169.254/latest')).toBe(false);
  });

  it('refuse un suffixe usurpé ou un domaine nu', () => {
    expect(endpointPushValide('https://notify.windows.com.evil.com/a')).toBe(false);
    expect(endpointPushValide('https://evilnotify.windows.com/a')).toBe(false);
  });

  it("refuse ce qui n'est pas une URL bornée", () => {
    expect(endpointPushValide(undefined)).toBe(false);
    expect(endpointPushValide('pas une url')).toBe(false);
    expect(endpointPushValide('https://fcm.googleapis.com/' + 'a'.repeat(2000))).toBe(false);
  });
});

describe('clePushValide', () => {
  it('accepte du base64url et refuse le reste', () => {
    expect(clePushValide('BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM')).toBe(true);
    expect(clePushValide('tBHItJI5svbpez7KI4CCXg')).toBe(true);
    expect(clePushValide('court')).toBe(false);
    expect(clePushValide('<script>')).toBe(false);
    expect(clePushValide(42)).toBe(false);
  });
});
