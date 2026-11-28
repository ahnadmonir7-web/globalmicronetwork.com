import React, { useEffect, useState } from 'react';
import { ExternalLink, Pause, Play, X } from 'lucide-react';
import { apiRequest, formatCents, formatShortDate, isSafeHttpUrl } from '../lib/api';
import type { BookingItem, CategoryItem, JobItem, NavSection } from '../types';
import { StatusText } from './DashboardHome';

interface MyJobsProps {
  token: string;
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const MyJobsView: React.FC<MyJobsProps> = ({
  token,
  onRefreshDashboard,
  onNavigate,
}) => {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewJob, setReviewJob] = useState<JobItem | null>(null);
  const [submissions, setSubmissions] = useState<BookingItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const loadMyJobs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ jobs: JobItem[] }>('/api/my-jobs', { token });
      setJobs(data.jobs);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load posted jobs.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyJobs();
  }, []);

  const toggleStatus = async (job: JobItem) => {
    const next = job.status === 'active' ? 'paused' : 'active';
    try {
      await apiRequest(`/api/my-jobs/${job.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: next },
      });
      await loadMyJobs();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update job status.',
      });
    }
  };

  const closeAndRefundJob = async (job: JobItem) => {
    if (confirmCloseId !== job.id) {
      setConfirmCloseId(job.id);
      return;
    }
    setClosingId(job.id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; refunded_cents: number }>(
        `/api/my-jobs/${job.id}/cancel`,
        { method: 'POST', token }
      );
      setConfirmCloseId(null);
      setFeedback({
        type: 'ok',
        text: `Campaign closed. ${formatCents(res.refunded_cents)} returned to your Available Balance.`,
      });
      await loadMyJobs();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to close campaign.',
      });
    } finally {
      setClosingId(null);
    }
  };

  const openSubmissions = async (job: JobItem) => {
    setReviewJob(job);
    setLoadingSubs(true);
    try {
      const data = await apiRequest<{ submissions: BookingItem[] }>(
        `/api/my-jobs/${job.id}/submissions`,
        { token }
      );
      setSubmissions(data.submissions);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load submissions.',
      });
    } finally {
      setLoadingSubs(false);
    }
  };

  const reviewSubmission = async (bookingId: string, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/api/bookings/${bookingId}/review`, {
        method: 'POST',
        token,
        body: {
          action,
          review_note:
            action === 'approve'
              ? 'Submission verified and paid.'
              : 'Submission did not satisfy proof instructions.',
        },
      });
      if (reviewJob) await openSubmissions(reviewJob);
      await loadMyJobs();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to process review.',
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

      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
          <h2 className="font-display text-base font-semibold">My Posted Campaigns</h2>
          <button
            type="button"
            onClick={() => onNavigate('new-job')}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
          >
            Post New Job
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-sky-50 rounded-lg" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">You have not published any jobs yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('new-job')}
              className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              Create Your First Job
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Campaign</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Slots Remaining</th>
                  <th className="py-3 px-4 text-right">Reward / Task</th>
                  <th className="py-3 px-6 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-900">{job.title}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {job.category} · {job.approved_count ?? 0} approved ·{' '}
                        {job.pending_review_count ?? 0} pending review
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <StatusText status={job.status} />
                    </td>
                    <td className="py-4 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                      {job.remaining_slots} / {job.total_slots}
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                      {formatCents(job.reward_cents)}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSubmissions(job)}
                          className="px-3 py-1.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white text-xs font-semibold rounded-lg shadow-xs transition-all"
                        >
                          Submissions ({(job.pending_review_count ?? 0) + (job.approved_count ?? 0)})
                        </button>
                        <button
                          type="button"
                          disabled={job.status !== 'active' && job.status !== 'paused'}
                          onClick={() => toggleStatus(job)}
                          aria-label={job.status === 'active' ? 'Pause job' : 'Resume job'}
                          title={job.status === 'active' ? 'Pause job' : 'Resume job'}
                          className="p-1.5 border border-sky-200 bg-white hover:bg-sky-50 disabled:opacity-40 text-sky-800 rounded-lg transition-colors"
                        >
                          {job.status === 'active' ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>
                        {['active', 'paused', 'pending'].includes(job.status) && (
                          <button
                            type="button"
                            disabled={closingId === job.id}
                            onClick={() => closeAndRefundJob(job)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                              confirmCloseId === job.id
                                ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                            }`}
                          >
                            {closingId === job.id
                              ? 'Closing...'
                              : confirmCloseId === job.id
                              ? 'Confirm Refund'
                              : 'Close & Refund'}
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

      {/* Submissions Review Modal */}
      {reviewJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <div className="bg-white border border-sky-200 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 p-5 text-white flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold">Worker Submissions</h3>
                <p className="text-xs text-white/90 mt-0.5">{reviewJob.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewJob(null)}
                aria-label="Close modal"
                className="p-1.5 text-white/80 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingSubs ? (
                <div className="h-24 bg-sky-50 rounded-lg" />
              ) : submissions.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No workers have submitted proof for this job yet.
                </p>
              ) : (
                submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="border border-sky-200 rounded-lg p-4 space-y-3 bg-sky-50/30"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">{sub.worker_username}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{sub.worker_country}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{formatShortDate(sub.submitted_at)}</span>
                      </div>
                      <StatusText status={sub.status} />
                    </div>

                    <p className="text-sm text-slate-800 bg-white p-3 rounded-lg border border-sky-100">
                      {sub.proof_text}
                    </p>

                    {isSafeHttpUrl(sub.proof_url) && (
                      <a
                        href={sub.proof_url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline"
                      >
                        <span>Open proof attachment</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {sub.status === 'submitted' && (
                      <div className="pt-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => reviewSubmission(sub.id, 'reject')}
                          className="px-3 py-1.5 border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold rounded-lg transition-colors"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewSubmission(sub.id, 'approve')}
                          className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-semibold rounded-lg shadow-xs transition-all"
                        >
                          Approve &amp; Pay {formatCents(reviewJob.reward_cents)}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface NewJobProps {
  token: string;
  availableBalanceCents: number;
  categories: CategoryItem[];
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const NewJobView: React.FC<NewJobProps> = ({
  token,
  availableBalanceCents,
  categories,
  onRefreshDashboard,
  onNavigate,
}) => {
  const activeCategories = categories.filter((c) => c.is_active !== 0);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(activeCategories[0]?.name || 'Testing & QA');
  const [description, setDescription] = useState('');
  const [proofInstructions, setProofInstructions] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [rewardDollars, setRewardDollars] = useState('1.50');
  const [totalSlots, setTotalSlots] = useState('10');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('30');
  const [autoApprove, setAutoApprove] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rewardCents = Math.max(0, Math.round(Number(rewardDollars || 0) * 100));
  const slotsNum = Math.max(0, Math.round(Number(totalSlots || 0)));
  const totalEscrowCents = rewardCents * slotsNum;
  const insufficient = totalEscrowCents > availableBalanceCents;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/api/jobs', {
        method: 'POST',
        token,
        body: {
          title,
          category,
          description,
          proof_instructions: proofInstructions,
          target_url: targetUrl,
          reward_cents: rewardCents,
          total_slots: slotsNum,
          time_limit_minutes: Number(timeLimitMinutes),
          auto_approve: autoApprove,
        },
      });
      onRefreshDashboard();
      onNavigate('my-jobs');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create job.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-2 bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card"
      >
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white">
          <h2 className="font-display text-base font-semibold">Publish a Micro-Task Campaign</h2>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="job-title" className="block text-sm font-medium text-slate-700 mb-1.5">
              Job Title
            </label>
            <input
              id="job-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Test signup flow on mobile Safari and report layout issues"
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="job-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="job-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} (Min {formatCents(c.min_price_cents)} · {c.min_slots} slots)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-url" className="block text-sm font-medium text-slate-700 mb-1.5">
                Target URL (optional)
              </label>
              <input
                id="job-url"
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="job-desc" className="block text-sm font-medium text-slate-700 mb-1.5">
              Step-by-Step Instructions
            </label>
            <textarea
              id="job-desc"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain clearly what steps the worker should follow..."
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
            />
          </div>

          <div>
            <label htmlFor="job-proof" className="block text-sm font-medium text-slate-700 mb-1.5">
              Required Proof of Completion
            </label>
            <textarea
              id="job-proof"
              required
              rows={2}
              value={proofInstructions}
              onChange={(e) => setProofInstructions(e.target.value)}
              placeholder="Specify what text, confirmation code, or screenshot link workers must submit..."
              className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="job-reward" className="block text-sm font-medium text-slate-700 mb-1.5">
                Reward per Task (USD)
              </label>
              <input
                id="job-reward"
                type="number"
                step="0.05"
                min="0.10"
                required
                value={rewardDollars}
                onChange={(e) => setRewardDollars(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="job-slots" className="block text-sm font-medium text-slate-700 mb-1.5">
                Worker Slots
              </label>
              <input
                id="job-slots"
                type="number"
                min="1"
                max="5000"
                required
                value={totalSlots}
                onChange={(e) => setTotalSlots(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="job-limit" className="block text-sm font-medium text-slate-700 mb-1.5">
                Time Limit (minutes)
              </label>
              <input
                id="job-limit"
                type="number"
                min="5"
                max="1440"
                required
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="mt-0.5 rounded border-sky-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm text-slate-700">
              Enable instant verification (auto-approves submissions and releases reward immediately).
            </span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={loading || insufficient}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              {loading ? 'Publishing...' : 'Publish Job Campaign'}
            </button>
          </div>
        </div>
      </form>

      {/* Escrow Summary */}
      <aside className="bg-white border border-amber-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-6 py-3.5 text-slate-950">
          <h3 className="font-display text-base font-bold">Escrow Summary</h3>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Reward per slot</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatCents(rewardCents)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total worker slots</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">{slotsNum}</span>
            </div>
            <div className="pt-3 border-t border-sky-100 flex items-center justify-between">
              <span className="font-medium text-slate-900">Total Escrow Required</span>
              <span className="font-mono tabular-nums text-lg font-bold text-emerald-700">
                {formatCents(totalEscrowCents)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">Your Available Balance</span>
              <span className="font-mono tabular-nums text-sky-900 font-semibold">
                {formatCents(availableBalanceCents)}
              </span>
            </div>
          </div>

          {insufficient && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
              <p>Your Available Balance is lower than the required escrow total.</p>
              <button
                type="button"
                onClick={() => onNavigate('new-deposit')}
                className="font-semibold text-amber-900 underline"
              >
                Add funds under New Deposit
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
