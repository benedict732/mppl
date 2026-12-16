import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Contrast,
  Eye,
  Footprints,
  Link2,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';

interface A11yState {
  position: 'left' | 'right';
  motorik: boolean;
  dyslexia: boolean;
  largeText: boolean;
  highContrast: boolean;
  colorBlind: boolean;
  highlightLinks: boolean;
  readingGuide: boolean;
  soundMode: boolean;
}

const DEFAULT_STATE: A11yState = {
  position: 'left',
  motorik: false,
  dyslexia: false,
  largeText: false,
  highContrast: false,
  colorBlind: false,
  highlightLinks: false,
  readingGuide: false,
  soundMode: false,
};

const STORAGE_KEY = 'sibeo_visitor_a11y_v1';

/* Ikon Kustom sesuai Referensi SSCASN */
const IkonAksesibilitasOrang: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="12" cy="4.5" r="2" />
    <path d="M5 8.5h14v2h-5v9.5h-2v-5h-2v5H8v-9.5H5v-2z" />
  </svg>
);

const IkonDysleksia: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 16l4-10 4 10" />
    <path d="M9.5 13h5" />
    <path d="M6 19.5h12" />
  </svg>
);

const IkonTeksBesar: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 6h10" />
    <path d="M9 6v12" />
    <path d="M14 11h6" />
    <path d="M17 11v7" />
  </svg>
);

