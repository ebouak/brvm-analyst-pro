'use client';

import { Calculator, CornerDownLeft, Loader2, MessageSquareText } from 'lucide-react';
import { X as IconeFermer } from 'lucide-react';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { type SearchItem, fuzzyFilter } from '@/lib/search-index';

export interface QuoteCalc {
  cours: number;
  dividende?: number;
}

interface Props {
  items: SearchItem[];
  quotesByCode?: Record<string, QuoteCalc>;
}

const FRAIS_SGI_ESTIMES = 0.011; // ~1,1 % (courtage + BRVM + DC/BR)

function parseMontantToken(tok: string): number | null {
  const s = tok.replace(/\s+/g, '').replace(',', '.').toLowerCase();
  const m = /^(\d+(?:\.\d+)?)([km])?$/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const mult = m[2] === 'm' ? 1_000_000 : m[2] === 'k' ? 1_000 : 1;
  const total = Math.round(n * mult);
  return total >= 500 ? total : null;
}

function parserCalculAchat(
  query: string,
  items: SearchItem[],
  quotesByCode?: Record<string, QuoteCalc>,
) {
  if (!quotesByCode) return null;
  const q = query.trim();
  if (!q || !/\d/.test(q)) return null;
  const compact = q.replace(/(\d)\s+(?=\d{3}\b)/g, '$1');
  const tokens = compact.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;

  let budget: number | null = null;
  const motsCles: string[] = [];
  for (const t of tokens) {
    const val = parseMontantToken(t);
    if (val != null && budget == null) budget = val;
    else motsCles.push(t.toUpperCase());
  }
  if (!budget || motsCles.length === 0) return null;

  const actions = items.filter((i) => i.kind === 'action');
  const terme = motsCles.join(' ');
  const match =
    actions.find((a) => a.label.toUpperCase() === motsCles[0]) ??
    actions.find((a) => a.label.toUpperCase().startsWith(motsCles[0]!)) ??
    actions.find((a) => (a.sublabel ?? '').toUpperCase().includes(terme));
  if (!match) return null;

  const code = match.label.toUpperCase();
  const info = quotesByCode[code];
  if (!info || info.cours <= 0) return null;

  const coutUnitaireAvecFrais = info.cours * (1 + FRAIS_SGI_ESTIMES);
  const qteMax = Math.floor(budget / coutUnitaireAvecFrais);
  const coutActions = qteMax * info.cours;
  const fraisSgi = Math.round(coutActions * FRAIS_SGI_ESTIMES);
  const totalDebourse = coutActions + fraisSgi;
  const reliquat = Math.max(0, budget - totalDebourse);
  const dividendeEstime = info.dividende && qteMax > 0 ? Math.round(qteMax * info.dividende) : null;

  return {
    code,
    nom: match.sublabel ?? code,
    budget,
    cours: info.cours,
    qteMax,
    coutActions,
    fraisSgi,
    totalDebourse,
    reliquat,
    dividendeEstime,
  };
}

/** Événement global pour ouvrir la palette depuis un bouton (bottom nav mobile…). */
export const OPEN_PALETTE_EVENT = 'westbourse:open-palette';

const KIND_LABEL: Record<SearchItem['kind'], string> = {
  action: 'ACTIONS',
  secteur: 'SECTEURS',
  page: 'PAGES',
};

function groupByKind(items: SearchItem[]): Array<[SearchItem['kind'], SearchItem[]]> {
  const map = new Map<SearchItem['kind'], SearchItem[]>();
  for (const item of items) {
    const existing = map.get(item.kind);
    if (existing) {
      existing.push(item);
    } else {
      map.set(item.kind, [item]);
    }
  }
  const order: SearchItem['kind'][] = ['action', 'secteur', 'page'];
  return order.flatMap((k) => {
    const group = map.get(k);
    return group && group.length > 0 ? [[k, group] as [SearchItem['kind'], SearchItem[]]] : [];
  });
}

/** Réponse de /api/copilot (barre de commande serveur outillée). */
interface CopilotResultItem { code: string; nom: string; detail: string; href: string }
type CopilotAnswer =
  | { action: 'navigate'; href: string; label: string }
  | { action: 'resultats'; titre: string; items: CopilotResultItem[] }
  | { action: 'assistant'; href: string };

