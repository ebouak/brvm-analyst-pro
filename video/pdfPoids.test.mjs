import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyserPdf, resumerPoids } from './pdfPoids.mjs';

// PDF minimal façon Skia : une image JPEG recopiée, une image réécrite en Flate.
const flux = (dict, n) => `${dict}\nstream\n${'x'.repeat(n)}\nendstream\nendobj\n`;
const pdf = Buffer.from(
  '%PDF-1.4\n' +
    '1 0 obj\n' + flux('<</Type /XObject\n/Subtype /Image\n/Width 1000\n/Height 1331\n/ColorSpace /DeviceRGB\n/BitsPerComponent 8\n/Filter /DCTDecode\n/Length 120>>', 120) +
    '2 0 obj\n' + flux('<</Type /XObject /Subtype /Image /Width 850 /Height 1511 /Filter /FlateDecode /Length 9 0 R>>', 4000) +
    '3 0 obj\n' + flux('<</Length 50>>', 50) +
    '%%EOF\n',
  'latin1',
);

test('chaque image : filtre, dimensions, poids du flux', () => {
  const a = analyserPdf(pdf);
  assert.equal(a.total, pdf.length);
  assert.deepEqual(a.images, [
    { filtre: 'DCTDecode', largeur: 1000, hauteur: 1331, octets: 120 },
    { filtre: 'FlateDecode', largeur: 850, hauteur: 1511, octets: 4000 },
  ]);
  assert.equal(a.octetsImages, 4120);
});

test('un flux qui n’est pas une image est ignoré', () => {
  const a = analyserPdf(Buffer.from('%PDF-1.4\n1 0 obj\n<</Length 5>>\nstream\nxxxxx\nendstream\n', 'latin1'));
  assert.deepEqual(a.images, []);
  assert.equal(a.octetsImages, 0);
});

test('le résumé nomme les images réécrites hors JPEG, la plus lourde d’abord', () => {
  const r = resumerPoids(analyserPdf(pdf));
  assert.match(r, /2 image\(s\)/);
  assert.match(r, /dont 1 réécrite\(s\) hors JPEG/);
  assert.ok(r.indexOf('FlateDecode 850×1511') < r.indexOf('DCTDecode 1000×1331'));
});
