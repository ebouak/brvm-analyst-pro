'use client';

import { useEffect, useRef } from 'react';
import {
  influence, lireTriplet, melange, positionsGrille, reglages, trajetIntro,
  type ReglagesGrille, type TonGrille, type VarianteGrille,
} from '@/lib/vitrine/grillePoints';

type RGB = [number, number, number];
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const REPLI: Record<TonGrille | 'faint', RGB> = { up: [63, 225, 139], down: [255, 107, 107], accent: [86, 215, 253], faint: [122, 138, 144] };
/** Durée du passage d'introduction (ms). */
const INTRO_MS = 2600;

/**
 * Grille de points qui réagit au curseur, en fond de son parent (qui doit être
 * positionné). Purement décorative : `aria-hidden`, aucun texte, aucun chiffre.
 *
 * Sobriété : la boucle d'animation ne tourne que pendant un mouvement (curseur,
 * passage d'introduction, retour au repos) et seulement quand le bloc est à
 * l'écran ; au repos, rien n'est recalculé. Un canvas n'est jamais candidat au
 * LCP : le titre reste le premier élément peint. « Réduire les animations » :
 * grille fixe, sans réaction ni introduction.
 */
export function GrillePoints({ variante, ton, className }: { variante: VarianteGrille; ton: TonGrille; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const hote = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !hote || !ctx) return;
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let L = 0, H = 0;
    let R: ReglagesGrille = reglages(variante, 0);
    let pos: Float32Array = new Float32Array(0), dep: Float32Array = new Float32Array(0), lum: Float32Array = new Float32Array(0);
    let repos: RGB = REPLI.faint, teinte: RGB = REPLI[ton];
    let curseur: { x: number; y: number } | null = null;
    let lisse: { x: number; y: number } | null = null;
    let intro: number | null = null, introFaite = false;
    let raf = 0, visible = false;

    const lireCouleurs = () => {
      const cs = getComputedStyle(canvas);
      repos = lireTriplet(cs.getPropertyValue('--color-faint'), REPLI.faint);
      teinte = lireTriplet(cs.getPropertyValue(`--color-${ton}`), REPLI[ton]);
    };

    const dessiner = () => {
      ctx.clearRect(0, 0, L, H);
      const n = lum.length;
      ctx.fillStyle = rgba(repos, R.opaciteRepos);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (lum[i]! >= 0.02) continue;
        const x = pos[2 * i]! + dep[2 * i]!, y = pos[2 * i + 1]! + dep[2 * i + 1]!;
        ctx.moveTo(x + R.rayon, y);
        ctx.arc(x, y, R.rayon, 0, Math.PI * 2);
      }
      ctx.fill();
      for (let i = 0; i < n; i++) {
        const g = lum[i]!;
        if (g < 0.02) continue;
        const x = pos[2 * i]! + dep[2 * i]!, y = pos[2 * i + 1]! + dep[2 * i + 1]!;
        const r = R.rayon + (R.rayonMax - R.rayon) * g;
        if (variante === 'lueur') {
          ctx.fillStyle = rgba(teinte, 0.14 * g);
          ctx.beginPath(); ctx.arc(x, y, r * 2.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = rgba(melange(repos, teinte, Math.min(1, g * 1.5)), R.opaciteRepos + (1 - R.opaciteRepos) * g);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    };

    const planifier = () => {
      if (!raf && visible && !document.hidden && !calme) raf = requestAnimationFrame(image);
    };

    function image(now: number) {
      raf = 0;
      let source = curseur;
      if (!source && intro != null) {
        const t = (now - intro) / INTRO_MS;
        if (t >= 1) intro = null;
        else source = trajetIntro(t, L, H);
      }
      if (source) {
        if (!lisse) lisse = { ...source };
        else { lisse.x += (source.x - lisse.x) * R.suivi; lisse.y += (source.y - lisse.y) * R.suivi; }
      } else lisse = null;

      let enMouvement = false;
      const n = lum.length;
      for (let i = 0; i < n; i++) {
        let f = 0, ux = 0, uy = 0;
        if (lisse) {
          const dx = pos[2 * i]! - lisse.x, dy = pos[2 * i + 1]! - lisse.y;
          const d = Math.hypot(dx, dy);
          f = influence(d, R.portee);
          if (d > 0.001) { ux = dx / d; uy = dy / d; }
        }
        const g = lum[i]!;
        lum[i] = g + (f - g) * (f > g ? 0.3 : R.extinction);
        const tx = ux * f * R.poussee, ty = uy * f * R.poussee;
        dep[2 * i] = dep[2 * i]! + (tx - dep[2 * i]!) * 0.16;
        dep[2 * i + 1] = dep[2 * i + 1]! + (ty - dep[2 * i + 1]!) * 0.16;
        if (lum[i]! > 0.004 || Math.abs(dep[2 * i]!) > 0.05 || Math.abs(dep[2 * i + 1]!) > 0.05) enMouvement = true;
      }
      dessiner();
      if (source || enMouvement) planifier();
    }

    const dimensionner = () => {
      const r = hote.getBoundingClientRect();
      if (Math.abs(r.width - L) < 0.5 && Math.abs(r.height - H) < 0.5 && pos.length) return;
      L = r.width; H = r.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(L * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = reglages(variante, L);
      pos = positionsGrille(L, H, R.pas);
      dep = new Float32Array(pos.length);
      lum = new Float32Array(pos.length / 2);
      dessiner();
    };

    lireCouleurs();
    dimensionner();
    const ro = new ResizeObserver(dimensionner);
    ro.observe(hote);
    // Thème clair / sombre : les jetons changent sous le même élément.
    const mo = new MutationObserver(() => { lireCouleurs(); dessiner(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    if (calme) return () => { ro.disconnect(); mo.disconnect(); };

    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (!visible) { cancelAnimationFrame(raf); raf = 0; return; }
      if (!introFaite) { introFaite = true; intro = performance.now(); }
      planifier();
    }, { threshold: 0.2 });
    io.observe(hote);

    const bouge = (e: PointerEvent) => {
      const r = hote.getBoundingClientRect();
      curseur = { x: e.clientX - r.left, y: e.clientY - r.top };
      intro = null;
      planifier();
    };
    const sort = () => { curseur = null; planifier(); };
    // Doigt levé : plus de curseur. Souris relâchée : elle survole toujours.
    const leve = (e: PointerEvent) => { if (e.pointerType !== 'mouse') sort(); };
    const surVisibilite = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else planifier(); };
    hote.addEventListener('pointermove', bouge, { passive: true });
    hote.addEventListener('pointerdown', bouge, { passive: true });
    hote.addEventListener('pointerleave', sort);
    hote.addEventListener('pointercancel', sort);
    hote.addEventListener('pointerup', leve);
    document.addEventListener('visibilitychange', surVisibilite);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); mo.disconnect(); io.disconnect();
      hote.removeEventListener('pointermove', bouge);
      hote.removeEventListener('pointerdown', bouge);
      hote.removeEventListener('pointerleave', sort);
      hote.removeEventListener('pointercancel', sort);
      hote.removeEventListener('pointerup', leve);
      document.removeEventListener('visibilitychange', surVisibilite);
    };
  }, [variante, ton]);

  return <canvas ref={ref} aria-hidden className={`v-grille v-grille--${variante}${className ? ` ${className}` : ''}`} />;
}
