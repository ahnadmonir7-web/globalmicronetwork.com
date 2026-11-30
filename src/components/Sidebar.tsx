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
  ChevronDown,
  ChevronUp,
  Coins,
  KeyRound,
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
  desktopOpen?: boolean;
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
  desktopOpen = true,
  mobileOpen,
  onCloseMobile,
  siteName,
  logoUrl,
  unreadMessages,
  pendingBookings,
  adminCounts,
}) => {
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const toggleGroup = (label: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };
  const userGroups = [
    {
      label: 'Workspace',
      items: [{ id: 'dashboard' as NavSection, label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      label: 'Earn (Worker)',
      items: [
        { id: 'find-jobs' as NavSection, label: 'Find Micro-Jobs', icon: Briefcase },
        {
          id: 'bookings' as NavSection,
          label: 'Active Bookings',
          icon: Hourglass,
          count: pendingBookings,
        },
        { id: 'completed-tasks' as NavSection, label: 'Completed Tasks', icon: CheckSquare },
      ],
    },
    {
      label: 'Campaigns (Employer)',
      items: [
        { id: 'my-jobs' as NavSection, label: 'My Campaigns', icon: FolderKanban },
        { id: 'new-job' as NavSection, label: 'Launch New Job', icon: PlusSquare },
      ],
    },
    {
      label: 'Wallet & Payouts',
      items: [
        { id: 'deposits' as NavSection, label: 'Deposit History', icon: CreditCard },
        { id: 'new-deposit' as NavSection, label: 'Add Funds', icon: PiggyBank },
        { id: 'withdrawals' as NavSection, label: 'Withdrawal History', icon: Wallet },
        { id: 'withdrawal-balance' as NavSection, label: 'Withdraw Earnings', icon: Banknote },
      ],
    },
    {
      label: 'Network & Help',
      items: [
        { id: 'referrals' as NavSection, label: 'Refer & Earn', icon: Users },
        {
          id: 'support' as NavSection,
          label: 'Support Desk',
          icon: MessageSquare,
          count: unreadMessages,
        },
        { id: 'faq' as NavSection, label: 'Knowledge Base', icon: HelpCircle },
      ],
    },
  ];

  const adminGroups = [
    {
      label: 'Command Center',
      items: [
        { id: 'admin-dashboard' as AdminNavSection, label: 'Admin Overview', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Marketplace Operations',
      items: [
        { id: 'admin-users' as AdminNavSection, label: 'Members & Roles', icon: Users },
        {
          id: 'admin-jobs' as AdminNavSection,
          label: 'Job Moderation',
          icon: Briefcase,
          count: adminCounts?.pendingJobs,
        },
        { id: 'admin-create-job' as AdminNavSection, label: 'Create Official Job', icon: FolderPlus },
        { id: 'admin-categories' as AdminNavSection, label: 'Job Categories', icon: Layers },
        {
          id: 'admin-complaints' as AdminNavSection,
          label: 'Complaints & Desk',
          icon: Flag,
          count: adminCounts?.activeComplaints,
        },
      ],
    },
    {
      label: 'Finance & Gateways',
      items: [
        {
          id: 'admin-deposits' as AdminNavSection,
          label: 'Deposit Queue',
          icon: PiggyBank,
          count: adminCounts?.pendingDeposits,
        },
        {
          id: 'admin-deposit-methods' as AdminNavSection,
          label: 'Deposit Gateways',
          icon: CreditCard,
        },
        {
          id: 'admin-withdrawals' as AdminNavSection,
          label: 'Withdrawal Queue',
          icon: Landmark,
          count: adminCounts?.pendingWithdrawals,
        },
        {
          id: 'admin-withdrawal-methods' as AdminNavSection,
          label: 'Withdrawal Gateways',
          icon: Wallet,
        },
        {
          id: 'admin-currencies' as AdminNavSection,
          label: 'Currencies & BDT',
          icon: Coins,
        },
      ],
    },
    {
      label: 'Platform Control',
      items: [
        { id: 'admin-settings' as AdminNavSection, label: 'Brand & Site Settings', icon: Settings },
        { id: 'admin-account' as AdminNavSection, label: 'Admin Email & Security', icon: KeyRound },
        { id: 'admin-faq' as AdminNavSection, label: 'FAQ Manager', icon: HelpCircle },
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

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {workspaceMode === 'admin'
          ? adminGroups.map((group) => {
              const isCollapsed = Boolean(collapsedGroups[group.label]);
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={!isCollapsed}
                    className="w-full px-3 py-1.5 mb-1.5 flex items-center justify-between text-xs font-bold tracking-wide text-amber-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                  >
                    <span>{group.label}</span>
                    {isCollapsed ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                    )}
                  </button>
                  {!isCollapsed && (
                    <ul className="space-y-1.5">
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
                              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm transition-all whitespace-nowrap ${
                                isActive
                                  ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border-amber-100 font-extrabold shadow-md'
                                  : 'bg-sky-900/25 hover:bg-sky-900/45 text-white border-white/20 font-semibold'
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    isActive ? 'text-slate-950' : 'text-amber-200'
                                  }`}
                                  strokeWidth={2.5}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {typeof item.count === 'number' && item.count > 0 && (
                                <span
                                  className={`font-mono text-xs font-extrabold tabular-nums ml-2 shrink-0 ${
                                    isActive ? 'text-sky-950' : 'text-emerald-200'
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
                  )}
                </div>
              );
            })
          : userGroups.map((group) => {
              const isCollapsed = Boolean(collapsedGroups[group.label]);
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={!isCollapsed}
                    className="w-full px-3 py-1.5 mb-1.5 flex items-center justify-between text-xs font-bold tracking-wide text-amber-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                  >
                    <span>{group.label}</span>
                    {isCollapsed ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                    )}
                  </button>
                  {!isCollapsed && (
                    <ul className="space-y-1.5">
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
                              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm transition-all whitespace-nowrap ${
                                isActive
                                  ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 border-amber-100 font-extrabold shadow-md'
                                  : 'bg-sky-900/25 hover:bg-sky-900/45 text-white border-white/20 font-semibold'
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    isActive ? 'text-slate-950' : 'text-amber-200'
                                  }`}
                                  strokeWidth={2.5}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {typeof item.count === 'number' && item.count > 0 && (
                                <span
                                  className={`font-mono text-xs font-extrabold tabular-nums ml-2 shrink-0 ${
                                    isActive ? 'text-sky-950' : 'text-emerald-200'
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
                  )}
                </div>
              );
            })}
      </nav>
    </div>
  );

  return (
    <>
      {desktopOpen && (
        <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{navContent}</aside>
      )}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace menu"
        >
          <div
            className="fixed inset-0 bg-sky-950/55 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{navContent}</div>
        </div>
      )}
    </>
  );
};
