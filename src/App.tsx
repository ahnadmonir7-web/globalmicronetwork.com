import { useCallback, useEffect, useState } from 'react';
import { LogOut, Menu, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AuthView, type AuthMode } from './components/AuthView';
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
  AdminPaymentMethodsView,
  AdminTransactionsView,
} from './components/AdminOperationsViews';
import {
  AdminComplaintsView,
  AdminFaqView,
  AdminSettingsView,
} from './components/AdminSystemViews';
import { apiRequest, formatCents } from './lib/api';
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
  'admin-settings': 'Website & Branding Settings',
  'admin-faq': 'Manage F.A.Q',
};

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewPayload | null>(null);

  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>('login');
  const [workspaceMode, setWorkspaceMode] = useState<'user' | 'admin'>('user');
  const [activeUserSection, setActiveUserSection] = useState<NavSection>('dashboard');
  const [activeAdminSection, setActiveAdminSection] =
    useState<AdminNavSection>('admin-dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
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
    setToken(null);
    setDashboard(null);
    setAdminOverview(null);
    setWorkspaceMode('user');
    setActiveUserSection('dashboard');
    setUnauthView('landing');
  };

  if (!token || !dashboard) {
    if (unauthView === 'landing') {
      return (
        <PublicLandingView
          bootstrap={bootstrap}
          onOpenAuth={(mode) => {
            setAuthInitialMode(mode);
            setUnauthView('auth');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAuthenticated={handleAuthenticated}
        />
      );
    }

    return (
      <AuthView
        key={authInitialMode}
        bootstrap={bootstrap}
        initialMode={authInitialMode}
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

  const siteName = bootstrap?.settings?.site_name || 'globalmicronetwork.com';
  const logoUrl = bootstrap?.settings?.logo_url || '';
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
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-sky-200/90 shadow-[0_4px_20px_rgba(14,165,233,0.08)] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-sky-700 hover:text-sky-950 hover:bg-sky-100 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-bold text-sky-950 truncate">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {canAccessAdmin && (
              <button
                type="button"
                onClick={() =>
                  setWorkspaceMode((prev) => (prev === 'admin' ? 'user' : 'admin'))
                }
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 rounded-lg shadow-xs transition-all whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-slate-950" />
                <span>
                  {workspaceMode === 'admin' ? 'Switch to Marketplace' : 'Open Admin Console'}
                </span>
              </button>
            )}

            <div className="hidden sm:flex items-center gap-4 text-xs text-slate-600 pr-4 border-r border-sky-200">
              <span>
                Escrow{' '}
                <strong className="font-mono tabular-nums text-sky-900">
                  {formatCents(dashboard.stats.available_balance_cents)}
                </strong>
              </span>
              <span>
                Earned{' '}
                <strong className="font-mono tabular-nums text-emerald-700">
                  {formatCents(dashboard.stats.withdrawal_balance_cents)}
                </strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('user');
                setActiveUserSection('profile');
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-900 hover:text-emerald-700 whitespace-nowrap"
            >
              <UserIcon className="w-4 h-4 text-sky-600" />
              <span className="hidden sm:inline">{dashboard.user.username}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:text-sky-950 bg-sky-100/80 hover:bg-sky-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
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
                  onChanged={fetchBootstrap}
                />
              )}
              {activeAdminSection === 'admin-settings' && bootstrap && (
                <AdminSettingsView
                  token={token}
                  initialSettings={bootstrap.settings}
                  onSaved={fetchBootstrap}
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
        </main>
      </div>
    </div>
  );
}
