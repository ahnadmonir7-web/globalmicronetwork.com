import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { AuthView, type AuthMode } from './components/AuthView';
import { GoogleTranslateMount, LanguageSwitcher } from './components/GoogleTranslator';
import { PublicLandingView } from './components/PublicLandingView';
import { Sidebar } from './components/Sidebar';
import { DashboardHome } from './components/DashboardHome';
import { FindJobsView, WorkerBookingsView } from './components/MarketplaceViews';
import { MyJobsView, NewJobView } from './components/EmployerViews';
import {
  DepositsView,
  NewDepositView,
  WithdrawalBalanceView,
  WithdrawalsView,
} from './components/WalletViews';
import { FaqView, ProfileView, ReferralsView, SupportView } from './components/AccountViews';
import {
  AdminCreateJobView,
  AdminDashboardView,
  AdminJobsView,
  AdminUsersView,
} from './components/AdminDashboardViews';
import {
  AdminCategoriesView,
  AdminCurrenciesView,
  AdminPaymentMethodsView,
  AdminTransactionsView,
} from './components/AdminOperationsViews';
import {
  AdminAccountView,
  AdminComplaintsView,
  AdminFaqView,
  AdminSettingsView,
} from './components/AdminSystemViews';
import { apiRequest, formatCents, parseCurrenciesJson, setActiveCurrencyConfig } from './lib/api';
import type {
  AdminNavSection,
  AdminOverviewPayload,
  BootstrapPayload,
  DashboardPayload,
  NavSection,
  UserProfile,
} from './types';

const USER_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  'find-jobs': 'Find Jobs',
  bookings: 'Bookings',
  'completed-tasks': 'Completed Tasks',
  'my-jobs': 'My Jobs',
  'new-job': 'New Job',
  deposits: 'Deposits',
  'new-deposit': 'New Deposit',
  withdrawals: 'Withdrawals',
  'withdrawal-balance': 'Withdrawal Balance',
  referrals: 'Referrals',
  support: 'Support Messages',
  faq: 'Frequently Asked Questions',
  profile: 'Account Settings',
};

const ADMIN_TITLES: Record<AdminNavSection, string> = {
  'admin-dashboard': 'Admin Dashboard',
  'admin-users': 'Manage Users',
  'admin-jobs': 'Manage Jobs',
  'admin-create-job': 'Create Platform Job',
  'admin-complaints': 'Complaints & Support',
  'admin-categories': 'Job Categories',
  'admin-deposits': 'Deposit Approvals',
  'admin-deposit-methods': 'Deposit Methods',
  'admin-withdrawals': 'Withdrawal Approvals',
  'admin-withdrawal-methods': 'Withdrawal Methods',
  'admin-currencies': 'Currencies & Exchange Rates',
  'admin-settings': 'Website & Branding Settings',
  'admin-account': 'Admin Email & Security',
  'admin-faq': 'Manage F.A.Q',
};

const COOKIE_SESSION = '__cookie__';

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/admin';
}

