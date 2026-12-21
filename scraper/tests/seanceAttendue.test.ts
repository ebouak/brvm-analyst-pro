import { describe, expect, it } from 'vitest';
import { seanceAttendue } from '../src/monitoring/seanceAttendue.js';

const at = (iso: string, feries: string[] = []) => seanceAttendue(new Date(iso), new Set(feries));

describe('seanceAttendue', () => {
  it('cron retardé après minuit : la séance de la veille (incident du 11/12/2026)', () => {
    expect(at('2026-12-11T02:32:00Z')).toBe('2026-12-10');
  });
  it("passage de 09:00, avant les premiers cours : la veille", () => {
    expect(at('2026-12-10T09:01:00Z')).toBe('2026-12-09');
  });
  it('en séance et après la clôture : la séance du jour', () => {
    expect(at('2026-12-10T09:10:00Z')).toBe('2026-12-10');
    expect(at('2026-12-10T23:56:00Z')).toBe('2026-12-10');
  });
  it('lundi avant ouverture et week-end : vendredi', () => {
    expect(at('2026-12-14T02:00:00Z')).toBe('2026-12-11');
    expect(at('2026-12-13T12:00:00Z')).toBe('2026-12-11');
  });
  it('jour férié : la séance précédente', () => {
    expect(at('2026-12-25T12:00:00Z', ['2026-12-25'])).toBe('2026-12-24');
  });
});
