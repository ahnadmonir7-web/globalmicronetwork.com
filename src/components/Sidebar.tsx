import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Hourglass,
  CheckSquare,
  FolderKanban,
  PlusSquare,
  CreditCard,
  PiggyBank,
  Wallet,
  Banknote,
  Users,
  MessageSquare,
  HelpCircle,
  X,
  Flag,
  FolderPlus,
  Layers,
  Settings,
  ShieldCheck,
  Landmark,
} from 'lucide-react';
import type { AdminNavSection, NavSection } from '../types';

interface SidebarProps {
  workspaceMode: 'user' | 'admin';
  onSwitchWorkspace?: (mode: 'user' | 'admin') => void;
  canAccessAdmin: boolean;
  activeUserSection: NavSection;
  activeAdminSection: AdminNavSection;
  onSelectUser: (section: NavSection) => void;
  onSelectAdmin: (section: AdminNavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  siteName: string;
  logoUrl: string;
  unreadMessages: number;
  pendingBookings: number;
  adminCounts?: {
    pendingJobs: number;
    activeComplaints: number;
    pendingDeposits: number;
    pendingWithdrawals: number;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  workspaceMode,
  onSwitchWorkspace,
  canAccessAdmin,
  activeUserSection,
  activeAdminSection,
  onSelectUser,
  onSelectAdmin,
  mobileOpen,
  onCloseMobile,
  siteName,
  logoUrl,
  unreadMessages,
  pendingBookings,
  adminCounts,
}) => {
  const userGroups = [
    {
      label: 'MainMenu',
      items: [
        { id: 'dashboard' as NavSection, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'find-jobs' as NavSection, label: 'Find Jobs', icon: Briefcase },
        { id: 'bookings' as NavSection, label: 'Bookings', icon: Hourglass, count: pendingBookings },
        { id: 'completed-tasks' as NavSection, label: 'Completed Tasks', icon: CheckSquare },
        { id: 'my-jobs' as NavSection, label: 'My Jobs', icon: FolderKanban },
        { id: 'new-job' as NavSection, label: 'New Job', icon: PlusSquare },
        { id: 'deposits' as NavSection, label: 'Deposits', icon: CreditCard },
        { id: 'new-deposit' as NavSection, label: 'New Deposit', icon: PiggyBank },
        { id: 'withdrawals' as NavSection, label: 'Withdrawals', icon: Wallet },
        { id: 'withdrawal-balance' as NavSection, label: 'Withdrawal Balance', icon: Banknote },
        { id: 'referrals' as NavSection, label: 'Referrals', icon: Users },
        {
          id: 'support' as NavSection,
          label: 'Support Messages',
          icon: MessageSquare,
          count: unreadMessages,
        },
        { id: 'faq' as NavSection, label: 'F.A.Q', icon: HelpCircle },
      ],
    },
  ];

  const adminGroups = [
    {
      label: 'MainMenu',
      items: [
        { id: 'admin-dashboard' as AdminNavSection, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'admin-users' as AdminNavSection, label: 'Users', icon: Users },
        {
          id: 'admin-jobs' as AdminNavSection,
          label: 'Jobs',
          icon: Briefcase,
          count: adminCounts?.pendingJobs,
        },
        { id: 'admin-create-job' as AdminNavSection, label: 'Create Job', icon: FolderPlus },
        {
          id: 'admin-complaints' as AdminNavSection,
          label: 'Complaints',
          icon: Flag,
          count: adminCounts?.activeComplaints,
        },
        { id: 'admin-categories' as AdminNavSection, label: 'Categories', icon: Layers },
        {
          id: 'admin-deposits' as AdminNavSection,
          label: 'Deposits',
          icon: PiggyBank,
          count: adminCounts?.pendingDeposits,
        },
        { id: 'admin-deposit-methods' as AdminNavSection, label: 'Deposit Methods', icon: CreditCard },
        {
          id: 'admin-withdrawals' as AdminNavSection,
          label: 'Withdrawals',
          icon: Landmark,
          count: adminCounts?.pendingWithdrawals,
        },
        { id: 'admin-withdrawal-methods' as AdminNavSection, label: 'Withdrawal Methods', icon: Wallet },
        { id: 'admin-settings' as AdminNavSection, label: 'Settings', icon: Settings },
        { id: 'admin-faq' as AdminNavSection, label: 'F.A.Q', icon: HelpCircle },
      ],
    },
  ];

  const navContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-sky-600 via-cyan-600 to-emerald-600 text-white border-r border-sky-300/40 shadow-[6px_0_30px_rgba(14,165,233,0.18)]">
      <div className="h-16 px-5 flex items-center justify-between bg-white/10 border-b border-white/20 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (workspaceMode === 'admin') onSelectAdmin('admin-dashboard');
            else onSelectUser('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={siteName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-white/50 shadow-xs shrink-0"
            />
          ) : null}
          <span className="font-display text-lg font-bold tracking-tight text-white truncate">
            {siteName}
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-white/80 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {canAccessAdmin && onSwitchWorkspace && (
        <div className="px-3 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-sky-900/25 border border-white/25 rounded-lg">
            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('user');
                onCloseMobile();
              }}
              className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                workspaceMode === 'user'
                  ? 'bg-white text-sky-900 shadow-xs'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('admin');
                onCloseMobile();
              }}
              className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-all inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                workspaceMode === 'admin'
                  ? 'bg-amber-300 text-slate-950 shadow-xs'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {workspaceMode === 'admin'
          ? adminGroups.map((group) => (
              <div key={group.label}>
                <div className="px-3 mb-2 text-xs font-semibold tracking-wide text-amber-200">
                  {group.label}
                </div>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeAdminSection === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAdmin(item.id);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                            isActive
                              ? 'bg-white text-sky-950 font-semibold shadow-sm'
                              : 'text-white/95 hover:bg-white/15 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-emerald-600' : 'text-amber-200'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && item.count > 0 && (
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ml-2 shrink-0 ${
                                isActive ? 'text-amber-700' : 'text-amber-200'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          : userGroups.map((group) => (
              <div key={group.label}>
                <div className="px-3 mb-2 text-xs font-semibold tracking-wide text-amber-200">
                  {group.label}
                </div>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeUserSection === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectUser(item.id);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                            isActive
                              ? 'bg-white text-sky-950 font-semibold shadow-sm'
                              : 'text-white/95 hover:bg-white/15 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-emerald-600' : 'text-amber-200'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && item.count > 0 && (
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ml-2 shrink-0 ${
                                isActive ? 'text-amber-700' : 'text-amber-200'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-sky-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[85vw] h-full z-10">{navContent}</div>
        </div>
      )}
    </>
  );
};
