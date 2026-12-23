'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const nombre = (n: number, dec = 0) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: dec }).format(n);
const fcfa = (n: number) => `${nombre(Math.round(n))} FCFA`;
const COULEUR = { a: '#0b7d93', b: '#8a96a6', axe: '#5d6b7d', trame: '#e6dfd3' };

export default function CourbeAnnees({ donnees, a, b, resume }: {
  donnees: { annee: string; a: number; b: number }[]; a: string; b: string; resume: string;
}) {
  return (
    <>
      <div className="lp-legende" aria-hidden="true">
        <span><i style={{ background: COULEUR.a }} />{a}</span>
        <span><i style={{ background: COULEUR.b }} />{b}</span>
      </div>
      <div className="lp-graphe" role="img" aria-label={resume}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={donnees} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
            <CartesianGrid stroke={COULEUR.trame} vertical={false} />
            <XAxis dataKey="annee" tick={{ fill: COULEUR.axe, fontSize: 12 }} axisLine={{ stroke: COULEUR.trame }} tickLine={false} />
            <YAxis tick={{ fill: COULEUR.axe, fontSize: 12 }} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => `${nombre(Math.round(v / 1000))} k`} />
            <Tooltip formatter={(v: number, n: string) => [fcfa(v), n === 'a' ? a : b]} contentStyle={{ background: '#fff', border: `1px solid ${COULEUR.trame}`, borderRadius: 8, fontSize: 12 }} labelStyle={{ color: '#0f1f33' }} />
            <Line type="monotone" dataKey="b" stroke={COULEUR.b} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="a" stroke={COULEUR.a} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="lp-note">Axe vertical : milliers de FCFA.</p>
    </>
  );
}
