import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Languages, Search } from 'lucide-react';

export interface LanguageOption {
  code: string;
  label: string;
}

const DEFAULT_LANG = 'bn';
const STORAGE_KEY = 'gmn_translate_lang';

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'bn', label: 'বাংলা (Bengali) — Default' },
  { code: 'en', label: 'English (Original)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ur', label: 'اردو (Urdu)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'de', label: 'Deutsch (German)' },
  { code: 'pt', label: 'Português (Portuguese)' },
  { code: 'tr', label: 'Türkçe (Turkish)' },
  { code: 'ru', label: 'Русский (Russian)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'zh-CN', label: '中文 (Chinese Simplified)' },
  { code: 'vi', label: 'Tiếng Việt (Vietnamese)' },
  { code: 'th', label: 'ไทย (Thai)' },
  { code: 'tl', label: 'Filipino (Tagalog)' },
  { code: 'ne', label: 'नेपाली (Nepali)' },
];

const SHORT_LABELS: Record<string, string> = {
  bn: 'বাংলা',
  en: 'EN',
  hi: 'हिन्दी',
  ur: 'اردو',
  ar: 'AR',
  id: 'ID',
  ms: 'MS',
  es: 'ES',
  fr: 'FR',
  de: 'DE',
  pt: 'PT',
  tr: 'TR',
  ru: 'RU',
  ja: '日本語',
  ko: '한국어',
  'zh-CN': '中文',
};

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (
          options: {
            pageLanguage: string;
            autoDisplay?: boolean;
            layout?: unknown;
          },
          elementId: string
        ) => unknown;
      };
    };
    googleTranslateElementInit?: () => void;
    __gmnTranslateListeners?: Set<(lang: string, options: LanguageOption[]) => void>;
    __gmnCurrentLang?: string;
    __gmnLangOptions?: LanguageOption[];
  }
}

function readGoogTransCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return null;
  const decoded = decodeURIComponent(match[1]);
  const parts = decoded.split('/').filter(Boolean);
  return parts.length >= 2 ? parts[1] : null;
}

export function setGoogTransCookie(langCode: string) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  const expires = 'expires=Fri, 31 Dec 2038 23:59:59 GMT';

  if (!langCode || langCode === 'en') {
    document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    document.cookie = `googtrans=/en/en; path=/; ${expires}`;
    if (host.includes('.')) {
      document.cookie = `googtrans=; path=/; domain=.${host}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      document.cookie = `googtrans=/en/en; path=/; domain=${host}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }
    return;
  }

  const val = `/en/${langCode}`;
  document.cookie = `googtrans=${val}; path=/; ${expires}`;
  if (host.includes('.')) {
    document.cookie = `googtrans=${val}; path=/; domain=.${host}; ${expires}`;
  }
}

export function getInitialLanguage(): string {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // ignore storage access issues
  }
  const cookieLang = readGoogTransCookie();
  if (cookieLang) return cookieLang;
  return DEFAULT_LANG;
}

function notifyTranslateListeners() {
  const listeners = window.__gmnTranslateListeners;
  if (!listeners) return;
  const lang = window.__gmnCurrentLang || DEFAULT_LANG;
  const opts = window.__gmnLangOptions || FALLBACK_LANGUAGES;
  listeners.forEach((cb) => cb(lang, opts));
}

function readComboOptions(): LanguageOption[] {
  const combo = document.querySelector<HTMLSelectElement>('#google_translate_element select.goog-te-combo');
  if (!combo || combo.options.length <= 1) {
    return FALLBACK_LANGUAGES;
  }

  const seen = new Set<string>();
  const collected: LanguageOption[] = [
    { code: 'bn', label: 'বাংলা (Bengali) — Default' },
    { code: 'en', label: 'English (Original)' },
  ];
  seen.add('bn');
  seen.add('en');

  Array.from(combo.options).forEach((opt) => {
    const code = opt.value?.trim();
    const label = opt.textContent?.trim();
    if (!code || !label || seen.has(code)) return;
    seen.add(code);
    collected.push({ code, label });
  });

  return collected;
}

export function switchWebsiteLanguage(langCode: string) {
  const target = langCode || DEFAULT_LANG;
  try {
    window.localStorage.setItem(STORAGE_KEY, target);
  } catch {
    // ignore storage errors
  }

  setGoogTransCookie(target);
  window.__gmnCurrentLang = target;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = target === 'en' ? 'en' : target;
  }
  notifyTranslateListeners();

  const combo = document.querySelector<HTMLSelectElement>(
    '#google_translate_element select.goog-te-combo'
  );

  if (combo) {
    if (target === 'en') {
      // Restore original English DOM cleanly via Google Translate's restore frame or reload
      const bannerFrame = document.querySelector<HTMLIFrameElement>(
        'iframe.goog-te-banner-frame, iframe.VIpgJd-ZVi9od-ORHb-OEVmcd'
      );
      const restoreBtn = bannerFrame?.contentDocument?.querySelector<HTMLElement>(
        'button[id=":1.restore"], button[id=":2.restore"]'
      );
      if (restoreBtn) {
        restoreBtn.click();
        return;
      }
      combo.value = 'en';
      combo.dispatchEvent(new Event('change', { bubbles: true }));
      window.setTimeout(() => {
        if (document.documentElement.classList.contains('translated-ltr') ||
            document.documentElement.classList.contains('translated-rtl')) {
          window.location.reload();
        }
      }, 250);
      return;
    }

    combo.value = target;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (target !== DEFAULT_LANG) {
    window.location.reload();
  }
}

/**
 * Mount once at the root of App so Google Translate stays alive across route/view switches
 * and defaults to Bangla (bn) for first-time visitors while keeping all languages available.
 */