export default function CommandPalette({ items, quotesByCode }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResults, setCopilotResults] = useState<{ titre: string; items: CopilotResultItem[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const filtered = fuzzyFilter(items, query, 60);
  const groups = groupByKind(filtered);
  const flatFiltered = groups.flatMap(([, groupItems]) => groupItems);
  const calculAchat = useMemo(
    () => parserCalculAchat(query, items, quotesByCode),
    [query, items, quotesByCode],
  );
  // Ligne « Copilote » : requêtes en langage naturel (phrase, filtre, question).
  const showCopilotRow = !copilotResults && !calculAchat && query.trim().length >= 4 && /\s/.test(query.trim());

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery('');
    setSelectedIndex(0);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery('');
    setSelectedIndex(0);
    setCopilotResults(null);
    setCopilotLoading(false);
  }, []);

  const navigate = useCallback(
    (item: SearchItem) => {
      closePalette();
      router.push(item.href);
    },
    [closePalette, router],
  );

  const goTo = useCallback(
    (href: string) => {
      closePalette();
      router.push(href);
    },
    [closePalette, router],
  );

  /** Envoie la requête au copilote serveur (parse déterministe → outils LLM → assistant). */
  const runCopilot = useCallback(async () => {
    const q = query.trim();
    if (!q || copilotLoading) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q }),
      });
      if (!res.ok) {
        goTo(`/assistant?q=${encodeURIComponent(q)}`);
        return;
      }
      const answer = (await res.json()) as CopilotAnswer;
      if (answer.action === 'navigate' || answer.action === 'assistant') {
        goTo(answer.href);
      } else {
        setCopilotResults({ titre: answer.titre, items: answer.items });
        setSelectedIndex(0);
      }
    } catch {
      goTo(`/assistant?q=${encodeURIComponent(q)}`);
    } finally {
      setCopilotLoading(false);
    }
  }, [query, copilotLoading, goTo]);

  // Global keyboard shortcut + ouverture externe (bottom nav mobile).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (open) {
          closePalette();
        } else {
          openPalette();
        }
      }
    };
    const onExternalOpen = () => openPalette();
    window.addEventListener('keydown', handler);
    window.addEventListener(OPEN_PALETTE_EVENT, onExternalOpen);
    return () => {
      window.removeEventListener('keydown', handler);
      window.removeEventListener(OPEN_PALETTE_EVENT, onExternalOpen);
    };
  }, [open, openPalette, closePalette]);

  // Focus input when opening
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>('[data-selected="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  // Keyboard navigation inside palette
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      closePalette();
      return;
    }
    // En mode résultats copilote, la liste navigable = les résultats.
    const total = copilotResults ? copilotResults.items.length : flatFiltered.length + (showCopilotRow ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, Math.max(0, total - 1)));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (copilotResults) {
        const r = copilotResults.items[selectedIndex];
        if (r) goTo(r.href);
        return;
      }
      if (calculAchat && flatFiltered.length === 0) {
        goTo(`/simulateur/${calculAchat.code}`);
        return;
      }
      if (selectedIndex >= flatFiltered.length) {
        void runCopilot();
        return;
      }
      const item = flatFiltered[selectedIndex];
      if (item) navigate(item);
      return;
    }
  };

  // Reset selection on query change
  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setSelectedIndex(0);
    setCopilotResults(null);
  };

  // Fermée : rien à rendre — l'ouverture se fait au clavier (⌘K/Ctrl+K) ou via
  // l'onglet Recherche de la bottom nav mobile (OPEN_PALETTE_EVENT).
  if (!open) return null;

  // Build a flat index offset per group for selected tracking
  let runningIndex = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-20"
      onClick={closePalette}
      role="dialog"
      aria-modal="true"
      aria-label="Palette de commandes"
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#232733] bg-[#161922] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-[#232733] px-4 py-3">
          <span className="text-muted" aria-hidden>›</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            placeholder="Rechercher action, page… ou calculer (ex. 1000000 SGBC)"
            className="w-full bg-transparent text-[#e6e9f0] placeholder-[#8b93a7] focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setSelectedIndex(0); inputRef.current?.focus(); }}
              className="text-[#8b93a7] hover:text-[#e6e9f0] transition-colors"
              aria-label="Effacer la recherche"
            >
              <IconeFermer size={16} strokeWidth={2} aria-hidden />
            </button>
          )}
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-96 overflow-y-auto py-1" role="listbox">
          {calculAchat && (
            <div className="mx-3 my-2 rounded-xl border border-[#d6b25e]/40 bg-[#d6b25e]/10 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#d6b25e]">
                  <Calculator size={14} aria-hidden />
                  Calculatrice d&apos;achat · {calculAchat.code} ({calculAchat.nom})
                </span>
                <span className="tabular text-[#e6e9f0]">
                  Cours : {calculAchat.cours.toLocaleString('fr-FR')} FCFA
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <span className="block text-[10px] text-[#8b93a7]">Actions achetables</span>
                  <span className="tabular text-base font-bold text-[#00c853]">
                    {calculAchat.qteMax.toLocaleString('fr-FR')}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#8b93a7]">Frais SGI (~1,1 %)</span>
                  <span className="tabular font-medium text-[#e6e9f0]">
                    {calculAchat.fraisSgi.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#8b93a7]">Reliquat</span>
                  <span className="tabular font-medium text-[#e6e9f0]">
                    {calculAchat.reliquat.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#8b93a7]">Dividende / an est.</span>
                  <span className="tabular font-semibold text-[#d6b25e]">
                    {calculAchat.dividendeEstime != null
                      ? `${calculAchat.dividendeEstime.toLocaleString('fr-FR')} FCFA`
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goTo(`/simulateur/${calculAchat.code}`)}
                  className="rounded-lg bg-[#d6b25e] px-2.5 py-1 text-[11px] font-semibold text-[#0b0e14] hover:opacity-90"
                >
                  Ouvrir le simulateur →
                </button>
                <button
                  type="button"
                  onClick={() => goTo(`/actions/${calculAchat.code}`)}
                  className="rounded-lg border border-[#232733] px-2.5 py-1 text-[11px] text-[#e6e9f0] hover:border-[#d6b25e]/40"
                >
                  Fiche {calculAchat.code}
                </button>
              </div>
            </div>
          )}
          {copilotResults ? (
            <div>
              <p className="px-4 pb-1 pt-3 text-xs font-semibold tracking-wider text-[#8b93a7]">
                {copilotResults.titre}
              </p>
              {copilotResults.items.length === 0 && (
                <p className="px-4 py-4 text-sm text-[#8b93a7]">Aucune action ne correspond à ce critère.</p>
              )}
              {copilotResults.items.map((r, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={r.href}
                    data-selected={isSelected}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => goTo(r.href)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={[
                      'flex w-full items-center gap-3 px-4 py-2 text-left transition-colors',
                      isSelected ? 'bg-[#00c853]/10 text-[#00c853]' : 'text-[#e6e9f0] hover:bg-[#0f1117]',
                    ].join(' ')}
                  >
                    <CornerDownLeft size={13} strokeWidth={1.75} aria-hidden />
                    <span className="flex-1 truncate">
                      <span className="font-medium">{r.code}</span>
                      <span className={`ml-2 text-sm ${isSelected ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>
                        {r.nom} · {r.detail}
                      </span>
                    </span>
                    <span className={`text-xs ${isSelected ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>↵</span>
                  </button>
                );
              })}
            </div>
          ) : flatFiltered.length === 0 && !showCopilotRow && !calculAchat ? (
            <p className="px-4 py-6 text-center text-sm text-[#8b93a7]">
              Aucun résultat pour «&nbsp;{query}&nbsp;»
            </p>
          ) : (
            <>
            {groups.map(([kind, groupItems]) => {
              const sectionStart = runningIndex;
              runningIndex += groupItems.length;
              return (
                <div key={kind}>
                  <p className="px-4 pb-1 pt-3 text-xs font-semibold tracking-wider text-[#8b93a7]">
                    {KIND_LABEL[kind]}
                  </p>
                  {groupItems.map((item, localIdx) => {
                    const globalIdx = sectionStart + localIdx;
                    const isSelected = globalIdx === selectedIndex;
                    return (
                      <button
                        key={item.href}
                        data-selected={isSelected}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => navigate(item)}
                        onMouseEnter={() => setSelectedIndex(globalIdx)}
                        className={[
                          'flex w-full items-center gap-3 px-4 py-2 text-left transition-colors',
                          isSelected
                            ? 'bg-[#00c853]/10 text-[#00c853]'
                            : 'text-[#e6e9f0] hover:bg-[#0f1117]',
                        ].join(' ')}
                      >
                        <span aria-hidden>{item.emoji}</span>
                        <span className="flex-1 truncate">
                          <span className="font-medium">{item.label}</span>
                          {item.sublabel && (
                            <span className={`ml-2 text-sm ${isSelected ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>
                              {item.sublabel}
                            </span>
                          )}
                        </span>
                        <span className={`text-xs ${isSelected ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>↵</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {showCopilotRow && (
              <div>
                <p className="px-4 pb-1 pt-3 text-xs font-semibold tracking-wider text-[#8b93a7]">COPILOTE</p>
                <button
                  data-selected={selectedIndex === flatFiltered.length}
                  role="option"
                  aria-selected={selectedIndex === flatFiltered.length}
                  onClick={() => void runCopilot()}
                  onMouseEnter={() => setSelectedIndex(flatFiltered.length)}
                  disabled={copilotLoading}
                  className={[
                    'flex w-full items-center gap-3 px-4 py-2 text-left transition-colors',
                    selectedIndex === flatFiltered.length
                      ? 'bg-[#00c853]/10 text-[#00c853]'
                      : 'text-[#e6e9f0] hover:bg-[#0f1117]',
                  ].join(' ')}
                >
                  {copilotLoading ? <Loader2 size={13} strokeWidth={2} className="animate-spin" aria-hidden /> : <MessageSquareText size={13} strokeWidth={1.75} aria-hidden />}
                  <span className="flex-1 truncate">
                    <span className="font-medium">
                      {copilotLoading ? 'Recherche en cours…' : `Demander : « ${query.trim()} »`}
                    </span>
                    <span className={`ml-2 text-sm ${selectedIndex === flatFiltered.length ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>
                      société, filtre PER/rendement, page
                    </span>
                  </span>
                  <span className={`text-xs ${selectedIndex === flatFiltered.length ? 'text-[#00c853]/70' : 'text-[#8b93a7]'}`}>↵</span>
                </button>
              </div>
            )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-4 border-t border-[#232733] px-3 py-2 text-xs text-[#8b93a7]">
          <span>↑↓ naviguer</span>
          <span>↵ ouvrir</span>
          <span>ESC fermer</span>
        </div>
      </div>
    </div>
  );
}
