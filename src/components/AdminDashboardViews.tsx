import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Coins,
  CreditCard,
  Download,
  Flag,
  KeyRound,
  Landmark,
  Pencil,
  PiggyBank,
  RefreshCw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest, downloadCsv, formatCents, formatShortDate } from '../lib/api';
import type {
  AdminNavSection,
  AdminOverviewPayload,
  AdminUserItem,
  CategoryItem,
  JobItem,
  PasswordResetRequestItem,
} from '../types';
import { StatusText } from './DashboardHome';

interface AdminDashboardViewProps {
  token: string;
  overview: AdminOverviewPayload | null;
  onRefresh: () => void;
  onNavigate: (section: AdminNavSection) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  token,
  overview,
  onRefresh,
  onNavigate,
}) => {
  const [noticeActive, setNoticeActive] = useState(true);
  const [noticeTitle, setNoticeTitle] = useState('Platform Notice');
  const [noticeBody, setNoticeBody] = useState('');
  const [savingNotice, setSavingNotice] = useState(false);
  const [noticeSaved, setNoticeSaved] = useState<string | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [nowLabel, setNowLabel] = useState(() =>
    new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())
  );

  useEffect(() => {
    if (overview?.announcement) {
      setNoticeActive(overview.announcement.is_active !== 0);
      setNoticeTitle(overview.announcement.title || 'Platform Notice');
      setNoticeBody(overview.announcement.body || '');
    }
  }, [overview]);

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotice(true);
    setNoticeSaved(null);
    setNoticeError(null);
    try {
      await apiRequest('/api/admin/announcement', {
        method: 'PUT',
        token,
        body: {
          title: noticeTitle,
          body: noticeBody,
          is_active: noticeActive,
        },
      });
      setNoticeSaved('Announcement updated for all users.');
      onRefresh();
    } catch (err) {
      setNoticeError(err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setSavingNotice(false);
    }
  };

  const kpis = [
    {
      label: 'Pending Jobs',
      value: String(overview?.kpis.pending_jobs ?? 0),
      icon: Briefcase,
      tileStyle:
        'bg-gradient-to-br from-emerald-500 to-green-600 text-white hover:brightness-105',
      iconColor: 'text-emerald-950/20',
      target: 'admin-jobs' as AdminNavSection,
    },
    {
      label: 'Active Complaints',
      value: String(overview?.kpis.active_complaints ?? 0),
      icon: Flag,
      tileStyle:
        'bg-gradient-to-br from-sky-600 to-blue-700 text-white hover:brightness-105',
      iconColor: 'text-sky-950/25',
      target: 'admin-complaints' as AdminNavSection,
    },
    {
      label: 'Pending Deposits',
      value: String(overview?.kpis.pending_deposits ?? 0),
      icon: PiggyBank,
      tileStyle:
        'bg-gradient-to-br from-amber-300 via-yellow-300 to-amber-400 text-slate-950 hover:brightness-105',
      iconColor: 'text-amber-950/15',
      target: 'admin-deposits' as AdminNavSection,
    },
    {
      label: 'Pending Withdrawals',
      value: String(overview?.kpis.pending_withdrawals ?? 0),
      icon: Landmark,
      tileStyle:
        'bg-gradient-to-br from-rose-500 to-red-600 text-white hover:brightness-105',
      iconColor: 'text-rose-950/20',
      target: 'admin-withdrawals' as AdminNavSection,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Panel matching reference Admin Dashboard screenshot */}
      <section className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-sky-600 px-6 py-3.5 flex items-center justify-between gap-4 text-white">
          <span className="font-mono text-xs sm:text-sm font-medium">{nowLabel}</span>
          <button
            type="button"
            onClick={() => {
              setNowLabel(
                new Intl.DateTimeFormat('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }).format(new Date())
              );
              onRefresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-300 hover:bg-amber-400 rounded-lg shadow-xs transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => onNavigate(kpi.target)}
                  className={`relative overflow-hidden text-left rounded-xl p-5 transition-all luminous-tile group ${kpi.tileStyle}`}
                >
                  <Icon
                    aria-hidden="true"
                    className={`w-20 h-20 absolute -right-2 top-1/2 -translate-y-1/2 transition-transform duration-200 group-hover:scale-105 ${kpi.iconColor}`}
                  />
                  <div className="relative z-10">
                    <div className="font-mono text-3xl font-bold tabular-nums">{kpi.value}</div>
                    <div className="text-sm font-medium mt-2 opacity-95">{kpi.label}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Treasury Summary */}
      <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-white rounded-xl p-5 sm:p-6 luminous-tile grid grid-cols-2 lg:grid-cols-4 gap-6">
        <div>
          <div className="text-xs font-semibold text-sky-100">Registered Users</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">
            {overview?.kpis.total_users ?? 0}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-sky-100">Escrow Held</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-white mt-1">
            {formatCents(overview?.kpis.total_escrow_cents ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-emerald-100">Settled Payouts</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-amber-200 mt-1">
            {formatCents(overview?.kpis.total_payouts_cents ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-amber-100">Platform Fees</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-amber-200 mt-1">
            {formatCents(overview?.kpis.total_fees_cents ?? 0)}
          </div>
        </div>
      </div>

      {/* Quick Admin Shortcuts */}
      <div className="bg-white border border-sky-200 rounded-xl p-5 luminous-card">
        <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
          Quick Admin Controls
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {(
            [
              { id: 'admin-currencies', label: 'Currencies & BDT', icon: Coins },
              { id: 'admin-deposit-methods', label: 'Deposit Gateways', icon: CreditCard },
              { id: 'admin-withdrawal-methods', label: 'Payout Gateways', icon: Landmark },
              { id: 'admin-users', label: 'Add Admin / Users', icon: UserPlus },
              { id: 'admin-account', label: 'Admin Email & Pass', icon: KeyRound },
              { id: 'admin-settings', label: 'Site & Maintenance', icon: Settings },
            ] as { id: AdminNavSection; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="p-3 rounded-lg bg-sky-50/70 hover:bg-sky-100 border border-sky-200 text-left transition-colors flex items-center gap-2"
              >
                <Icon className="w-4 h-4 text-sky-700 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Announcement Editor matching reference screenshot */}
      <form
        onSubmit={handleSaveAnnouncement}
        className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card"
      >
        <div className="bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 px-6 py-3.5 text-white flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold">Announcement</h2>
          <span className="text-xs font-medium text-amber-200">
            {noticeActive ? 'Visible to users' : 'Hidden'}
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">Active :</span>
            <button
              type="button"
              role="switch"
              aria-checked={noticeActive}
              aria-label="Toggle announcement visibility"
              onClick={() => setNoticeActive((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                noticeActive ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  noticeActive ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {noticeError && (
            <div className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {noticeError}
            </div>
          )}
          {noticeSaved && (
            <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {noticeSaved}
            </div>
          )}

          <div>
            <label htmlFor="ann-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Banner Heading :
            </label>
            <input
              id="ann-title"
              type="text"
              required
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
            />
          </div>

          <div>
            <label htmlFor="ann-body" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Message :
            </label>
            <textarea
              id="ann-body"
              rows={4}
              required
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingNotice}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              {savingNotice ? 'Saving...' : 'Publish Announcement'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export const AdminUsersView: React.FC<{ token: string }> = ({ token }) => {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequestItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [deltaAvailable, setDeltaAvailable] = useState('0');
  const [deltaWithdrawal, setDeltaWithdrawal] = useState('0');
  const [profileTarget, setProfileTarget] = useState<AdminUserItem | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCountry, setNewCountry] = useState('Bangladesh');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [newInitialBalance, setNewInitialBalance] = useState('0');
  const [creatingUser, setCreatingUser] = useState(false);
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    username: string;
    email: string;
  } | null>(null);
  const [newUserPassword, setNewUserPassword] = useState('');
  const [savingReset, setSavingReset] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const loadResetRequests = async () => {
    try {
      const res = await apiRequest<{ requests: PasswordResetRequestItem[] }>(
        '/api/admin/password-resets',
        { token }
      );
      setResetRequests(res.requests);
    } catch {
      // ignore optional panel fetch error
    }
  };

  const loadUsers = async (query = search) => {
    setLoading(true);
    try {
      const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      const res = await apiRequest<{ users: AdminUserItem[] }>(`/api/admin/users${qs}`, { token });
      setUsers(res.users);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load user directory.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers('');
    loadResetRequests();
  }, []);

  const toggleSuspend = async (u: AdminUserItem) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        token,
        body: { is_suspended: u.is_suspended !== 1 },
      });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update user.',
      });
    }
  };

  const toggleRole = async (u: AdminUserItem) => {
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        token,
        body: { role: u.role === 'admin' ? 'user' : 'admin' },
      });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update role.',
      });
    }
  };

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        token,
        body: {
          adjust_available_cents: Math.round(Number(deltaAvailable || 0) * 100),
          adjust_withdrawal_cents: Math.round(Number(deltaWithdrawal || 0) * 100),
        },
      });
      setEditingUser(null);
      setDeltaAvailable('0');
      setDeltaWithdrawal('0');
      setFeedback({ type: 'ok', text: `Updated balances for @${editingUser.username}.` });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to adjust user balance.',
      });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setFeedback(null);
    setSavingReset(true);
    try {
      await apiRequest(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        token,
        body: { new_password: newUserPassword },
      });
      setFeedback({
        type: 'ok',
        text: `Password updated for @${resetTarget.username}. Share the new password securely with the user.`,
      });
      setResetTarget(null);
      setNewUserPassword('');
      await loadResetRequests();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to reset user password.',
      });
    } finally {
      setSavingReset(false);
    }
  };

  const dismissResetRequest = async (reqId: string) => {
    try {
      await apiRequest(`/api/admin/password-resets/${reqId}`, { method: 'DELETE', token });
      await loadResetRequests();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to dismiss reset request.',
      });
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreatingUser(true);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        token,
        body: {
          full_name: newFullName,
          username: newUsername,
          email: newEmail,
          password: newAccountPassword,
          country: newCountry,
          role: newRole,
          available_balance_cents: Math.round(Number(newInitialBalance || 0) * 100),
        },
      });
      setCreateOpen(false);
      setNewFullName('');
      setNewUsername('');
      setNewEmail('');
      setNewAccountPassword('');
      setNewInitialBalance('0');
      setFeedback({ type: 'ok', text: `Created ${newRole} account @${newUsername}.` });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create user.',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileTarget) return;
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/users/${profileTarget.id}`, {
        method: 'PATCH',
        token,
        body: {
          full_name: editFullName,
          email: editEmail,
          country: editCountry,
        },
      });
      setProfileTarget(null);
      setFeedback({ type: 'ok', text: `Updated profile details for @${profileTarget.username}.` });
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update member profile.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {resetRequests.length > 0 && (
        <div className="bg-white border border-amber-300 rounded-xl overflow-hidden luminous-card">
          <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-6 py-3 flex items-center justify-between text-slate-950">
            <h3 className="font-display text-sm font-bold">
              Pending Password Reset Requests ({resetRequests.length})
            </h3>
          </div>
          <div className="divide-y divide-amber-100">
            {resetRequests.map((req) => (
              <div
                key={req.id}
                className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-900">{req.full_name}</span>{' '}
                  <span className="text-slate-500 font-mono text-xs">
                    @{req.username} · {req.email}
                  </span>
                  <span className="text-xs text-slate-400 ml-2">
                    Requested {formatShortDate(req.requested_at)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget({
                        id: req.user_id,
                        username: req.username,
                        email: req.email,
                      });
                      setNewUserPassword('');
                    }}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-lg"
                  >
                    Set New Password
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissResetRequest(req.id)}
                    className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold">Manage Users &amp; Admins</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'members.csv',
                  ['ID', 'Full Name', 'Username', 'Email', 'Country', 'Role', 'Available USD', 'Withdrawable USD', 'Suspended', 'Created'],
                  users.map((u) => [
                    u.id,
                    u.full_name,
                    u.username,
                    u.email,
                    u.country,
                    u.role,
                    (u.available_balance_cents / 100).toFixed(2),
                    (u.withdrawal_balance_cents / 100).toFixed(2),
                    u.is_suspended === 1 ? 'Yes' : 'No',
                    u.created_at,
                  ])
                )
              }
              className="px-3 py-1.5 bg-white/90 hover:bg-white text-sky-900 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-3.5 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add User / Admin</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers();
          }}
          className="p-4 border-b border-sky-100 bg-sky-50/40 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name, username, or email..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-sm font-semibold rounded-lg shadow-xs"
          >
            Search
          </button>
        </form>

        {loading ? (
          <div className="p-6 h-36 bg-sky-50" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Withdrawable</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {users.map((u) => (
                  <tr key={u.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{u.full_name}</div>
                      <div className="text-xs text-slate-500">
                        @{u.username} · {u.email} · {u.country}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-sky-900 capitalize">
                      {u.role}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCents(u.available_balance_cents)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                      {formatCents(u.withdrawal_balance_cents)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      {u.is_suspended === 1 ? (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                          Suspended
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileTarget(u);
                            setEditFullName(u.full_name);
                            setEditEmail(u.email);
                            setEditCountry(u.country);
                          }}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Info</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(u);
                            setDeltaAvailable('0');
                            setDeltaWithdrawal('0');
                          }}
                          className="px-2.5 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-950 text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Balance</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget({ id: u.id, username: u.username, email: u.email });
                            setNewUserPassword('');
                          }}
                          className="px-2.5 py-1.5 bg-cyan-100 hover:bg-cyan-200 text-cyan-950 text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Password</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleRole(u)}
                          className="px-2.5 py-1.5 bg-amber-300 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>{u.role === 'admin' ? 'Demote' : 'Make Admin'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSuspend(u)}
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg ${
                            u.is_suspended === 1
                              ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                              : 'bg-rose-500 hover:bg-rose-600 text-white'
                          }`}
                        >
                          {u.is_suspended === 1 ? 'Restore' : 'Suspend'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleAdjustBalance}
            className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Adjust Wallet (@{editingUser.username})
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-500">
                Enter positive values to credit or negative values (e.g. -5.00) to deduct.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Available Balance Adjustment (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={deltaAvailable}
                  onChange={(e) => setDeltaAvailable(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Withdrawal Balance Adjustment (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={deltaWithdrawal}
                  onChange={(e) => setDeltaWithdrawal(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                >
                  Apply Adjustment
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleResetPassword}
            className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-600 to-blue-700 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Reset Password (@{resetTarget.username})
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Set a temporary or replacement password for <strong>{resetTarget.email}</strong>.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="Enter strong new password"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReset}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
                >
                  {savingReset ? 'Updating...' : 'Save Password'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleCreateUser}
            className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl my-6"
          >
            <div className="bg-gradient-to-r from-sky-600 to-emerald-600 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Add New Member / Admin</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) =>
                      setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={newCountry}
                    onChange={(e) => setNewCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value === 'admin' ? 'admin' : 'user')}
                    className="w-full px-3 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg font-semibold"
                  >
                    <option value="user">Member (User)</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={newAccountPassword}
                    onChange={(e) => setNewAccountPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Initial Escrow (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newInitialBalance}
                    onChange={(e) => setNewInitialBalance(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
                >
                  {creatingUser ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {profileTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Edit Member Info (@{profileTarget.username})
              </h3>
              <button
                type="button"
                onClick={() => setProfileTarget(null)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Country</label>
                <input
                  type="text"
                  required
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                >
                  Save Details
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminJobsView: React.FC<{
  token: string;
  onRefreshOverview: () => void;
  onNavigate: (section: AdminNavSection) => void;
}> = ({ token, onRefreshOverview, onNavigate }) => {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ jobs: JobItem[] }>(
        `/api/admin/jobs?status=${encodeURIComponent(filter)}`,
        { token }
      );
      setJobs(res.jobs);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [filter]);

  const updateJobStatus = async (jobId: string, status: string) => {
    setFeedback(null);
    if (status === 'completed' && confirmCloseId !== jobId) {
      setConfirmCloseId(jobId);
      return;
    }
    try {
      await apiRequest(`/api/admin/jobs/${jobId}`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      setConfirmCloseId(null);
      await loadJobs();
      onRefreshOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update job status.');
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {feedback}
        </div>
      )}

      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base font-semibold">Jobs</h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-sky-900/20 border border-white/25 rounded-lg">
              {['all', 'pending', 'active', 'paused', 'completed', 'rejected'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                    filter === st
                      ? 'bg-white text-sky-950 shadow-xs'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('admin-create-job')}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg shadow-xs"
          >
            Create Platform Job
          </button>
        </div>

        {loading ? (
          <div className="p-6 h-36 bg-sky-50" />
        ) : jobs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No jobs in this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Campaign</th>
                  <th className="py-3 px-4">Employer</th>
                  <th className="py-3 px-4 text-right">Slots</th>
                  <th className="py-3 px-4 text-right">Unit Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {jobs.map((job) => (
                  <tr key={job.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{job.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {job.category} · {formatShortDate(job.created_at)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-sky-900 font-medium">
                      @{job.employer_username}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                      {job.remaining_slots} / {job.total_slots}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {formatCents(job.reward_cents)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={job.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {job.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateJobStatus(job.id, 'active')}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => updateJobStatus(job.id, 'rejected')}
                              className="px-3 py-1 bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold rounded-lg"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {job.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => updateJobStatus(job.id, 'paused')}
                            className="px-3 py-1 bg-amber-300 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg"
                          >
                            Pause
                          </button>
                        )}
                        {job.status === 'paused' && (
                          <button
                            type="button"
                            onClick={() => updateJobStatus(job.id, 'active')}
                            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                          >
                            Resume
                          </button>
                        )}
                        {(job.status === 'active' || job.status === 'paused') && (
                          <button
                            type="button"
                            onClick={() => updateJobStatus(job.id, 'completed')}
                            className={`px-3 py-1 text-xs font-semibold rounded-lg ${
                              confirmCloseId === job.id
                                ? 'bg-rose-600 text-white'
                                : 'bg-rose-100 hover:bg-rose-200 text-rose-800'
                            }`}
                          >
                            {confirmCloseId === job.id ? 'Confirm Close' : 'Close & Refund'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminCreateJobView: React.FC<{
  token: string;
  categories: CategoryItem[];
  onCreated: () => void;
}> = ({ token, categories, onCreated }) => {
  const activeCategories = categories.filter((c) => c.is_active !== 0);
  const [category, setCategory] = useState(activeCategories[0]?.name || '');
  const [title, setTitle] = useState('');
  const [unitPrice, setUnitPrice] = useState('1.00');
  const [amount, setAmount] = useState('25');
  const [timeMinutes, setTimeMinutes] = useState('30');
  const [actionUrl, setActionUrl] = useState('');
  const [description, setDescription] = useState('');
  const [proofInstructions, setProofInstructions] = useState('');
  const [autoApprove, setAutoApprove] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!category && activeCategories.length > 0) {
      setCategory(activeCategories[0].name);
    }
  }, [activeCategories, category]);

  const previewUrl = actionUrl.trim()
    ? actionUrl.trim().startsWith('http://') || actionUrl.trim().startsWith('https://')
      ? actionUrl.trim()
      : `https://${actionUrl.trim()}`
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/api/admin/jobs', {
        method: 'POST',
        token,
        body: {
          category,
          title,
          reward_cents: Math.round(Number(unitPrice) * 100),
          total_slots: Number(amount),
          time_limit_minutes: Number(timeMinutes),
          target_url: actionUrl,
          description,
          proof_instructions: proofInstructions,
          auto_approve: autoApprove,
        },
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish job.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Exact 2-column top split matching reference Create Job screenshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
          <div className="bg-gradient-to-r from-sky-700 to-cyan-700 px-5 py-3 text-white">
            <h2 className="font-display text-base font-semibold">Choose Category</h2>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="adm-job-cat" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Category
              </label>
              <select
                id="adm-job-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
              >
                <option value="">Select Category</option>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} (Min {formatCents(c.min_price_cents)} · {c.min_slots} slots)
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                className="mt-0.5 rounded border-sky-300 text-emerald-600"
              />
              <span className="text-xs text-slate-600">
                Enable instant verification when workers submit proof.
              </span>
            </label>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
          <div className="bg-gradient-to-r from-cyan-500 to-sky-500 px-5 py-3 text-white">
            <h2 className="font-display text-base font-semibold">Details</h2>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="adm-job-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Title
              </label>
              <input
                id="adm-job-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
              />
            </div>

            <div>
              <label htmlFor="adm-job-price" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Unit Price
              </label>
              <input
                id="adm-job-price"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="Price for each user"
                className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="adm-job-amt" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Amount
              </label>
              <input
                id="adm-job-amt"
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Total Quantity"
                className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="adm-job-time" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Time <span className="text-xs font-normal text-slate-500">(in minutes)</span>
              </label>
              <input
                id="adm-job-time"
                type="number"
                min="5"
                required
                value={timeMinutes}
                onChange={(e) => setTimeMinutes(e.target.value)}
                placeholder="Users need to submit proof after booking task within this time"
                className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="adm-job-url" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Action Url <span className="text-xs font-normal text-slate-500">(without http optional)</span>
              </label>
              <input
                id="adm-job-url"
                type="text"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                placeholder="Where users need to go to complete task"
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
              <div className="text-xs text-slate-600 mt-1.5 font-mono truncate">
                Preview URL : {previewUrl || '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom full-width Instructions card with golden-yellow header bar */}
      <div className="bg-white border border-amber-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-5 py-3 text-slate-950">
          <h2 className="font-display text-base font-bold">Instructions</h2>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label htmlFor="adm-job-desc" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Step-by-step Instructions
            </label>
            <textarea
              id="adm-job-desc"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write clear steps workers should complete..."
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="adm-job-proof" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Required Proof
            </label>
            <textarea
              id="adm-job-proof"
              rows={2}
              required
              value={proofInstructions}
              onChange={(e) => setProofInstructions(e.target.value)}
              placeholder="Describe what screenshot or text proof is required..."
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
            >
              {loading ? 'Publishing...' : 'Publish Job'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
