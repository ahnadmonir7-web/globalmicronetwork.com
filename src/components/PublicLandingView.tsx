import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Globe,
  HelpCircle,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { apiRequest, formatCents, isSafeHttpUrl } from '../lib/api';
import type { BootstrapPayload, UserProfile } from '../types';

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
  onOpenAuth: (mode: 'login' | 'register' | 'admin') => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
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

export const PublicLandingView: React.FC<PublicLandingViewProps> = ({
  bootstrap,
  onOpenAuth,
  onAuthenticated,
}) => {
  const [page, setPage] = useState<PublicPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);

  // Jobs filter state
  const [jobSearch, setJobSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // FAQ state
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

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
  const tagline = settings?.tagline || 'Micro-Task & Escrow Marketplace';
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

  const handleDemoWorkspace = async () => {
    setDemoError(null);
    setDemoLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/demo', {
        method: 'POST',
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to launch demo workspace.');
    } finally {
      setDemoLoading(false);
    }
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

  const navItems: { id: PublicPage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'jobs', label: 'Jobs' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'faq', label: 'FAQ' },
    { id: 'contact', label: 'Contact' },
  ];

  const showBanner = Boolean(bannerUrl && isSafeHttpUrl(bannerUrl) && !bannerFailed);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-100 via-cyan-50 to-emerald-50 text-slate-900">
      {/* Top Sticky Luminous Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-sky-200/90 shadow-[0_6px_24px_rgba(14,165,233,0.09)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-3 text-left group shrink-0"
          >
            {logoUrl && isSafeHttpUrl(logoUrl) ? (
              <img
                src={logoUrl}
                alt={siteName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover border border-sky-200 shadow-xs"
              />
            ) : (
              <span className="w-9 h-9 rounded-lg bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 text-white flex items-center justify-center shadow-xs">
                <Globe className="w-5 h-5" />
              </span>
            )}
            <div className="leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-sky-950 block">
                {siteName}
              </span>
              <span className="text-[11px] font-medium text-emerald-700 hidden sm:block">
                {tagline}
              </span>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-100 text-sky-950'
                      : 'text-slate-700 hover:text-sky-900 hover:bg-sky-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-sm font-semibold text-sky-900 hover:text-sky-950 bg-sky-100/90 hover:bg-sky-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 rounded-lg shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg text-sky-800 hover:bg-sky-100 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-sky-200 bg-white px-4 py-4 space-y-2 shadow-lg">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  page === item.id
                    ? 'bg-sky-100 text-sky-950'
                    : 'text-slate-700 hover:bg-sky-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 grid grid-cols-2 gap-2.5 border-t border-sky-100">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="py-2.5 px-3 text-sm font-semibold text-sky-900 bg-sky-100 rounded-lg"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('register');
                }}
                className="py-2.5 px-3 text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-300 to-yellow-300 rounded-lg"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Public Page Content */}
      <main className="flex-1">
        {page === 'home' && (
          <>
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-gradient-to-br from-sky-300 via-cyan-200 to-emerald-200 border-b border-sky-200/80">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-yellow-200/70 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-28 right-0 w-[28rem] h-[28rem] rounded-full bg-emerald-300/50 blur-3xl"
              />

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-7 space-y-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/85 border border-white text-xs font-bold text-sky-900 shadow-xs">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>Global Micro-Task &amp; Escrow Network</span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.12]">
                    {heroTitle}
                  </h1>

                  <p className="text-base sm:text-lg text-sky-950/85 max-w-2xl leading-relaxed">
                    {heroSubtitle}
                  </p>

                  {demoError && (
                    <div
                      role="alert"
                      className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 max-w-lg"
                    >
                      {demoError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="px-6 py-3 rounded-lg bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold text-sm shadow-md transition-all inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <span>Get Started Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('jobs')}
                      className="px-6 py-3 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold text-sm shadow-md transition-all inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>Browse Live Jobs</span>
                    </button>

                    <button
                      type="button"
                      disabled={demoLoading}
                      onClick={handleDemoWorkspace}
                      className="px-5 py-3 rounded-lg bg-white/90 hover:bg-white text-sky-950 border border-white font-semibold text-sm shadow-sm transition-all inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Zap className="w-4 h-4 text-amber-500" />
                      <span>{demoLoading ? 'Opening Demo...' : 'Try Demo Workspace'}</span>
                    </button>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-sky-950/80">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      Escrow Protected Tasks
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-sky-800" />
                      Instant &amp; Manual Review
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-700" />
                      {referralPercent}% Referral Commission
                    </span>
                  </div>
                </div>

                {/* Hero Right Visual / Marketplace Snapshot */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl overflow-hidden bg-white/95 border border-white shadow-[0_24px_60px_rgba(14,165,233,0.22)]">
                    {showBanner ? (
                      <div className="relative h-44 bg-sky-100 overflow-hidden">
                        <img
                          src={bannerUrl}
                          alt={`${siteName} marketplace`}
                          referrerPolicy="no-referrer"
                          onError={() => setBannerFailed(true)}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent flex items-end p-4">
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            Live Escrow Marketplace Feed
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 py-4 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white flex items-center justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wider font-semibold text-sky-100">
                            Live Marketplace Feed
                          </p>
                          <h2 className="font-display text-lg font-bold">
                            Verified Tasks Ready Now
                          </h2>
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-amber-300 text-slate-950 text-xs font-bold tabular-nums">
                          {stats.active_jobs} Live
                        </span>
                      </div>
                    )}

                    <div className="p-5 space-y-3">
                      {featuredJobs.slice(0, 3).map((job) => (
                        <div
                          key={job.id}
                          className="p-3.5 rounded-xl bg-gradient-to-r from-sky-50 to-emerald-50/70 border border-sky-100 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-950 truncate">{job.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                              {job.category} · {job.remaining_slots}/{job.total_slots} slots left
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2.5 py-1 rounded-md bg-emerald-600 text-white font-mono text-xs font-bold tabular-nums">
                              {formatCents(job.reward_cents)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {featuredJobs.length === 0 && (
                        <div className="p-5 rounded-xl bg-sky-50 border border-sky-100 text-center text-sm text-slate-600">
                          New campaigns are published continuously. Register to receive instant job
                          alerts.
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => navigateTo('jobs')}
                        className="w-full py-2.5 px-4 rounded-lg bg-sky-100 hover:bg-sky-200/80 text-sky-950 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                      >
                        <span>Explore All Available Micro-Jobs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Live Database KPI Strip */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-10">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl p-5 bg-white border border-sky-200/90 luminous-card flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Active Jobs
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-sky-950 tabular-nums mt-1">
                      {stats.active_jobs}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Briefcase className="w-5 h-5" />
                  </span>
                </div>

                <div className="rounded-xl p-5 bg-white border border-emerald-200/90 luminous-card flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Registered Members
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
                      {stats.total_users}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </span>
                </div>

                <div className="rounded-xl p-5 bg-white border border-cyan-200/90 luminous-card flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Approved Tasks
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-cyan-800 tabular-nums mt-1">
                      {stats.completed_tasks}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </span>
                </div>

                <div className="rounded-xl p-5 bg-white border border-amber-200/90 luminous-card flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Total Payouts
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tabular-nums mt-1">
                      {formatCents(stats.total_payouts_cents)}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-xl bg-amber-200 text-slate-950 flex items-center justify-center shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </span>
                </div>
              </div>
            </section>

            {/* Live Public Micro-Jobs Showcase */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Live Marketplace Opportunities
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                    Featured Micro-Jobs
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Real campaigns funded in escrow. Book a slot, follow the instructions, and earn
                    per verified submission.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('jobs')}
                  className="px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
                >
                  <span>View All Jobs</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {featuredJobs.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredJobs.slice(0, 6).map((job) => {
                    const completedSlots = Math.max(0, job.total_slots - job.remaining_slots);
                    const pct =
                      job.total_slots > 0
                        ? Math.min(100, Math.round((completedSlots / job.total_slots) * 100))
                        : 0;
                    return (
                      <article
                        key={job.id}
                        className="rounded-xl bg-white border border-sky-200/90 p-5 luminous-card flex flex-col justify-between gap-4 hover:border-emerald-300 transition-colors"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <span className="inline-block px-2.5 py-1 rounded-md bg-sky-100 text-sky-900 text-xs font-bold">
                              {job.category}
                            </span>
                            <span className="font-mono text-base font-extrabold text-emerald-700 tabular-nums">
                              {formatCents(job.reward_cents)}
                            </span>
                          </div>

                          <h3 className="font-display text-base font-bold text-slate-950 leading-snug">
                            {job.title}
                          </h3>

                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {job.description}
                          </p>
                        </div>

                        <div className="space-y-3 pt-2 border-t border-sky-100">
                          <div>
                            <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5 tabular-nums">
                              <span>
                                {job.remaining_slots} of {job.total_slots} slots open
                              </span>
                              <span>{job.time_limit_minutes}m limit</span>
                            </div>
                            <div className="h-2 rounded-full bg-sky-100 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[11px] font-semibold text-slate-600">
                              {job.auto_approve ? 'Instant Auto-Approve' : 'Employer Review'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenAuth('register')}
                              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-bold transition-all whitespace-nowrap"
                            >
                              Book &amp; Earn
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl bg-white border border-sky-200 p-8 text-center">
                  <p className="text-sm text-slate-600">
                    No active jobs right now. Sign up to post a campaign or get notified when new
                    tasks arrive.
                  </p>
                </div>
              )}
            </section>

            {/* Dual How It Works (Workers & Employers) */}
            <section className="bg-gradient-to-r from-sky-200/70 via-cyan-100/70 to-emerald-200/60 border-y border-sky-200/80 py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto mb-12">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-900">
                    Simple Two-Sided Workflow
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                    How {siteName} Works
                  </h2>
                  <p className="text-sm text-slate-700 mt-2">
                    Whether you want to earn steady income on micro-tasks or scale digital campaigns
                    with verified human completions, every step is protected.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Worker Flow */}
                  <div className="rounded-2xl bg-white/95 border border-sky-200 p-6 sm:p-7 luminous-card">
                    <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-sky-100">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                          For Freelancers &amp; Workers
                        </span>
                        <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
                          Complete Tasks &amp; Get Paid
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('register')}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
                      >
                        Start Earning
                      </button>
                    </div>

                    <div className="space-y-4">
                      {WORKER_STEPS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.step} className="flex items-start gap-4">
                            <span className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" />
                            </span>
                            <div>
                              <h4 className="text-sm font-bold text-slate-950">
                                {item.step}. {item.title}
                              </h4>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Employer Flow */}
                  <div className="rounded-2xl bg-white/95 border border-sky-200 p-6 sm:p-7 luminous-card">
                    <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-sky-100">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                          For Employers &amp; Clients
                        </span>
                        <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
                          Launch Escrow Campaigns
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('register')}
                        className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                      >
                        Post a Job
                      </button>
                    </div>

                    <div className="space-y-4">
                      {EMPLOYER_STEPS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.step} className="flex items-start gap-4">
                            <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" />
                            </span>
                            <div>
                              <h4 className="text-sm font-bold text-slate-950">
                                {item.step}. {item.title}
                              </h4>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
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

            {/* Job Categories Grid */}
            {categories.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                      Marketplace Coverage
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1">
                      Supported Job Categories
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('how-it-works')}
                    className="text-sm font-bold text-sky-800 hover:text-emerald-700 inline-flex items-center gap-1"
                  >
                    <span>Learn about category pricing</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {categories.slice(0, 12).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleOpenCategoryJobs(cat.name)}
                      className="text-left p-4 rounded-xl bg-white border border-sky-200/90 hover:border-emerald-400 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-100 to-emerald-100 text-sky-800 flex items-center justify-center">
                          <Layers className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 tabular-nums">
                          Min {formatCents(cat.min_price_cents)}
                        </span>
                      </div>
                      <p className="font-display text-sm font-bold text-slate-950 group-hover:text-sky-800">
                        {cat.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Min {cat.min_slots} slots
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Referral & FAQ Preview + Contact CTA */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-12">
              <div className="rounded-2xl p-6 sm:p-10 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Users className="w-4 h-4" />
                    Partner &amp; Referral Rewards
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Earn {referralPercent}% Lifetime Commission on Every Referral
                  </h2>
                  <p className="text-sm text-sky-50/90 max-w-2xl leading-relaxed">
                    Invite friends, creators, and teams with your personal referral link. Whenever
                    they earn from approved tasks, you automatically receive {referralPercent}%
                    bonus commission directly in your wallet.
                  </p>
                </div>
                <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-5 py-3 rounded-lg bg-amber-300 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-sm transition-colors whitespace-nowrap"
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="px-5 py-3 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/30 font-semibold text-sm transition-colors whitespace-nowrap"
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
                      <p className="text-sm text-slate-600 mt-0.5">
                        Quick answers about tasks, escrow verification, and payouts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('faq')}
                      className="text-sm font-bold text-sky-800 hover:text-emerald-700 whitespace-nowrap"
                    >
                      View all FAQs
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {faqs.slice(0, 4).map((faq) => (
                      <div
                        key={faq.id}
                        className="rounded-xl bg-white border border-sky-200/90 p-5 luminous-card"
                      >
                        <h3 className="font-display text-sm font-bold text-slate-950 flex items-start gap-2">
                          <HelpCircle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                          <span>{faq.question}</span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-2 leading-relaxed">{faq.answer}</p>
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
            <div className="rounded-2xl bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 text-white p-6 sm:p-8 shadow-lg">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Live Micro-Jobs Directory
                  </h1>
                  <p className="text-sm text-sky-50/90 mt-1">
                    Browse active escrow-backed tasks. Sign in or register to reserve a slot and
                    submit proof.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-5 py-2.5 rounded-lg bg-amber-300 hover:bg-amber-400 text-slate-950 font-bold text-sm self-start md:self-auto whitespace-nowrap"
                >
                  Create Worker Account
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-sky-200 p-4 sm:p-5 luminous-card space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Search jobs by title, category, or description..."
                  aria-label="Search jobs"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-sky-200 bg-sky-50/40 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    selectedCategory === 'All'
                      ? 'bg-sky-600 text-white'
                      : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
                  }`}
                >
                  All Categories ({featuredJobs.length})
                </button>
                {categoryNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedCategory(name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      selectedCategory === name
                        ? 'bg-emerald-600 text-white'
                        : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            {filteredJobs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredJobs.map((job) => {
                  const done = Math.max(0, job.total_slots - job.remaining_slots);
                  const pct =
                    job.total_slots > 0
                      ? Math.min(100, Math.round((done / job.total_slots) * 100))
                      : 0;
                  return (
                    <article
                      key={job.id}
                      className="rounded-xl bg-white border border-sky-200/90 p-5 luminous-card flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <span className="px-2.5 py-1 rounded-md bg-sky-100 text-sky-900 text-xs font-bold">
                            {job.category}
                          </span>
                          <span className="font-mono text-base font-extrabold text-emerald-700 tabular-nums">
                            {formatCents(job.reward_cents)}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-bold text-slate-950">
                          {job.title}
                        </h2>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {job.description}
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-sky-100">
                        <div>
                          <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5 tabular-nums">
                            <span>
                              {job.remaining_slots}/{job.total_slots} slots open
                            </span>
                            <span>{job.time_limit_minutes} min timer</span>
                          </div>
                          <div className="h-2 rounded-full bg-sky-100 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">
                            {job.auto_approve ? 'Auto-Approved' : 'Manual Review'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenAuth('login')}
                            className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-bold transition-all whitespace-nowrap"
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
              <div className="rounded-xl bg-white border border-sky-200 p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  No jobs match your current search or category filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setJobSearch('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-bold"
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
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Platform Guide
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950">
                How {siteName} Escrow Works
              </h1>
              <p className="text-sm text-slate-600">
                Built to give workers reliable payouts for honest completions and give employers
                measurable, verified task delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="rounded-2xl bg-white border border-sky-200 p-6 sm:p-8 luminous-card space-y-5">
                <h2 className="font-display text-xl font-extrabold text-emerald-800">
                  For Micro-Workers
                </h2>
                <div className="space-y-4">
                  {WORKER_STEPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.step} className="flex items-start gap-4">
                        <span className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-slate-950">
                            {item.step}. {item.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-sky-200 p-6 sm:p-8 luminous-card space-y-5">
                <h2 className="font-display text-xl font-extrabold text-sky-900">
                  For Employers &amp; Campaign Managers
                </h2>
                <div className="space-y-4">
                  {EMPLOYER_STEPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.step} className="flex items-start gap-4">
                        <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-slate-950">
                            {item.step}. {item.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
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
              <div className="rounded-2xl bg-white border border-sky-200 p-6 luminous-card">
                <h2 className="font-display text-lg font-bold text-slate-950 mb-4 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-sky-600" />
                  <span>Supported Deposit Gateways</span>
                </h2>
                <div className="space-y-3">
                  {depositMethods.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{m.name}</p>
                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          Limits: {formatCents(m.min_amount_cents)} –{' '}
                          {formatCents(m.max_amount_cents)}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-white border border-sky-200 text-[11px] font-bold text-sky-800">
                        {m.is_instant ? 'Instant' : 'Manual Verify'}
                      </span>
                    </div>
                  ))}
                  {depositMethods.length === 0 && (
                    <p className="text-xs text-slate-600">
                      Multiple deposit gateways configured in your account dashboard.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-emerald-200 p-6 luminous-card">
                <h2 className="font-display text-lg font-bold text-slate-950 mb-4 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" />
                  <span>Supported Withdrawal Methods</span>
                </h2>
                <div className="space-y-3">
                  {withdrawalMethods.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{m.name}</p>
                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          Min {formatCents(m.min_amount_cents)} · Fee {m.fee_percent}%
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800">
                        Verified Payout
                      </span>
                    </div>
                  ))}
                  {withdrawalMethods.length === 0 && (
                    <p className="text-xs text-slate-600">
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
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Knowledge Base
              </span>
              <h1 className="font-display text-3xl font-extrabold text-slate-950">
                Frequently Asked Questions
              </h1>
              <p className="text-sm text-slate-600">
                Find answers on worker bookings, proof review, escrow balances, and withdrawals.
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQs"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-sky-200 bg-white text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-500/35"
              />
            </div>

            <div className="space-y-3">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-xl bg-white border border-sky-200/90 overflow-hidden luminous-card"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-sky-50/50 transition-colors"
                    >
                      <span className="font-display text-sm font-bold text-slate-950">
                        {faq.question}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-sky-700 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-sky-700 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 pt-1 text-sm text-slate-600 leading-relaxed border-t border-sky-100">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredFaqs.length === 0 && (
                <div className="rounded-xl bg-white border border-sky-200 p-8 text-center text-sm text-slate-600">
                  No FAQ entries matched your search. Still need help?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="text-sky-700 font-bold underline"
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
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Support Desk
                </span>
                <h1 className="font-display text-3xl font-extrabold text-slate-950">
                  Contact {siteName}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Have questions about launching an advertiser campaign, verifying a payment
                  deposit, or resolving a task dispute? Send a message directly to our operations
                  desk.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="rounded-xl bg-white border border-sky-200 p-4 flex items-start gap-3">
                    <Mail className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-slate-950">Direct Admin Queue</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Messages submitted here appear directly inside the platform Admin Complaints
                        &amp; Support inbox.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-emerald-200 p-4 flex items-start gap-3">
                    <MessageSquare className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-slate-950">Registered Member Tickets</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Already have an account? Sign in to track live replies inside Support
                        Messages.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-white border border-sky-200 p-6 sm:p-8 luminous-card">
                <h2 className="font-display text-xl font-bold text-slate-950 mb-4">
                  Send Us a Message
                </h2>

                {contactError && (
                  <div
                    role="alert"
                    className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                  >
                    {contactError}
                  </div>
                )}

                {contactSuccess && (
                  <div
                    role="status"
                    className="mb-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{contactSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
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
                        className="w-full px-3.5 py-2.5 rounded-lg border border-sky-200 bg-sky-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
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
                        className="w-full px-3.5 py-2.5 rounded-lg border border-sky-200 bg-sky-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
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
                      className="w-full px-3.5 py-2.5 rounded-lg border border-sky-200 bg-sky-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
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
                      className="w-full px-3.5 py-2.5 rounded-lg border border-sky-200 bg-sky-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={contactSending}
                    className="w-full py-3 px-5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-all inline-flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>{contactSending ? 'Sending Message...' : 'Send Inquiry'}</span>
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {(page === 'terms' ||
          page === 'privacy' ||
          page === 'refund' ||
          page === 'working-policy') && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <div className="rounded-2xl bg-white border border-sky-200 p-6 sm:p-10 luminous-card space-y-6">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-sky-700">
                <FileText className="w-4 h-4" />
                <span>Platform Governance</span>
              </div>

              {page === 'terms' && (
                <>
                  <h1 className="font-display text-3xl font-extrabold text-slate-950">
                    Terms of Service
                  </h1>
                  <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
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
                      3. <strong>Escrow Protection:</strong> Employer campaign budgets are locked in
                      escrow when a job goes live and released to workers upon task approval.
                    </p>
                  </div>
                </>
              )}

              {page === 'privacy' && (
                <>
                  <h1 className="font-display text-3xl font-extrabold text-slate-950">
                    Privacy Policy
                  </h1>
                  <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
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
                  <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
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
                      credited to the worker&apos;s withdrawal balance, that specific slot payout is
                      final.
                    </p>
                    <p>
                      3. <strong>Deposit Disputes:</strong> If a manual deposit was rejected or
                      entered incorrectly, open a ticket via Support Messages with your transaction
                      reference code.
                    </p>
                  </div>
                </>
              )}

              {page === 'working-policy' && (
                <>
                  <h1 className="font-display text-3xl font-extrabold text-slate-950">
                    Working Policy
                  </h1>
                  <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
                    <p>
                      Our Working Policy protects fair compensation for workers and quality control
                      for advertisers across every category on {siteName}.
                    </p>
                    <p>
                      1. <strong>Slot Booking Timer:</strong> Reserve a job slot only when you are
                      ready to finish within the posted time limit. Unfinished bookings expire or
                      can be cancelled cleanly so other workers may participate.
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

              <div className="pt-4 border-t border-sky-100 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-950 text-xs font-bold"
                >
                  Back to Home
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Contact Support
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer matching globalmicronetwork.com structure */}
      <footer className="bg-slate-950 text-sky-100 border-t border-sky-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              {logoUrl && isSafeHttpUrl(logoUrl) ? (
                <img
                  src={logoUrl}
                  alt={siteName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover border border-sky-700"
                />
              ) : (
                <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center">
                  <Globe className="w-4 h-4" />
                </span>
              )}
              <span className="font-display text-lg font-extrabold text-white">{siteName}</span>
            </div>
            <p className="text-xs text-sky-200/80 leading-relaxed max-w-sm">
              {heroSubtitle}
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-300 font-semibold">
              <Lock className="w-3.5 h-3.5" />
              <span>Escrow Secured Micro-Task Marketplace</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Marketplace
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('jobs')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Browse Jobs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('how-it-works')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('faq')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  F.A.Q
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Contact Support
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">Policies</h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('terms')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('privacy')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('refund')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('working-policy')}
                  className="text-sky-100/85 hover:text-white transition-colors"
                >
                  Working Policy
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">Account</h3>
            <div className="space-y-2 flex flex-col items-start">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="text-xs text-sky-100/85 hover:text-white transition-colors"
              >
                Member Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="text-xs text-sky-100/85 hover:text-white transition-colors"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('admin')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Access</span>
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-sky-900/80 py-4 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-sky-300/80">
            <span>
              &copy; {new Date().getFullYear()} {siteName}. All rights reserved.
            </span>
            <span>Bright Micro-Work &amp; Escrow Network</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
