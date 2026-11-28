import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  CreditCard,
  Database,
  DollarSign,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  Home,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  PenTool,
  Search,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { apiRequest, formatCents, isSafeHttpUrl } from '../lib/api';
import type { BootstrapPayload } from '../types';
import { LanguageSwitcher } from './GoogleTranslator';

export type PublicPage =
  | 'home'
  | 'jobs'
  | 'how-it-works'
  | 'faq'
  | 'contact'
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'working-policy';

interface PublicLandingViewProps {
  bootstrap: BootstrapPayload | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const WORKER_STEPS = [
  {
    step: '01',
    title: 'Create Free Account',
    description:
      'Sign up in under a minute, verify your profile details, and unlock live micro-tasks immediately.',
    icon: UserCheck,
  },
  {
    step: '02',
    title: 'Book an Active Task',
    description:
      'Filter jobs by category, payout rate, and completion timer, then reserve a slot before starting.',
    icon: Briefcase,
  },
  {
    step: '03',
    title: 'Submit Task Proof',
    description:
      'Follow the employer instructions and submit your verification link or proof summary inside the timer.',
    icon: CheckCircle2,
  },
  {
    step: '04',
    title: 'Withdraw Your Earnings',
    description:
      'Approved rewards credit directly to your withdrawal balance for fast payout through supported gateways.',
    icon: Wallet,
  },
];

const EMPLOYER_STEPS = [
  {
    step: '01',
    title: 'Fund Escrow Wallet',
    description:
      'Add campaign funds using manual or instant deposit methods with transparent ledger tracking.',
    icon: CreditCard,
  },
  {
    step: '02',
    title: 'Launch Micro-Campaign',
    description:
      'Pick a job category, set worker reward, quantity of slots, timer duration, and clear proof instructions.',
    icon: Layers,
  },
  {
    step: '03',
    title: 'Automated or Manual Review',
    description:
      'Approve valid submissions individually or enable instant auto-approval on trusted campaigns.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Pay Only for Verified Work',
    description:
      'Escrow protects your budget—unused slots or rejected invalid proofs never drain your funds.',
    icon: Award,
  },
];

const CATEGORY_THEMES = [
  {
    card: 'bg-gradient-to-br from-sky-100 via-cyan-100/90 to-blue-100 border-sky-300/90 hover:border-sky-500',
    iconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white',
    rateText: 'text-sky-900',
  },
  {
    card: 'bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100 border-emerald-300/90 hover:border-emerald-500',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white',
    rateText: 'text-emerald-900',
  },
  {
    card: 'bg-gradient-to-br from-cyan-100 via-sky-100 to-teal-100 border-cyan-300/90 hover:border-cyan-500',
    iconBg: 'bg-gradient-to-br from-cyan-500 to-sky-600 text-white',
    rateText: 'text-cyan-950',
  },
  {
    card: 'bg-gradient-to-br from-amber-100 via-yellow-50 to-sky-100 border-amber-300/90 hover:border-amber-500',
    iconBg: 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950',
    rateText: 'text-amber-950',
  },
  {
    card: 'bg-gradient-to-br from-teal-100 via-emerald-50 to-sky-100 border-teal-300/90 hover:border-teal-500',
    iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
    rateText: 'text-teal-950',
  },
  {
    card: 'bg-gradient-to-br from-blue-100 via-sky-100 to-cyan-100 border-blue-300/90 hover:border-blue-500',
    iconBg: 'bg-gradient-to-br from-blue-500 to-sky-600 text-white',
    rateText: 'text-blue-950',
  },
];

function getCategoryVisual(categoryName: string, index: number) {
  const lower = categoryName.toLowerCase();
  const theme = CATEGORY_THEMES[index % CATEGORY_THEMES.length];
  if (lower.includes('test') || lower.includes('qa') || lower.includes('security')) {
    return { icon: ShieldCheck, ...theme };
  }
  if (lower.includes('data') || lower.includes('research') || lower.includes('lead')) {
    return { icon: Database, ...theme };
  }
  if (lower.includes('content') || lower.includes('write') || lower.includes('review')) {
    return { icon: PenTool, ...theme };
  }
  if (lower.includes('survey') || lower.includes('feedback') || lower.includes('form')) {
    return { icon: ClipboardCheck, ...theme };
  }
  if (lower.includes('social') || lower.includes('community') || lower.includes('share')) {
    return { icon: Share2, ...theme };
  }
  if (lower.includes('mobile') || lower.includes('app') || lower.includes('install')) {
    return { icon: Smartphone, ...theme };
  }
  if (lower.includes('custom')) {
    return { icon: Compass, ...theme };
  }
  return { icon: Sparkles, ...theme };
}

const JOB_CARD_HEADERS = [
  'bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600',
  'bg-gradient-to-r from-cyan-600 via-sky-600 to-blue-600',
  'bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600',
];

export const PublicLandingView: React.FC<PublicLandingViewProps> = ({
  bootstrap,
  onOpenAuth,
}) => {
  const [page, setPage] = useState<PublicPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerPoliciesOpen, setDrawerPoliciesOpen] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  // Jobs filter state
  const [jobSearch, setJobSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // FAQ state
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  const settings = bootstrap?.settings;
  const siteName = settings?.site_name || 'globalmicronetwork.com';
  const logoUrl = settings?.logo_url || '';
  const bannerUrl = settings?.banner_url || '';
  const heroTitle =
    settings?.hero_title || 'Earn Real Rewards Completing Verified Micro-Tasks Worldwide';
  const heroSubtitle =
    settings?.hero_subtitle ||
    'Connect skilled micro-workers and digital advertisers in one transparent escrow marketplace with fast payouts.';
  const referralPercent = settings?.referral_percent || '5';

  const featuredJobs = bootstrap?.featured_jobs || [];
  const categories = bootstrap?.categories || [];
  const faqs = bootstrap?.faqs || [];
  const paymentMethods = bootstrap?.payment_methods || [];
  const stats = bootstrap?.public_stats || {
    active_jobs: featuredJobs.length,
    total_users: 0,
    completed_tasks: 0,
    total_payouts_cents: 0,
  };

  const categoryNames = useMemo(() => {
    const unique = new Set<string>();
    categories.forEach((cat) => {
      if (cat.is_active) unique.add(cat.name);
    });
    featuredJobs.forEach((job) => {
      if (job.category) unique.add(job.category);
    });
    return Array.from(unique);
  }, [categories, featuredJobs]);

  const filteredJobs = useMemo(() => {
    const query = jobSearch.trim().toLowerCase();
    return featuredJobs.filter((job) => {
      const matchesCat =
        selectedCategory === 'All' ||
        job.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !query ||
        job.title.toLowerCase().includes(query) ||
        job.category.toLowerCase().includes(query) ||
        job.description.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  }, [featuredJobs, jobSearch, selectedCategory]);

  const filteredFaqs = useMemo(() => {
    const query = faqSearch.trim().toLowerCase();
    if (!query) return faqs;
    return faqs.filter(
      (item) =>
        item.question.toLowerCase().includes(query) ||
        item.answer.toLowerCase().includes(query)
    );
  }, [faqs, faqSearch]);

  const depositMethods = useMemo(
    () => paymentMethods.filter((m) => m.kind === 'deposit' && m.is_active),
    [paymentMethods]
  );
  const withdrawalMethods = useMemo(
    () => paymentMethods.filter((m) => m.kind === 'withdrawal' && m.is_active),
    [paymentMethods]
  );

  const navigateTo = (target: PublicPage) => {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCategoryJobs = (categoryName: string) => {
    setSelectedCategory(categoryName);
    navigateTo('jobs');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    setContactSending(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/public/contact', {
        method: 'POST',
        body: {
          name: contactName,
          email: contactEmail,
          subject: contactSubject,
          message: contactMessage,
        },
      });
      setContactSuccess(
        res.message || 'Thank you! Your inquiry has been delivered to our support team.'
      );
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setContactSending(false);
    }
  };

  const navItems: {
    id: PublicPage;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Marketplace', icon: Home },
    { id: 'jobs', label: 'Browse Jobs', icon: Briefcase, badge: stats.active_jobs },
    { id: 'how-it-works', label: 'Escrow Guide', icon: ShieldCheck },
    { id: 'faq', label: 'Help & FAQ', icon: BookOpen },
    { id: 'contact', label: 'Support Desk', icon: Headphones },
  ];

  const showBanner = Boolean(bannerUrl && isSafeHttpUrl(bannerUrl) && !bannerFailed);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-200 via-cyan-100 to-emerald-100 text-slate-900">
      {/* Top Sticky Skyblue Magic Button Navbar */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 border-b-2 border-sky-300/70 shadow-[0_10px_30px_rgba(14,165,233,0.32)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2 sm:gap-2.5 text-left group min-w-0 whitespace-nowrap"
          >
            {logoUrl && isSafeHttpUrl(logoUrl) ? (
              <img
                src={logoUrl}
                alt={siteName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border-2 border-amber-300/80 shadow-sm shrink-0"
              />
            ) : (
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-300 to-emerald-300 text-slate-950 flex items-center justify-center shadow-sm border border-white/60 shrink-0">
                <Globe className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
              </span>
            )}
            <span className="font-display text-sm sm:text-base xl:text-lg font-extrabold tracking-tight text-white truncate max-w-[155px] sm:max-w-none notranslate">
              {siteName}
            </span>
          </button>

          <nav
            className="hidden lg:flex items-center gap-1.5 xl:gap-2"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`px-2.5 xl:px-3.5 py-2 rounded-xl border text-xs font-bold transition-all inline-flex items-center gap-1.5 xl:gap-2 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border-amber-100 shadow-md -translate-y-0.5'
                      : 'bg-sky-800/35 hover:bg-sky-900/45 text-white border-sky-300/45 shadow-xs'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-slate-950' : 'text-amber-300'
                    }`}
                    strokeWidth={2.5}
                  />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] font-extrabold tabular-nums notranslate ${
                        active ? 'text-sky-950' : 'text-emerald-200'
                      }`}
                    >
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher variant="header" />

            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-3 py-2 rounded-xl border border-sky-200/70 bg-sky-950/35 hover:bg-sky-950/55 text-white text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-cyan-200" strokeWidth={2.5} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-400 via-teal-300 to-lime-300 hover:from-emerald-300 hover:to-lime-200 text-slate-950 text-xs font-extrabold shadow-md transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Start Earning</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="md:hidden px-2.5 py-2 min-h-[38px] rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-400 via-teal-300 to-lime-300 text-slate-950 text-xs font-extrabold shadow-sm inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Join</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Hide navigation menu' : 'Show navigation menu'}
              className="lg:hidden min-h-[38px] px-2.5 sm:px-3 py-2 rounded-xl bg-sky-900/45 border border-sky-200/60 text-white hover:bg-sky-900/70 transition-colors inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              {mobileMenuOpen ? (
                <span key="menu-hide" className="inline-flex items-center gap-1.5">
                  <X className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                  <span>Hide</span>
                </span>
              ) : (
                <span key="menu-show" className="inline-flex items-center gap-1.5">
                  <Menu className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                  <span>Menu</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Mobile & Tablet Navigation Drawer (Clean Hide/Unhide Overlay) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-sky-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[86vw] h-full bg-gradient-to-b from-sky-700 via-cyan-700 to-teal-700 text-white border-l-2 border-sky-300/60 shadow-2xl flex flex-col">
            <div className="h-14 sm:h-16 px-4 flex items-center justify-between border-b border-sky-300/40 bg-sky-900/30 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 to-emerald-300 text-slate-950 flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4" strokeWidth={2.5} />
                </span>
                <span className="font-display text-sm font-extrabold truncate">{siteName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-sky-950/40 border border-sky-300/50 text-white hover:bg-sky-950/65 flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <LanguageSwitcher variant="drawer" align="left" />

              <div className="space-y-1.5">
                <p className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                  Main Navigation
                </p>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full text-left px-3.5 py-3 min-h-[44px] rounded-xl border text-sm font-bold flex items-center justify-between transition-all ${
                        active
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border-amber-100 shadow-md'
                          : 'bg-sky-900/35 hover:bg-sky-900/55 text-white border-sky-300/40'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-slate-950' : 'text-amber-300'
                          }`}
                          strokeWidth={2.5}
                        />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`font-mono text-xs font-extrabold tabular-nums ${
                            active ? 'text-sky-950' : 'text-emerald-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Collapsible Policies Section inside Mobile Drawer */}
              <div className="pt-2 border-t border-sky-300/35">
                <button
                  type="button"
                  onClick={() => setDrawerPoliciesOpen((prev) => !prev)}
                  className="w-full px-2 py-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-amber-200 hover:text-white"
                >
                  <span>Policies &amp; Rules</span>
                  {drawerPoliciesOpen ? (
                    <ChevronUp className="w-4 h-4" strokeWidth={2.5} />
                  ) : (
                    <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
                  )}
                </button>

                {drawerPoliciesOpen && (
                  <div className="mt-1.5 space-y-1.5">
                    {(
                      [
                        { id: 'terms', label: 'Terms of Service' },
                        { id: 'privacy', label: 'Privacy Policy' },
                        { id: 'refund', label: 'Refund Policy' },
                        { id: 'working-policy', label: 'Working Policy' },
                      ] as { id: PublicPage; label: string }[]
                    ).map((policy) => (
                      <button
                        key={policy.id}
                        type="button"
                        onClick={() => navigateTo(policy.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                          page === policy.id
                            ? 'bg-amber-300 text-slate-950 border-amber-100'
                            : 'bg-sky-900/25 hover:bg-sky-900/45 text-sky-100 border-sky-300/30'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5 text-cyan-200 shrink-0" strokeWidth={2.5} />
                        <span>{policy.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="md:hidden p-4 border-t border-sky-300/40 bg-sky-900/35 grid grid-cols-2 gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="py-2.5 px-3 min-h-[44px] text-xs font-bold text-white bg-sky-950/50 border border-sky-300/50 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-cyan-200" strokeWidth={2.5} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('register');
                }}
                className="py-2.5 px-3 min-h-[44px] text-xs font-extrabold text-slate-950 bg-gradient-to-r from-emerald-300 to-lime-300 border border-emerald-100 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <span>Start Free</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Public Page Content */}
      <main className="flex-1">
        {page === 'home' && (
          <>
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-gradient-to-br from-sky-300 via-cyan-200 to-emerald-200 border-b-2 border-sky-300/80">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-yellow-200/70 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-28 right-0 w-[28rem] h-[28rem] rounded-full bg-emerald-300/55 blur-3xl"
              />

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 border border-sky-300 text-xs font-bold text-white shadow-sm">
                    <Sparkles className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                    <span>Global Micro-Task &amp; Escrow Network</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.14] text-balance">
                    {heroTitle}
                  </h1>

                  <p className="text-sm sm:text-lg text-sky-950/90 max-w-2xl leading-relaxed font-medium">
                    {heroSubtitle}
                  </p>

                  <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="min-h-[44px] px-6 py-3 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-extrabold text-sm shadow-md border border-amber-200 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>Get Started Now</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('jobs')}
                      className="min-h-[44px] px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm shadow-md border border-emerald-400/50 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Briefcase className="w-4 h-4 text-amber-200" strokeWidth={2.5} />
                      <span>Browse Live Jobs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="min-h-[44px] px-5 py-3 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white border border-sky-300 font-bold text-sm shadow-sm transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <UserCheck className="w-4 h-4 text-emerald-200" strokeWidth={2.5} />
                      <span>Member Sign In</span>
                    </button>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold text-sky-950">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" strokeWidth={2.5} />
                      Escrow Protected Tasks
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-sky-800" strokeWidth={2.5} />
                      Instant &amp; Manual Review
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-700" strokeWidth={2.5} />
                      {referralPercent}% Referral Commission
                    </span>
                  </div>
                </div>

                {/* Hero Right Visual / Luminous Skyblue Feed */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/95 border-2 border-sky-300 shadow-[0_24px_60px_rgba(14,165,233,0.26)]">
                    {showBanner ? (
                      <div className="relative h-44 bg-sky-200 overflow-hidden">
                        <img
                          src={bannerUrl}
                          alt={`${siteName} marketplace`}
                          referrerPolicy="no-referrer"
                          onError={() => setBannerFailed(true)}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-sky-950/75 via-transparent to-transparent flex items-end p-4">
                          <span className="text-xs font-bold text-white tracking-wide">
                            Live Escrow Marketplace Feed
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 py-4 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-amber-200">
                            Live Marketplace Feed
                          </p>
                          <h2 className="font-display text-lg font-extrabold">
                            Verified Tasks Ready Now
                          </h2>
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-amber-300 text-slate-950 text-xs font-extrabold tabular-nums shadow-xs">
                          {stats.active_jobs} Live
                        </span>
                      </div>
                    )}

                    <div className="p-5 space-y-3">
                      {featuredJobs.slice(0, 3).map((job) => (
                        <div
                          key={job.id}
                          className="p-3.5 rounded-xl bg-gradient-to-r from-sky-200/70 via-cyan-100/80 to-emerald-100/80 border border-sky-300/80 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-950 truncate">{job.title}</p>
                            <p className="text-xs font-medium text-sky-900 mt-0.5 tabular-nums">
                              {job.category} · {job.remaining_slots}/{job.total_slots} slots left
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-mono text-xs font-extrabold tabular-nums shadow-xs">
                              {formatCents(job.reward_cents)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {featuredJobs.length === 0 && (
                        <div className="p-5 rounded-xl bg-sky-100/80 border border-sky-300 text-center text-sm font-medium text-sky-950">
                          New campaigns are published continuously. Register to receive instant job
                          alerts.
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => navigateTo('jobs')}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
                      >
                        <Briefcase className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                        <span>Explore All Available Micro-Jobs</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Live Database Luminous KPI Tiles (No White Boxes) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 sm:-mt-7 relative z-10">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-2xl p-3.5 sm:p-5 bg-gradient-to-br from-sky-500 via-sky-600 to-cyan-600 text-white border border-sky-300/70 luminous-tile flex items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold text-sky-100 tracking-wide truncate">
                      Active Jobs
                    </p>
                    <p className="font-display text-xl sm:text-3xl font-extrabold text-white tabular-nums mt-0.5 sm:mt-1">
                      {stats.active_jobs}
                    </p>
                  </div>
                  <span className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-sky-800/35 border border-white/30 text-amber-300 flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                </div>

                <div className="rounded-2xl p-3.5 sm:p-5 bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 text-white border border-emerald-300/70 luminous-tile flex items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold text-emerald-100 tracking-wide truncate">
                      Members
                    </p>
                    <p className="font-display text-xl sm:text-3xl font-extrabold text-white tabular-nums mt-0.5 sm:mt-1">
                      {stats.total_users}
                    </p>
                  </div>
                  <span className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-emerald-900/30 border border-white/30 text-amber-200 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                </div>

                <div className="rounded-2xl p-3.5 sm:p-5 bg-gradient-to-br from-cyan-500 via-sky-500 to-blue-600 text-white border border-cyan-300/70 luminous-tile flex items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold text-cyan-100 tracking-wide truncate">
                      Approved Tasks
                    </p>
                    <p className="font-display text-xl sm:text-3xl font-extrabold text-white tabular-nums mt-0.5 sm:mt-1">
                      {stats.completed_tasks}
                    </p>
                  </div>
                  <span className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-blue-900/30 border border-white/30 text-emerald-200 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                </div>

                <div className="rounded-2xl p-3.5 sm:p-5 bg-gradient-to-br from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border border-amber-200 luminous-tile flex items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-extrabold text-amber-950/85 tracking-wide truncate">
                      Total Payouts
                    </p>
                    <p className="font-display text-xl sm:text-3xl font-extrabold text-slate-950 tabular-nums mt-0.5 sm:mt-1 truncate">
                      {formatCents(stats.total_payouts_cents)}
                    </p>
                  </div>
                  <span className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-amber-950/15 border border-amber-700/25 text-slate-950 flex items-center justify-center shrink-0">
                    <DollarSign className="w-4 h-4 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                </div>
              </div>
            </section>

            {/* Live Public Micro-Jobs Showcase */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                    Live Marketplace Opportunities
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                    Featured Micro-Jobs
                  </h2>
                  <p className="text-sm font-medium text-sky-950/80 mt-1">
                    Real campaigns funded in escrow. Book a slot, follow the instructions, and earn
                    per verified submission.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('jobs')}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white text-sm font-bold shadow-sm transition-all inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
                >
                  <Briefcase className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                  <span>View All Jobs</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                </button>
              </div>

              {featuredJobs.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredJobs.slice(0, 6).map((job, idx) => {
                    const completedSlots = Math.max(0, job.total_slots - job.remaining_slots);
                    const pct =
                      job.total_slots > 0
                        ? Math.min(100, Math.round((completedSlots / job.total_slots) * 100))
                        : 0;
                    const catVisual = getCategoryVisual(job.category, idx);
                    const CatIcon = catVisual.icon;
                    const headerGradient = JOB_CARD_HEADERS[idx % JOB_CARD_HEADERS.length];

                    return (
                      <article
                        key={job.id}
                        className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300/80 luminous-card flex flex-col justify-between hover:border-sky-500 transition-all"
                      >
                        <div>
                          <div
                            className={`px-4 py-3 ${headerGradient} text-white flex items-center justify-between gap-3`}
                          >
                            <span className="inline-flex items-center gap-2 text-xs font-bold truncate">
                              <CatIcon className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={2.5} />
                              <span className="truncate">{job.category}</span>
                            </span>
                            <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums shrink-0">
                              {formatCents(job.reward_cents)}
                            </span>
                          </div>

                          <div className="p-5 space-y-2.5">
                            <h3 className="font-display text-base font-extrabold text-slate-950 leading-snug">
                              {job.title}
                            </h3>
                            <p className="text-xs font-medium text-sky-950/80 line-clamp-2 leading-relaxed">
                              {job.description}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-3 space-y-3 border-t border-sky-200/80 bg-sky-200/30">
                          <div>
                            <div className="flex items-center justify-between text-xs font-bold text-sky-950 mb-1.5 tabular-nums">
                              <span>
                                {job.remaining_slots} of {job.total_slots} slots open
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-sky-700" strokeWidth={2.5} />
                                {job.time_limit_minutes}m limit
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-sky-200/90 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-bold text-emerald-900 inline-flex items-center gap-1">
                              {job.auto_approve ? (
                                <Zap className="w-3.5 h-3.5 text-amber-600" strokeWidth={2.5} />
                              ) : (
                                <ShieldCheck
                                  className="w-3.5 h-3.5 text-sky-700"
                                  strokeWidth={2.5}
                                />
                              )}
                              <span>
                                {job.auto_approve ? 'Instant Auto-Approve' : 'Employer Review'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenAuth('register')}
                              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-extrabold border border-amber-200 shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span>Book &amp; Earn</span>
                              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl bg-gradient-to-br from-sky-100 via-cyan-100 to-emerald-100 border-2 border-sky-300 p-8 text-center">
                  <p className="text-sm font-semibold text-sky-950">
                    No active jobs right now. Sign up to post a campaign or get notified when new
                    tasks arrive.
                  </p>
                </div>
              )}
            </section>

            {/* Dual How It Works (Skyblue Magic + Mint Gradient Cards) */}
            <section className="bg-gradient-to-r from-sky-300/65 via-cyan-200/75 to-emerald-200/65 border-y-2 border-sky-300/80 py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto mb-12">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-950">
                    Simple Two-Sided Workflow
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                    How {siteName} Works
                  </h2>
                  <p className="text-sm font-medium text-sky-950/85 mt-2">
                    Whether you want to earn steady income on micro-tasks or scale digital campaigns
                    with verified human completions, every step is protected.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                  {/* Worker Flow */}
                  <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-100/95 via-teal-50/95 to-sky-100/95 border-2 border-emerald-300/85 luminous-card">
                    <div className="px-5 sm:px-6 py-4 sm:py-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                          For Freelancers &amp; Workers
                        </span>
                        <h3 className="font-display text-lg sm:text-xl font-extrabold mt-0.5">
                          Complete Tasks &amp; Get Paid
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('register')}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-300 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm inline-flex items-center justify-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                      >
                        <span>Start Earning</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>
                    </div>

                    <div className="p-4 sm:p-6 space-y-3">
                      {WORKER_STEPS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.step}
                            className="p-3 sm:p-3.5 rounded-xl bg-sky-50/80 border border-emerald-200/85 flex items-start gap-3 sm:gap-4"
                          >
                            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <Icon className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-sm font-extrabold text-slate-950">
                                {item.step}. {item.title}
                              </h4>
                              <p className="text-xs font-medium text-sky-950/80 mt-0.5 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Employer Flow */}
                  <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-blue-100/90 border-2 border-sky-300/85 luminous-card">
                    <div className="px-5 sm:px-6 py-4 sm:py-5 bg-gradient-to-r from-sky-600 via-cyan-600 to-blue-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-sky-100">
                          For Employers &amp; Clients
                        </span>
                        <h3 className="font-display text-lg sm:text-xl font-extrabold mt-0.5">
                          Launch Escrow Campaigns
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('register')}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-extrabold shadow-sm inline-flex items-center justify-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                      >
                        <span>Post a Job</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>
                    </div>

                    <div className="p-4 sm:p-6 space-y-3">
                      {EMPLOYER_STEPS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.step}
                            className="p-3 sm:p-3.5 rounded-xl bg-sky-50/80 border border-sky-200/90 flex items-start gap-3 sm:gap-4"
                          >
                            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <Icon className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-sm font-extrabold text-slate-950">
                                {item.step}. {item.title}
                              </h4>
                              <p className="text-xs font-medium text-sky-950/80 mt-0.5 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Unique Colored Job Categories Grid */}
            {categories.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                      Marketplace Coverage
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                      Supported Job Categories
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('how-it-works')}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <span>Learn about category pricing</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {categories.slice(0, 12).map((cat, idx) => {
                    const visual = getCategoryVisual(cat.name, idx);
                    const CatIcon = visual.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleOpenCategoryJobs(cat.name)}
                        className={`text-left p-3.5 sm:p-4 rounded-2xl border-2 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group ${visual.card}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                          <span
                            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${visual.iconBg}`}
                          >
                            <CatIcon className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
                          </span>
                          <span
                            className={`text-[11px] sm:text-xs font-mono font-extrabold tabular-nums ${visual.rateText}`}
                          >
                            Min {formatCents(cat.min_price_cents)}
                          </span>
                        </div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-950 group-hover:text-sky-900 truncate">
                          {cat.name}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-[11px] sm:text-xs font-semibold text-sky-950/75 tabular-nums">
                          <span>Min {cat.min_slots} slots</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity shrink-0"
                            strokeWidth={2.5}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Referral & FAQ Preview */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-12">
              <div className="rounded-2xl p-6 sm:p-10 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white border-2 border-sky-300/60 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    <Users className="w-4 h-4" strokeWidth={2.5} />
                    Partner &amp; Referral Rewards
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Earn {referralPercent}% Lifetime Commission on Every Referral
                  </h2>
                  <p className="text-sm text-sky-50/95 max-w-2xl leading-relaxed">
                    Invite friends, creators, and teams with your personal referral link. Whenever
                    they earn from approved tasks, you automatically receive {referralPercent}%
                    bonus commission directly in your wallet.
                  </p>
                </div>
                <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-5 py-3 rounded-xl bg-amber-300 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-sm transition-colors whitespace-nowrap"
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="px-5 py-3 rounded-xl bg-sky-900/35 hover:bg-sky-900/55 text-white border border-sky-200/50 font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    Contact Support
                  </button>
                </div>
              </div>

              {faqs.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div>
                      <h2 className="font-display text-2xl font-extrabold text-slate-950">
                        Frequently Asked Questions
                      </h2>
                      <p className="text-sm font-medium text-sky-950/80 mt-0.5">
                        Quick answers about tasks, escrow verification, and payouts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('faq')}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap"
                    >
                      View all FAQs
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {faqs.slice(0, 4).map((faq) => (
                      <div
                        key={faq.id}
                        className="rounded-2xl bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300/80 p-5 luminous-card"
                      >
                        <h3 className="font-display text-sm font-extrabold text-slate-950 flex items-start gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
                            <HelpCircle className="w-4 h-4" strokeWidth={2.5} />
                          </span>
                          <span className="pt-1">{faq.question}</span>
                        </h3>
                        <p className="text-xs font-medium text-sky-950/80 mt-2.5 leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {page === 'jobs' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
            <div className="rounded-2xl bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white p-6 sm:p-8 border-2 border-sky-300/60 shadow-lg">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Live Micro-Jobs Directory
                  </h1>
                  <p className="text-sm text-sky-50/95 mt-1">
                    Browse active escrow-backed tasks. Sign in or register to reserve a slot and
                    submit proof.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-5 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-400 text-slate-950 font-extrabold text-sm self-start md:self-auto whitespace-nowrap"
                >
                  Create Worker Account
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 rounded-2xl border-2 border-sky-300/80 p-4 sm:p-5 luminous-card space-y-3 sm:space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-sky-700 absolute left-3.5 top-1/2 -translate-y-1/2"
                    strokeWidth={2.5}
                  />
                  <input
                    type="text"
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    placeholder="Search jobs by title, category, or keyword..."
                    aria-label="Search jobs"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-sky-300 bg-sky-50/90 text-sm font-medium text-slate-950 placeholder:text-sky-700/70 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  aria-expanded={mobileFiltersOpen}
                  className="sm:hidden min-h-[42px] px-3 py-2 rounded-xl border border-sky-300 bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" strokeWidth={2.5} />
                  {mobileFiltersOpen ? (
                    <span key="filter-hide">Hide</span>
                  ) : (
                    <span key="filter-show">Filter</span>
                  )}
                </button>
              </div>

              <div
                className={`${
                  mobileFiltersOpen ? 'flex' : 'hidden sm:flex'
                } flex-wrap gap-2 pt-1 sm:pt-0`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className={`px-3.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold transition-all ${
                    selectedCategory === 'All'
                      ? 'bg-gradient-to-r from-sky-600 to-cyan-600 text-white border-sky-500 shadow-xs'
                      : 'bg-sky-200/70 border-sky-300 text-sky-950 hover:bg-sky-200'
                  }`}
                >
                  All Categories ({featuredJobs.length})
                </button>
                {categoryNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedCategory(name)}
                    className={`px-3.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold transition-all ${
                      selectedCategory === name
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500 shadow-xs'
                        : 'bg-sky-200/70 border-sky-300 text-sky-950 hover:bg-sky-200'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            {filteredJobs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredJobs.map((job, idx) => {
                  const done = Math.max(0, job.total_slots - job.remaining_slots);
                  const pct =
                    job.total_slots > 0
                      ? Math.min(100, Math.round((done / job.total_slots) * 100))
                      : 0;
                  const catVisual = getCategoryVisual(job.category, idx);
                  const CatIcon = catVisual.icon;
                  const headerGradient = JOB_CARD_HEADERS[idx % JOB_CARD_HEADERS.length];

                  return (
                    <article
                      key={job.id}
                      className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300/80 luminous-card flex flex-col justify-between"
                    >
                      <div>
                        <div
                          className={`px-4 py-3 ${headerGradient} text-white flex items-center justify-between gap-3`}
                        >
                          <span className="inline-flex items-center gap-2 text-xs font-bold truncate">
                            <CatIcon className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={2.5} />
                            <span className="truncate">{job.category}</span>
                          </span>
                          <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums shrink-0">
                            {formatCents(job.reward_cents)}
                          </span>
                        </div>
                        <div className="p-5 space-y-2.5">
                          <h2 className="font-display text-base font-extrabold text-slate-950">
                            {job.title}
                          </h2>
                          <p className="text-xs font-medium text-sky-950/80 leading-relaxed line-clamp-3">
                            {job.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 space-y-3 border-t border-sky-200/80 bg-sky-200/30">
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-sky-950 mb-1.5 tabular-nums">
                            <span>
                              {job.remaining_slots}/{job.total_slots} slots open
                            </span>
                            <span>{job.time_limit_minutes} min timer</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-sky-200/90 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-900">
                            {job.auto_approve ? 'Auto-Approved' : 'Manual Review'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenAuth('login')}
                            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-extrabold border border-amber-200 transition-all whitespace-nowrap"
                          >
                            Sign In to Book
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-br from-sky-100 via-cyan-100 to-emerald-100 border-2 border-sky-300 p-10 text-center space-y-3">
                <p className="text-sm font-bold text-sky-950">
                  No jobs match your current search or category filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setJobSearch('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </section>
        )}

        {page === 'how-it-works' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                Platform Guide
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950">
                How {siteName} Escrow Works
              </h1>
              <p className="text-sm font-medium text-sky-950/85">
                Built to give workers reliable payouts for honest completions and give employers
                measurable, verified task delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-100/95 via-teal-50/95 to-sky-100/95 border-2 border-emerald-300/85 luminous-card">
                <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white">
                  <h2 className="font-display text-xl font-extrabold">For Micro-Workers</h2>
                </div>
                <div className="p-6 space-y-4">
                  {WORKER_STEPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.step}
                        className="p-3.5 rounded-xl bg-sky-50/80 border border-emerald-200/85 flex items-start gap-4"
                      >
                        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" strokeWidth={2.5} />
                        </span>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-950">
                            {item.step}. {item.title}
                          </h3>
                          <p className="text-xs font-medium text-sky-950/80 mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-blue-100/90 border-2 border-sky-300/85 luminous-card">
                <div className="px-6 py-4 bg-gradient-to-r from-sky-600 via-cyan-600 to-blue-600 text-white">
                  <h2 className="font-display text-xl font-extrabold">
                    For Employers &amp; Campaign Managers
                  </h2>
                </div>
                <div className="p-6 space-y-4">
                  {EMPLOYER_STEPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.step}
                        className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200/90 flex items-start gap-4"
                      >
                        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" strokeWidth={2.5} />
                        </span>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-950">
                            {item.step}. {item.title}
                          </h3>
                          <p className="text-xs font-medium text-sky-950/80 mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Supported Deposit & Withdrawal Methods */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50 to-sky-100 border-2 border-sky-300 luminous-card">
                <div className="px-6 py-4 bg-gradient-to-r from-sky-600 to-cyan-600 text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-amber-300" strokeWidth={2.5} />
                  <h2 className="font-display text-lg font-extrabold">
                    Supported Deposit Gateways
                  </h2>
                </div>
                <div className="p-5 space-y-3">
                  {depositMethods.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-sky-50/90 border border-sky-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-slate-950">{m.name}</p>
                        <p className="text-xs font-medium text-sky-900 mt-0.5 tabular-nums">
                          Limits: {formatCents(m.min_amount_cents)} –{' '}
                          {formatCents(m.max_amount_cents)}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-sky-800">
                        {m.is_instant ? 'Instant' : 'Manual Verify'}
                      </span>
                    </div>
                  ))}
                  {depositMethods.length === 0 && (
                    <p className="text-xs font-medium text-sky-950/80">
                      Multiple deposit gateways configured in your account dashboard.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-100/95 via-teal-50 to-cyan-100 border-2 border-emerald-300 luminous-card">
                <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-amber-300" strokeWidth={2.5} />
                  <h2 className="font-display text-lg font-extrabold">
                    Supported Withdrawal Methods
                  </h2>
                </div>
                <div className="p-5 space-y-3">
                  {withdrawalMethods.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-slate-950">{m.name}</p>
                        <p className="text-xs font-medium text-emerald-900 mt-0.5 tabular-nums">
                          Min {formatCents(m.min_amount_cents)} · Fee {m.fee_percent}%
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-800">
                        Verified Payout
                      </span>
                    </div>
                  ))}
                  {withdrawalMethods.length === 0 && (
                    <p className="text-xs font-medium text-emerald-950/80">
                      Payout methods are configurable inside the dashboard.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {page === 'faq' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                Knowledge Base
              </span>
              <h1 className="font-display text-3xl font-extrabold text-slate-950">
                Frequently Asked Questions
              </h1>
              <p className="text-sm font-medium text-sky-950/85">
                Find answers on worker bookings, proof review, escrow balances, and withdrawals.
              </p>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-sky-700 absolute left-3.5 top-1/2 -translate-y-1/2"
                strokeWidth={2.5}
              />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQs"
                className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-sky-300 bg-sky-50/95 text-sm font-medium text-slate-950 placeholder:text-sky-700/70 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div className="space-y-3">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-2xl bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300/80 overflow-hidden luminous-card"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-sky-200/45 transition-colors"
                    >
                      <span className="font-display text-sm font-extrabold text-slate-950 flex items-center gap-2.5">
                        <HelpCircle className="w-4 h-4 text-sky-700 shrink-0" strokeWidth={2.5} />
                        <span>{faq.question}</span>
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-sky-800 shrink-0" strokeWidth={2.5} />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-sky-800 shrink-0" strokeWidth={2.5} />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 pt-2 text-sm font-medium text-sky-950/85 leading-relaxed border-t border-sky-200 bg-sky-50/75">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredFaqs.length === 0 && (
                <div className="rounded-2xl bg-gradient-to-br from-sky-100 via-cyan-100 to-emerald-100 border-2 border-sky-300 p-8 text-center text-sm font-semibold text-sky-950">
                  No FAQ entries matched your search. Still need help?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="text-sky-800 font-extrabold underline"
                  >
                    Contact our support team
                  </button>
                  .
                </div>
              )}
            </div>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                  Support Desk
                </span>
                <h1 className="font-display text-3xl font-extrabold text-slate-950">
                  Contact {siteName}
                </h1>
                <p className="text-sm font-medium text-sky-950/85 leading-relaxed">
                  Have questions about launching an advertiser campaign, verifying a payment
                  deposit, or resolving a task dispute? Send a message directly to our operations
                  desk.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="rounded-2xl bg-gradient-to-br from-sky-100 via-cyan-50 to-sky-100 border-2 border-sky-300 p-4 flex items-start gap-3 shadow-sm">
                    <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" strokeWidth={2.5} />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-950">Direct Admin Queue</p>
                      <p className="text-xs font-medium text-sky-950/80 mt-0.5">
                        Messages submitted here appear directly inside the platform Admin Complaints
                        &amp; Support inbox.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100 border-2 border-emerald-300 p-4 flex items-start gap-3 shadow-sm">
                    <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" strokeWidth={2.5} />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-950">
                        Registered Member Tickets
                      </p>
                      <p className="text-xs font-medium text-emerald-950/80 mt-0.5">
                        Already have an account? Sign in to track live replies inside Support
                        Messages.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300 luminous-card">
                <div className="px-6 py-4 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white">
                  <h2 className="font-display text-xl font-extrabold">Send Us a Message</h2>
                </div>

                <div className="p-6 sm:p-8">
                  {contactError && (
                    <div
                      role="alert"
                      className="mb-4 px-4 py-3 rounded-xl bg-red-100 border border-red-300 text-sm font-semibold text-red-900"
                    >
                      {contactError}
                    </div>
                  )}

                  {contactSuccess && (
                    <div
                      role="status"
                      className="mb-4 px-4 py-3 rounded-xl bg-emerald-100 border border-emerald-300 text-sm font-semibold text-emerald-950 flex items-start gap-2.5"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                        strokeWidth={2.5}
                      />
                      <span>{contactSuccess}</span>
                    </div>
                  )}

                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-extrabold text-sky-950 mb-1.5"
                        >
                          Full Name
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Your name"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-sky-300 bg-sky-50/90 text-sm font-medium text-slate-950 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-extrabold text-sky-950 mb-1.5"
                        >
                          Email Address
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-sky-300 bg-sky-50/90 text-sm font-medium text-slate-950 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-xs font-extrabold text-sky-950 mb-1.5"
                      >
                        Subject
                      </label>
                      <input
                        id="contact-subject"
                        type="text"
                        required
                        value={contactSubject}
                        onChange={(e) => setContactSubject(e.target.value)}
                        placeholder="How can we help?"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-sky-300 bg-sky-50/90 text-sm font-medium text-slate-950 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-extrabold text-sky-950 mb-1.5"
                      >
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        rows={5}
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder="Describe your inquiry or campaign question..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-sky-300 bg-sky-50/90 text-sm font-medium text-slate-950 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={contactSending}
                      className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-extrabold shadow-sm transition-all inline-flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" strokeWidth={2.5} />
                      {contactSending ? (
                        <span key="contact-sending">Sending Message...</span>
                      ) : (
                        <span key="contact-idle">Send Inquiry</span>
                      )}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}

        {(page === 'terms' ||
          page === 'privacy' ||
          page === 'refund' ||
          page === 'working-policy') && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100/95 via-cyan-50/95 to-emerald-100/90 border-2 border-sky-300 luminous-card">
              <div className="px-6 sm:px-8 py-5 bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 text-white flex items-center gap-2.5 text-xs font-extrabold uppercase tracking-wider">
                <FileText className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
                <span>Platform Governance</span>
              </div>

              <div className="p-6 sm:p-10 space-y-6">
                {page === 'terms' && (
                  <>
                    <h1 className="font-display text-3xl font-extrabold text-slate-950">
                      Terms of Service
                    </h1>
                    <div className="space-y-4 text-sm font-medium text-sky-950/90 leading-relaxed">
                      <p>
                        Welcome to {siteName}. By creating an account or accessing our micro-task
                        marketplace, you agree to operate in good faith as either a worker or an
                        employer.
                      </p>
                      <p>
                        1. <strong>One Account Policy:</strong> Members may maintain only one active
                        personal account. Automated bots, duplicate accounts, or VPN abuse to farm
                        single-user campaigns are strictly prohibited.
                      </p>
                      <p>
                        2. <strong>Authentic Proof Submissions:</strong> Workers must complete all
                        required instructions before submitting proof. Submitting fabricated links or
                        spam proofs may result in rejection and account suspension.
                      </p>
                      <p>
                        3. <strong>Escrow Protection:</strong> Employer campaign budgets are locked
                        in escrow when a job goes live and released to workers upon task approval.
                      </p>
                    </div>
                  </>
                )}

                {page === 'privacy' && (
                  <>
                    <h1 className="font-display text-3xl font-extrabold text-slate-950">
                      Privacy Policy
                    </h1>
                    <div className="space-y-4 text-sm font-medium text-sky-950/90 leading-relaxed">
                      <p>
                        {siteName} respects member privacy and collects only the minimum operational
                        information needed to run secure authentication, anti-fraud checks, and
                        withdrawals.
                      </p>
                      <p>
                        1. <strong>Account Details:</strong> We store your full name, username,
                        email, country, and hashed password credentials securely. Passwords are
                        never stored in plain text.
                      </p>
                      <p>
                        2. <strong>Transaction Records:</strong> Deposit references, withdrawal
                        destinations, and proof submissions are retained solely for escrow auditing
                        and dispute resolution.
                      </p>
                      <p>
                        3. <strong>Zero Data Selling:</strong> We never sell or rent member personal
                        data to third-party marketing brokers.
                      </p>
                    </div>
                  </>
                )}

                {page === 'refund' && (
                  <>
                    <h1 className="font-display text-3xl font-extrabold text-slate-950">
                      Refund Policy
                    </h1>
                    <div className="space-y-4 text-sm font-medium text-sky-950/90 leading-relaxed">
                      <p>
                        {siteName} maintains clear rules for escrow deposits and unspent campaign
                        balances.
                      </p>
                      <p>
                        1. <strong>Cancelled or Paused Jobs:</strong> Any unconsumed slots on a
                        paused or closed campaign remain safely inside your employer wallet balance.
                      </p>
                      <p>
                        2. <strong>Approved Tasks:</strong> Once a worker submission is approved and
                        credited to the worker&apos;s withdrawal balance, that specific slot payout
                        is final.
                      </p>
                      <p>
                        3. <strong>Deposit Disputes:</strong> If a manual deposit was rejected or
                        entered incorrectly, open a ticket via Support Messages with your
                        transaction reference code.
                      </p>
                    </div>
                  </>
                )}

                {page === 'working-policy' && (
                  <>
                    <h1 className="font-display text-3xl font-extrabold text-slate-950">
                      Working Policy
                    </h1>
                    <div className="space-y-4 text-sm font-medium text-sky-950/90 leading-relaxed">
                      <p>
                        Our Working Policy protects fair compensation for workers and quality
                        control for advertisers across every category on {siteName}.
                      </p>
                      <p>
                        1. <strong>Slot Booking Timer:</strong> Reserve a job slot only when you
                        are ready to finish within the posted time limit. Unfinished bookings expire
                        or can be cancelled cleanly so other workers may participate.
                      </p>
                      <p>
                        2. <strong>Fair Employer Reviews:</strong> Employers must review submitted
                        proofs against the exact instructions published on the job card. Unfair
                        rejections can be escalated through the Complaints &amp; Support desk.
                      </p>
                      <p>
                        3. <strong>Prohibited Tasks:</strong> Campaigns requesting sensitive banking
                        credentials, malware downloads, or unlawful activity are rejected during
                        moderation.
                      </p>
                    </div>
                  </>
                )}

                <div className="pt-4 border-t border-sky-200 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('home')}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                  >
                    Back to Home
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Contact Support
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Device-Responsive Footer matching globalmicronetwork.com structure */}
      <footer className="bg-slate-950 text-sky-100 border-t-2 border-sky-500/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              {logoUrl && isSafeHttpUrl(logoUrl) ? (
                <img
                  src={logoUrl}
                  alt={siteName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover border border-sky-500"
                />
              ) : (
                <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center">
                  <Globe className="w-4 h-4" strokeWidth={2.5} />
                </span>
              )}
              <span className="font-display text-lg font-extrabold text-white notranslate">
                {siteName}
              </span>
            </div>
            <p className="text-xs text-sky-200/80 leading-relaxed max-w-sm">{heroSubtitle}</p>
            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-300 font-semibold">
              <Lock className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Escrow Secured Micro-Task Marketplace</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:contents gap-6">
            <div className="md:col-span-3 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Marketplace
              </h3>
              <ul className="space-y-1 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('home')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('jobs')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Browse Jobs
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('how-it-works')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    How It Works
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('faq')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    F.A.Q
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Contact Support
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">Policies</h3>
              <ul className="space-y-1 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('terms')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('privacy')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('refund')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Refund Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('working-policy')}
                    className="py-1 text-sky-100/85 hover:text-white transition-colors"
                  >
                    Working Policy
                  </button>
                </li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1 md:col-span-2 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">Account</h3>
              <div className="grid grid-cols-2 sm:flex sm:flex-col items-start gap-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="py-1 text-xs text-sky-100/85 hover:text-white transition-colors text-left"
                >
                  Member Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="py-1 text-xs text-sky-100/85 hover:text-white transition-colors text-left"
                >
                  Create Free Account
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="py-1 text-xs text-emerald-300 hover:text-emerald-200 transition-colors text-left"
                >
                  24/7 Support Desk
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-sky-900/80 py-4 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-sky-300/80 text-center sm:text-left">
            <span>
              &copy; {new Date().getFullYear()} <span className="notranslate">{siteName}</span>. All rights reserved.
            </span>
            <span>Bright Micro-Work &amp; Escrow Network</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