export const AccessibilityWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [guideY, setGuideY] = useState(240);
  const [state, setState] = useState<A11yState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_STATE, ...JSON.parse(saved) } : DEFAULT_STATE;
    } catch {
      return DEFAULT_STATE;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-a11y-motorik', String(state.motorik));
    root.setAttribute('data-a11y-dyslexia', String(state.dyslexia));
    root.setAttribute('data-a11y-large-text', String(state.largeText));
    root.setAttribute('data-a11y-high-contrast', String(state.highContrast));
    root.setAttribute('data-a11y-color-blind', String(state.colorBlind));
    root.setAttribute('data-a11y-highlight-links', String(state.highlightLinks));

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan jika storage penuh
    }
  }, [state]);

  useEffect(() => {
    return () => {
      const root = document.documentElement;
      [
        'data-a11y-motorik',
        'data-a11y-dyslexia',
        'data-a11y-large-text',
        'data-a11y-high-contrast',
        'data-a11y-color-blind',
        'data-a11y-highlight-links',
      ].forEach((attr) => root.removeAttribute(attr));

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!state.readingGuide) return;
    const handleMouseMove = (e: MouseEvent) => setGuideY(e.clientY);
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [state.readingGuide]);

  useEffect(() => {
    if (!state.soundMode) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      return;
    }

    const speakText = (text: string) => {
      const clean = text.trim();
      if (!clean || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean.slice(0, 350));
      utterance.lang = 'id-ID';
      utterance.rate = 1;
      window.speechSynthesis.speak(utterance);
    };

    const handleSelection = () => {
      const selected = window.getSelection()?.toString() || '';
      if (selected.trim().length > 2) speakText(selected);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-a11y-widget="true"]')) return;
      const readable = target.closest('h1, h2, h3, h4, p, a, button, li, span');
      if (readable?.textContent) speakText(readable.textContent);
    };

    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('click', handleClick);
    return () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('click', handleClick);
    };
  }, [state.soundMode]);

  const toggleFeature = (key: keyof Omit<A11yState, 'position'>) => {
    setState((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetAll = () => {
    setState((prev) => ({ ...DEFAULT_STATE, position: prev.position }));
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const activeCount = [
    state.motorik,
    state.dyslexia,
    state.largeText,
    state.highContrast,
    state.colorBlind,
    state.highlightLinks,
    state.readingGuide,
    state.soundMode,
  ].filter(Boolean).length;

  const features: {
    key: keyof Omit<A11yState, 'position'>;
    label: string;
    icon: React.ElementType;
  }[] = [
    { key: 'motorik', label: 'Gangguan Motorik', icon: Footprints },
    { key: 'dyslexia', label: 'Dysleksia', icon: IkonDysleksia },
    { key: 'largeText', label: 'Teks Besar', icon: IkonTeksBesar },
    { key: 'highContrast', label: 'Kontras Tinggi', icon: Contrast },
    { key: 'colorBlind', label: 'Buta Warna', icon: Contrast },
    { key: 'highlightLinks', label: 'Highlight Tautan', icon: Link2 },
    { key: 'readingGuide', label: 'Panduan Baca', icon: Eye },
    { key: 'soundMode', label: 'Mode Suara', icon: Volume2 },
  ];

  const isLeft = state.position === 'left';
  const posClass = isLeft ? 'left-4 sm:left-5 items-start' : 'right-4 sm:right-5 items-end';

  // Filter diterapkan ke elemen anak di dalam widget agar tidak merusak position: fixed
  const widgetFilterClass = state.colorBlind
    ? 'grayscale contrast-115'
    : state.highContrast
    ? 'contrast-125'
    : '';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Garis Panduan Baca Mengikuti Kursor */}
      {state.readingGuide && (
        <div
          aria-hidden="true"
          style={{ top: `${Math.max(0, guideY - 18)}px` }}
          className="pointer-events-none fixed inset-x-0 z-[9998] h-9 border-y-2 border-amber-400 bg-amber-300/15 shadow-sm transition-[top] duration-75"
        />
      )}

      {/* Kontainer Floating Widget + Tombol Pil "Aksesibilitas" */}
      <div
        data-a11y-widget="true"
        className={`fixed bottom-4 sm:bottom-5 ${posClass} z-[9999] flex flex-col gap-3 font-sans`}
      >
        {/* Panel Menu Aksesibilitas */}
        {open && (
          <div
            className={`w-[295px] sm:w-[315px] overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-[0_20px_50px_rgba(11,30,54,0.28)] transition-[filter] duration-200 ${widgetFilterClass}`}
          >
            {/* Header Panel */}
            <div className="flex items-center justify-between bg-[#1D9BF0] px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <IkonAksesibilitasOrang className="w-5 h-5 shrink-0" />
                <span className="text-sm font-extrabold tracking-tight">Aksesibilitas</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup panel aksesibilitas"
                className="w-7 h-7 rounded-full border border-white/45 bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Isi Panel */}
            <div className="p-3.5 space-y-3 max-h-[72vh] overflow-y-auto">
              {/* Posisi Widget */}
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  POSISI WIDGET
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, position: 'left' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                      state.position === 'left'
                        ? 'bg-[#1D9BF0] border-[#1D9BF0] text-white shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Kiri Bawah
                  </button>
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, position: 'right' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                      state.position === 'right'
                        ? 'bg-[#1D9BF0] border-[#1D9BF0] text-white shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Kanan Bawah
                  </button>
                </div>
              </div>

              {/* Grid 8 Fitur */}
              <div className="grid grid-cols-2 gap-2">
                {features.map((item) => {
                  const Icon = item.icon;
                  const active = state[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleFeature(item.key)}
                      aria-pressed={active}
                      className={`flex flex-col items-center justify-center text-center gap-1.5 py-3 px-2 rounded-xl border transition-all ${
                        active
                          ? 'bg-sky-50 border-[#1D9BF0] text-[#0B1E36] ring-1 ring-[#1D9BF0]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          active ? 'text-[#1D9BF0]' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-[11px] font-bold leading-tight">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Tombol Reset Semua */}
              <button
                type="button"
                onClick={resetAll}
                className="w-full py-2.5 px-4 rounded-xl bg-[#E53935] hover:bg-[#D32F2F] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Semua</span>
              </button>
            </div>
          </div>
        )}

        {/* Tombol Pil "Aksesibilitas" Selalu Terlihat di Pojok Bawah */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Menu Aksesibilitas"
          className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1D9BF0] hover:bg-[#0C85D0] text-white shadow-[0_8px_24px_rgba(29,155,240,0.42)] transition-all duration-200 hover:scale-[1.03] ${widgetFilterClass}`}
        >
          <IkonAksesibilitasOrang className="w-4 h-4 shrink-0" />
          <span className="text-xs font-extrabold tracking-wide">Aksesibilitas</span>
          {activeCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0B1E36] text-[10px] font-black leading-none">
              {activeCount}
            </span>
          )}
        </button>
      </div>
    </>,
    document.body
  );
};

export default AccessibilityWidget;