export const GoogleTranslateMount: React.FC = () => {
  useEffect(() => {
    const initialLang = getInitialLanguage();
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        window.localStorage.setItem(STORAGE_KEY, initialLang);
      }
    } catch {
      // ignore storage errors
    }

    setGoogTransCookie(initialLang);
    window.__gmnCurrentLang = initialLang;
    window.__gmnLangOptions = FALLBACK_LANGUAGES;
    document.documentElement.lang = initialLang;

    const applyComboSelection = () => {
      const combo = document.querySelector<HTMLSelectElement>(
        '#google_translate_element select.goog-te-combo'
      );
      if (!combo) return false;

      const options = readComboOptions();
      window.__gmnLangOptions = options;
      notifyTranslateListeners();

      const desired = window.__gmnCurrentLang || DEFAULT_LANG;
      if (desired !== 'en' && combo.value !== desired) {
        combo.value = desired;
        combo.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return options.length > 2;
    };

    window.googleTranslateElementInit = () => {
      const TranslateElementCtor = window.google?.translate?.TranslateElement;
      if (!TranslateElementCtor) return;
      const hostEl = document.getElementById('google_translate_element');
      if (!hostEl) return;
      hostEl.innerHTML = '';
      new TranslateElementCtor(
        {
          pageLanguage: 'en',
          autoDisplay: false,
        },
        'google_translate_element'
      );

      // Google populates .goog-te-combo asynchronously after TranslateElement instantiates
      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        const ready = applyComboSelection();
        if (ready || attempts >= 25) {
          window.clearInterval(timer);
        }
      }, 250);
    };

    if (window.google?.translate?.TranslateElement) {
      window.googleTranslateElementInit();
      return;
    }

    const existingScript = document.getElementById('gmn-google-translate-script');
    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'gmn-google-translate-script';
      script.src =
        'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <div
      id="google_translate_element"
      aria-hidden="true"
      className="notranslate"
      style={{
        position: 'fixed',
        left: '-9999px',
        top: 0,
        width: '1px',
        height: '1px',
        overflow: 'hidden',
      }}
    />
  );
};

interface LanguageSwitcherProps {
  variant?: 'header' | 'drawer' | 'card';
  align?: 'left' | 'right';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'header',
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [currentLang, setCurrentLang] = useState<string>(() => getInitialLanguage());
  const [options, setOptions] = useState<LanguageOption[]>(
    () => (typeof window !== 'undefined' && window.__gmnLangOptions) || FALLBACK_LANGUAGES
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.__gmnTranslateListeners) {
      window.__gmnTranslateListeners = new Set();
    }
    const listener = (lang: string, opts: LanguageOption[]) => {
      setCurrentLang(lang);
      setOptions(opts);
    };
    window.__gmnTranslateListeners.add(listener);
    if (window.__gmnCurrentLang) setCurrentLang(window.__gmnCurrentLang);
    if (window.__gmnLangOptions) setOptions(window.__gmnLangOptions);

    return () => {
      window.__gmnTranslateListeners?.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.code.toLowerCase().includes(q)
    );
  }, [options, search]);

  const activeOption = useMemo(
    () => options.find((opt) => opt.code === currentLang) || FALLBACK_LANGUAGES[0],
    [options, currentLang]
  );

  const badgeText = SHORT_LABELS[currentLang] || currentLang.toUpperCase();

  const buttonClasses =
    variant === 'drawer'
      ? 'w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-sky-300/50 bg-sky-900/45 hover:bg-sky-900/70 text-white text-xs font-bold flex items-center justify-between gap-2 transition-colors'
      : variant === 'card'
        ? 'px-3 py-1.5 min-h-[38px] rounded-xl border border-white/80 bg-white/90 hover:bg-white text-sky-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap'
        : 'min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-sky-200/60 bg-sky-950/35 hover:bg-sky-950/55 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0';

  return (
    <div ref={containerRef} translate="no" className="relative notranslate">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Select website language"
        className={buttonClasses}
      >
        <span className="inline-flex items-center gap-1.5">
          <Languages
            className={`w-4 h-4 shrink-0 ${
              variant === 'card' ? 'text-sky-700' : 'text-amber-300'
            }`}
            strokeWidth={2.5}
          />
          <span>{variant === 'drawer' ? `Language: ${activeOption.label}` : badgeText}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-85" strokeWidth={2.5} />
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-2 w-64 max-w-[85vw] rounded-2xl overflow-hidden bg-gradient-to-b from-sky-700 via-cyan-700 to-teal-700 text-white border-2 border-sky-300/80 shadow-2xl z-50`}
        >
          <div className="p-2.5 border-b border-sky-300/40 bg-sky-900/35 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200 px-1">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" strokeWidth={2.5} />
                <span>Translate Site</span>
              </span>
              <span className="text-emerald-200">Default: বাংলা</span>
            </div>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-sky-200 absolute left-2.5 top-1/2 -translate-y-1/2"
                strokeWidth={2.5}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search language..."
                aria-label="Search language"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-sky-950/55 border border-sky-300/40 text-xs text-white placeholder:text-sky-200/70 focus:outline-none focus:ring-2 focus:ring-amber-300/60"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {filteredOptions.map((opt) => {
              const selected = opt.code === currentLang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    switchWebsiteLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-gradient-to-r from-amber-300 to-yellow-300 text-slate-950 shadow-xs'
                      : 'text-white hover:bg-sky-900/50'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.8} />}
                </button>
              );
            })}
            {filteredOptions.length === 0 && (
              <p className="px-3 py-3 text-center text-xs text-sky-100/80">
                No matching language found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