export default function App() {
  const [token, setToken] = useState<string | null>(COOKIE_SESSION);
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewPayload | null>(null);

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isAdminPath(window.location.pathname) : false
  );
  const [referralCodeParam] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('ref')?.trim() || '';
  });

  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>(() =>
    referralCodeParam ? 'auth' : 'landing'
  );
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>(() =>
    referralCodeParam ? 'register' : 'login'
  );
  const [workspaceMode, setWorkspaceMode] = useState<'user' | 'admin'>('user');
  const [activeUserSection, setActiveUserSection] = useState<NavSection>('dashboard');
  const [activeAdminSection, setActiveAdminSection] =
    useState<AdminNavSection>('admin-dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminRoute(isAdminPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigatePath = (nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setIsAdminRoute(isAdminPath(nextPath));
  };

  const fetchBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      const list = parseCurrenciesJson(data.settings?.currencies_json);
      const defCode = data.settings?.default_currency || 'USD';
      setActiveCurrencyConfig(list.find((c) => c.code === defCode && c.is_active) || list[0]);
      setBootstrap(data);
      if (data.settings?.site_name) {
        document.title = `${data.settings.site_name} — ${
          data.settings.tagline || 'Micro-Task Marketplace'
        }`;
      }
    } catch {
      // Keep default fallback state
    }
  }, []);

  const fetchDashboard = useCallback(async (authToken: string) => {
    try {
      const payload = await apiRequest<DashboardPayload>('/api/me', { token: authToken });
      setDashboard(payload);
      if (payload.user.role === 'admin' && isAdminPath(window.location.pathname)) {
        setWorkspaceMode('admin');
      } else if (payload.user.role !== 'admin' && isAdminPath(window.location.pathname)) {
        window.history.replaceState({}, '', '/');
        setIsAdminRoute(false);
        setWorkspaceMode('user');
      }
    } catch {
      setToken(null);
      setDashboard(null);
    }
  }, []);

  const fetchAdminOverview = useCallback(async (authToken: string) => {
    try {
      const data = await apiRequest<AdminOverviewPayload>('/api/admin/overview', {
        token: authToken,
      });
      setAdminOverview(data);
    } catch {
      // Non-admin or expired
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    if (token) {
      fetchDashboard(token);
      if (dashboard?.user.role === 'admin') {
        fetchAdminOverview(token);
      }
    }
  }, [token, dashboard?.user.role, fetchDashboard, fetchAdminOverview]);

  const handleAuthenticated = (newToken: string, user: UserProfile) => {
    setToken(newToken);
    setActiveUserSection('dashboard');
    setActiveAdminSection('admin-dashboard');
    setWorkspaceMode(user.role === 'admin' ? 'admin' : 'user');
    if (user.role !== 'admin' && isAdminRoute) {
      navigatePath('/');
    }
    setDashboard({
      user,
      stats: {
        available_balance_cents: user.available_balance_cents,
        withdrawal_balance_cents: user.withdrawal_balance_cents,
        pending_bookings: 0,
        pending_tasks: 0,
        completed_tasks: 0,
        active_jobs: 0,
        pending_withdrawals: 0,
        unread_messages: 0,
      },
      announcements: [],
      recent_activity: [],
    });
  };

  const handleSignOut = () => {
    const wasAdminPortal = isAdminRoute || workspaceMode === 'admin';
    void apiRequest('/api/auth/logout', { method: 'POST', token }).catch(() => undefined);
    setToken(null);
    setDashboard(null);
    setAdminOverview(null);
    setWorkspaceMode('user');
    setActiveUserSection('dashboard');
    setUnauthView('landing');
    if (wasAdminPortal && !isAdminRoute) {
      navigatePath('/');
    }
  };

  const renderAppContent = () => {
    if (token && !dashboard) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-sky-200 via-cyan-100 to-emerald-100 flex items-center justify-center p-6">
          <div className="px-6 py-4 rounded-xl bg-white/90 border border-sky-200 shadow-lg text-sm font-semibold text-sky-950">
            Loading workspace...
          </div>
        </div>
      );
    }

    if (!token || !dashboard) {
      if (isAdminRoute) {
        return (
          <AuthView
            key="admin-portal"
            portal="admin"
            bootstrap={bootstrap}
            onBackToHome={() => {
              navigatePath('/');
              setUnauthView('landing');
            }}
            onAuthenticated={handleAuthenticated}
            onRefreshBootstrap={fetchBootstrap}
          />
        );
      }

      if (unauthView === 'landing') {
        return (
          <PublicLandingView
            bootstrap={bootstrap}
            onOpenAuth={(mode) => {
              setAuthInitialMode(mode);
              setUnauthView('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        );
      }

      return (
        <AuthView
          key={`user-${authInitialMode}`}
          portal="user"
          bootstrap={bootstrap}
          initialMode={authInitialMode}
          initialReferrer={referralCodeParam}
          onBackToHome={() => setUnauthView('landing')}
          onAuthenticated={handleAuthenticated}
          onRefreshBootstrap={fetchBootstrap}
        />
      );
    }

  const refreshAll = () => {
    if (token) {
      fetchDashboard(token);
      fetchBootstrap();
      if (dashboard.user.role === 'admin') {
        fetchAdminOverview(token);
      }
    }
  };

  const currenciesList = parseCurrenciesJson(bootstrap?.settings?.currencies_json);
  const defaultCurrencyCode = bootstrap?.settings?.default_currency || 'USD';
  setActiveCurrencyConfig(
    currenciesList.find((c) => c.code === defaultCurrencyCode && c.is_active) || currenciesList[0]
  );

  const siteName = bootstrap?.settings?.site_name || 'globalmicronetwork.com';
  const logoUrl = bootstrap?.settings?.logo_url || '';
  const maintenanceMode = bootstrap?.settings?.maintenance_mode === '1';
  const maintenanceMessage =
    bootstrap?.settings?.maintenance_message ||
    'Scheduled maintenance is underway. Please check back shortly.';
  const canAccessAdmin = dashboard.user.role === 'admin';
  const currentTitle =
    workspaceMode === 'admin'
      ? ADMIN_TITLES[activeAdminSection]
      : USER_TITLES[activeUserSection];

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-100 via-cyan-50 to-emerald-100/70 flex">
      <Sidebar
        workspaceMode={workspaceMode}
        onSwitchWorkspace={(mode) => setWorkspaceMode(mode)}
        canAccessAdmin={canAccessAdmin}
        activeUserSection={activeUserSection}
        activeAdminSection={activeAdminSection}
        onSelectUser={setActiveUserSection}
        onSelectAdmin={setActiveAdminSection}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        siteName={siteName}
        logoUrl={logoUrl}
        unreadMessages={dashboard.stats.unread_messages}
        pendingBookings={dashboard.stats.pending_bookings}
        adminCounts={
          adminOverview
            ? {
                pendingJobs: adminOverview.kpis.pending_jobs,
                activeComplaints: adminOverview.kpis.active_complaints,
                pendingDeposits: adminOverview.kpis.pending_deposits,
                pendingWithdrawals: adminOverview.kpis.pending_withdrawals,
              }
            : undefined
        }
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sm:h-16 bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 text-white border-b-2 border-sky-300/70 shadow-[0_8px_24px_rgba(14,165,233,0.28)] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[40px] px-2.5 py-2 text-white bg-sky-900/40 hover:bg-sky-900/65 border border-sky-200/50 rounded-xl transition-colors inline-flex items-center gap-1.5 text-xs font-bold shrink-0"
            >
              <Menu className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              aria-label={desktopSidebarOpen ? 'Hide sidebar menu' : 'Show sidebar menu'}
              title={desktopSidebarOpen ? 'Hide sidebar menu' : 'Show sidebar menu'}
              className="hidden lg:inline-flex min-h-[38px] p-2 text-white bg-sky-900/35 hover:bg-sky-900/60 border border-sky-200/45 rounded-xl transition-colors shrink-0"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
              )}
            </button>
            <h1 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            {canAccessAdmin && (
              <button
                type="button"
                onClick={() =>
                  setWorkspaceMode((prev) => (prev === 'admin' ? 'user' : 'admin'))
                }
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 rounded-xl border border-amber-100 shadow-xs transition-all whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-slate-950" strokeWidth={2.5} />
                {workspaceMode === 'admin' ? (
                  <span key="to-user">Switch to Marketplace</span>
                ) : (
                  <span key="to-admin">Open Admin Console</span>
                )}
              </button>
            )}

            <div className="hidden sm:flex items-center gap-3 text-xs text-sky-100 pr-3 border-r border-sky-300/40">
              <span>
                Escrow{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatCents(dashboard.stats.available_balance_cents)}
                </strong>
              </span>
              <span>
                Earned{' '}
                <strong className="font-mono tabular-nums text-amber-300">
                  {formatCents(dashboard.stats.withdrawal_balance_cents)}
                </strong>
              </span>
            </div>

            <LanguageSwitcher variant="header" />

            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('user');
                setActiveUserSection('profile');
              }}
              aria-label="Account Settings"
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-sky-900/35 hover:bg-sky-900/55 border border-sky-200/40 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
            >
              <UserIcon className="w-4 h-4 text-amber-300" strokeWidth={2.5} />
              <span className="hidden sm:inline notranslate">{dashboard.user.username}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 border border-amber-100 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-5">
          {/* Compact Mobile Quick Wallet & Jump Bar (Non-sticky, < 640px) */}
          <div className="sm:hidden rounded-2xl bg-gradient-to-r from-sky-100 via-cyan-50 to-emerald-100 border-2 border-sky-300/80 p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
            <div className="flex items-center gap-3 text-xs">
              <div>
                <span className="text-sky-800 font-semibold block text-[10px]">Escrow</span>
                <strong className="font-mono tabular-nums text-sky-950 font-extrabold">
                  {formatCents(dashboard.stats.available_balance_cents)}
                </strong>
              </div>
              <div className="h-6 w-px bg-sky-300/80" />
              <div>
                <span className="text-emerald-800 font-semibold block text-[10px]">Earned</span>
                <strong className="font-mono tabular-nums text-emerald-800 font-extrabold">
                  {formatCents(dashboard.stats.withdrawal_balance_cents)}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('find-jobs');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Briefcase className="w-3 h-3 text-amber-300" strokeWidth={2.5} />
                <span>Jobs</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('withdrawal-balance');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Wallet className="w-3 h-3 text-amber-200" strokeWidth={2.5} />
                <span>Wallet</span>
              </button>
              {canAccessAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    setWorkspaceMode((prev) => (prev === 'admin' ? 'user' : 'admin'))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-amber-300 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1"
                >
                  <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
                  {workspaceMode === 'admin' ? (
                    <span key="mob-user">User</span>
                  ) : (
                    <span key="mob-admin">Admin</span>
                  )}
                </button>
              )}
            </div>
          </div>

          {maintenanceMode && (
            <div className="px-4 py-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
              <span>
                {canAccessAdmin
                  ? `Maintenance Banner Enabled (visible to members): ${maintenanceMessage}`
                  : maintenanceMessage}
              </span>
            </div>
          )}

          <div className="flex-1">
          {workspaceMode === 'admin' && canAccessAdmin ? (
            <>
              {activeAdminSection === 'admin-dashboard' && (
                <AdminDashboardView
                  token={token}
                  overview={adminOverview}
                  onRefresh={refreshAll}
                  onNavigate={setActiveAdminSection}
                />
              )}
              {activeAdminSection === 'admin-users' && <AdminUsersView token={token} />}
              {activeAdminSection === 'admin-jobs' && (
                <AdminJobsView
                  token={token}
                  onRefreshOverview={refreshAll}
                  onNavigate={setActiveAdminSection}
                />
              )}
              {activeAdminSection === 'admin-create-job' && (
                <AdminCreateJobView
                  token={token}
                  categories={bootstrap?.categories || []}
                  onCreated={() => {
                    refreshAll();
                    setActiveAdminSection('admin-jobs');
                  }}
                />
              )}
              {activeAdminSection === 'admin-complaints' && (
                <AdminComplaintsView token={token} onRefreshOverview={refreshAll} />
              )}
              {activeAdminSection === 'admin-categories' && (
                <AdminCategoriesView token={token} onChanged={fetchBootstrap} />
              )}
              {activeAdminSection === 'admin-deposits' && (
                <AdminTransactionsView
                  token={token}
                  kind="deposit"
                  onRefreshOverview={refreshAll}
                />
              )}
              {activeAdminSection === 'admin-deposit-methods' && (
                <AdminPaymentMethodsView
                  token={token}
                  kind="deposit"
                  currencies={currenciesList}
                  onChanged={fetchBootstrap}
                />
              )}
              {activeAdminSection === 'admin-withdrawals' && (
                <AdminTransactionsView
                  token={token}
                  kind="withdrawal"
                  onRefreshOverview={refreshAll}
                />
              )}
              {activeAdminSection === 'admin-withdrawal-methods' && (
                <AdminPaymentMethodsView
                  token={token}
                  kind="withdrawal"
                  currencies={currenciesList}
                  onChanged={fetchBootstrap}
                />
              )}
              {activeAdminSection === 'admin-currencies' && (
                <AdminCurrenciesView
                  token={token}
                  initialCurrencies={currenciesList}
                  defaultCurrency={defaultCurrencyCode}
                  onSaved={fetchBootstrap}
                />
              )}
              {activeAdminSection === 'admin-settings' && bootstrap && (
                <AdminSettingsView
                  token={token}
                  initialSettings={bootstrap.settings}
                  currencies={currenciesList}
                  onSaved={fetchBootstrap}
                  onOpenCurrencies={() => setActiveAdminSection('admin-currencies')}
                />
              )}
              {activeAdminSection === 'admin-account' && (
                <AdminAccountView
                  token={token}
                  user={dashboard.user}
                  onUserUpdated={(updatedUser, newToken) => {
                    if (newToken) setToken(newToken);
                    setDashboard((prev) => (prev ? { ...prev, user: updatedUser } : prev));
                  }}
                />
              )}
              {activeAdminSection === 'admin-faq' && (
                <AdminFaqView token={token} onChanged={fetchBootstrap} />
              )}
            </>
          ) : (
            <>
              {activeUserSection === 'dashboard' && (
                <DashboardHome
                  stats={dashboard.stats}
                  announcements={dashboard.announcements}
                  recentActivity={dashboard.recent_activity}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'find-jobs' && (
                <FindJobsView
                  token={token}
                  currentUserId={dashboard.user.id}
                  categories={bootstrap?.categories || []}
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'bookings' && (
                <WorkerBookingsView
                  token={token}
                  mode="active"
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'completed-tasks' && (
                <WorkerBookingsView
                  token={token}
                  mode="completed"
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'my-jobs' && (
                <MyJobsView
                  token={token}
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'new-job' && (
                <NewJobView
                  token={token}
                  availableBalanceCents={dashboard.stats.available_balance_cents}
                  categories={bootstrap?.categories || []}
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'deposits' && (
                <DepositsView token={token} onNavigate={setActiveUserSection} />
              )}
              {activeUserSection === 'new-deposit' && (
                <NewDepositView
                  token={token}
                  availableBalanceCents={dashboard.stats.available_balance_cents}
                  methods={bootstrap?.payment_methods || []}
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'withdrawals' && (
                <WithdrawalsView token={token} onNavigate={setActiveUserSection} />
              )}
              {activeUserSection === 'withdrawal-balance' && (
                <WithdrawalBalanceView
                  token={token}
                  withdrawalBalanceCents={dashboard.stats.withdrawal_balance_cents}
                  availableBalanceCents={dashboard.stats.available_balance_cents}
                  methods={bootstrap?.payment_methods || []}
                  onRefreshDashboard={refreshAll}
                  onNavigate={setActiveUserSection}
                />
              )}
              {activeUserSection === 'referrals' && <ReferralsView token={token} />}
              {activeUserSection === 'support' && (
                <SupportView token={token} onRefreshDashboard={refreshAll} />
              )}
              {activeUserSection === 'faq' && <FaqView faqs={bootstrap?.faqs || []} />}
              {activeUserSection === 'profile' && (
                <ProfileView
                  token={token}
                  user={dashboard.user}
                  onUserUpdated={(updatedUser) =>
                    setDashboard((prev) => (prev ? { ...prev, user: updatedUser } : prev))
                  }
                />
              )}
            </>
          )}
          </div>

          <footer className="pt-4 border-t border-sky-300/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-sky-950/80">
            <span className="font-semibold">
              &copy; {new Date().getFullYear()} <span className="notranslate">{siteName}</span>
            </span>
            <div className="flex flex-wrap items-center justify-center gap-3 font-bold">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('dashboard');
                }}
                className="text-sky-900 hover:text-sky-700"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('find-jobs');
                }}
                className="text-sky-900 hover:text-sky-700"
              >
                Find Jobs
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('support');
                }}
                className="text-sky-900 hover:text-sky-700"
              >
                Support Desk
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('user');
                  setActiveUserSection('faq');
                }}
                className="text-sky-900 hover:text-sky-700"
              >
                F.A.Q
              </button>
            </div>
          </footer>
        </main>
      </div>
    </div>
    );
  };

  return (
    <>
      <GoogleTranslateMount />
      {renderAppContent()}
    </>
  );
}
