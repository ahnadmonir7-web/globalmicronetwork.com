import React from 'react';
import {
  Briefcase,
  CheckCircle2,
  CheckSquare,
  Clock,
  DollarSign,
  FolderKanban,
  Hourglass,
  Mail,
  PlusSquare,
  Wallet,
} from 'lucide-react';
import { formatCents, formatShortDate } from '../lib/api';
import type { Announcement, DashboardStats, NavSection, RecentActivityItem } from '../types';

interface DashboardHomeProps {
  stats: DashboardStats;
  announcements: Announcement[];
  recentActivity: RecentActivityItem[];
  onNavigate: (section: NavSection) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  stats,
  announcements,
  recentActivity,
  onNavigate,
}) => {
  const kpis = [
    {
      label: 'Available Balance',
      value: formatCents(stats.available_balance_cents),
      icon: DollarSign,
      tileStyle:
        'bg-gradient-to-br from-emerald-500 to-green-600 text-white hover:brightness-105',
      iconColor: 'text-emerald-950/20',
      target: 'deposits' as NavSection,
    },
    {
      label: 'Pending Bookings',
      value: String(stats.pending_bookings),
      icon: Hourglass,
      tileStyle:
        'bg-gradient-to-br from-sky-500 to-cyan-600 text-white hover:brightness-105',
      iconColor: 'text-sky-950/20',
      target: 'bookings' as NavSection,
    },
    {
      label: 'Pending Tasks',
      value: String(stats.pending_tasks),
      icon: CheckSquare,
      tileStyle:
        'bg-gradient-to-br from-teal-500 to-emerald-600 text-white hover:brightness-105',
      iconColor: 'text-teal-950/20',
      target: 'completed-tasks' as NavSection,
    },
    {
      label: 'Active Jobs',
      value: String(stats.active_jobs),
      icon: FolderKanban,
      tileStyle:
        'bg-gradient-to-br from-amber-300 via-yellow-300 to-amber-400 text-slate-950 hover:brightness-105',
      iconColor: 'text-amber-950/15',
      target: 'my-jobs' as NavSection,
    },
    {
      label: 'Pending Withdrawals',
      value: String(stats.pending_withdrawals),
      icon: Wallet,
      tileStyle:
        'bg-gradient-to-br from-cyan-500 to-sky-600 text-white hover:brightness-105',
      iconColor: 'text-sky-950/20',
      target: 'withdrawals' as NavSection,
    },
    {
      label: 'Unread Messages',
      value: String(stats.unread_messages),
      icon: Mail,
      tileStyle:
        'bg-gradient-to-br from-rose-500 to-orange-500 text-white hover:brightness-105',
      iconColor: 'text-rose-950/20',
      target: 'support' as NavSection,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Noticeboard matching reference screenshot with sunny golden-yellow header bar */}
      {announcements.length > 0 && (
        <section className="bg-white border border-amber-200 rounded-xl overflow-hidden luminous-card">
          <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-6 py-3 text-center border-b border-amber-300">
            <h2 className="font-display text-lg font-bold text-slate-950">
              {announcements[0].title}
            </h2>
          </div>
          <div className="px-6 py-5 text-center space-y-4">
            <p className="text-sm text-slate-800 leading-relaxed max-w-3xl mx-auto">
              {announcements[0].body}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('find-jobs')}
                className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Briefcase className="w-4 h-4" />
                <span>Browse Tasks</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('new-job')}
                className="px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <PlusSquare className="w-4 h-4" />
                <span>Post Job</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main Dashboard Panel matching reference colorful KPI tiles + large faded background icons */}
      <section className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 px-6 py-3.5 flex items-center justify-between text-white">
          <h2 className="font-display text-base font-semibold">Dashboard</h2>
          <span className="text-xs font-medium text-amber-200">
            {stats.completed_tasks} tasks approved
          </span>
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
                    <div className="font-mono text-3xl font-bold tabular-nums tracking-tight">
                      {kpi.value}
                    </div>
                    <div className="text-sm font-medium mt-2 opacity-95">{kpi.label}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Luminous Earnings & Withdrawal Action Strip */}
      <section className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-white rounded-xl p-5 sm:p-6 luminous-tile flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-100">Withdrawable Earnings</div>
          <div className="font-mono text-3xl font-bold text-amber-200 tabular-nums mt-1">
            {formatCents(stats.withdrawal_balance_cents)}
          </div>
          <div className="text-xs text-white/90 mt-1">
            {stats.completed_tasks} completed tasks approved · Minimum payout $5.00
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('withdrawal-balance')}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-sm font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
          >
            Withdraw Earnings
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-deposit')}
            className="px-4 py-2.5 bg-white/95 hover:bg-white text-sky-900 text-sm font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
          >
            Add Escrow Funds
          </button>
        </div>
      </section>

      {/* Recent Worker Activity */}
      <section className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex items-center justify-between text-white">
          <h2 className="font-display text-base font-semibold">Recent Task Activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('completed-tasks')}
            className="px-3 py-1 bg-amber-300 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
          >
            View all tasks
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">
              You have not booked any micro-tasks yet.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('find-jobs')}
              className="mt-4 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              Find Available Jobs
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Task</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {recentActivity.map((item) => (
                  <tr
                    key={item.id}
                    className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-slate-900 max-w-md truncate">
                      {item.job_title}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap font-mono text-xs">
                      {formatShortDate(item.submitted_at || item.booked_at)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText status={item.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {formatCents(item.reward_cents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export const StatusText: React.FC<{ status: string }> = ({ status }) => {
  if (
    status === 'approved' ||
    status === 'completed' ||
    status === 'active' ||
    status === 'answered'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span className="capitalize">{status}</span>
      </span>
    );
  }
  if (status === 'rejected' || status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-800 text-xs font-semibold">
        <span className="capitalize">{status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-semibold">
      <Clock className="w-3.5 h-3.5" />
      <span className="capitalize">{status === 'submitted' ? 'Pending review' : status}</span>
    </span>
  );
};
