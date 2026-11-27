import React, { useEffect, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import { apiRequest, formatCents, formatShortDate, isSafeHttpUrl } from '../lib/api';
import type { BookingItem, CategoryItem, JobItem, NavSection } from '../types';
import { StatusText } from './DashboardHome';

interface FindJobsProps {
  token: string;
  currentUserId: string;
  categories: CategoryItem[];
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const FindJobsView: React.FC<FindJobsProps> = ({
  token,
  currentUserId,
  categories,
  onRefreshDashboard,
  onNavigate,
}) => {
  const categoryOptions = ['All', ...categories.filter((c) => c.is_active !== 0).map((c) => c.name)];
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (category !== 'All') params.set('category', category);
      const data = await apiRequest<{ jobs: JobItem[] }>(`/api/jobs?${params.toString()}`, {
        token,
      });
      setJobs(data.jobs);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load jobs.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [category]);

  const handleBook = async (job: JobItem) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/jobs/${job.id}/book`, { method: 'POST', token });
      setFeedback({
        type: 'ok',
        text: 'Task booked! Submit your proof from the Bookings tab within the time limit.',
      });
      setSelectedJob(null);
      await loadJobs();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not book task.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.type === 'ok' && (
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs font-semibold text-emerald-800 underline whitespace-nowrap"
            >
              Go to Bookings
            </button>
          )}
        </div>
      )}

      {/* Luminous Filter Header Card */}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-5 py-3 text-white font-display text-sm font-semibold">
          Find Micro-Tasks
        </div>
        <div className="p-4 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadJobs();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search micro-tasks by keyword..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-sky-50/50 border border-sky-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-sm font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categoryOptions.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-xs'
                    : 'bg-sky-100/80 text-sky-900 hover:bg-sky-200/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Job Table */}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-sky-50 rounded-lg" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No active jobs match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Task &amp; Details</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Slots Left</th>
                  <th className="py-3 px-4 text-right">Reward</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {jobs.map((job) => {
                  const isOwn = job.employer_id === currentUserId;
                  return (
                    <tr
                      key={job.id}
                      className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900">{job.title}</div>
                        <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                          <span>{job.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.time_limit_minutes} min limit</span>
                          <span aria-hidden="true">·</span>
                          <span>by {job.employer_username || 'employer'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs font-medium text-sky-900 whitespace-nowrap">
                        {job.auto_approve === 1 ? 'Instant verification' : 'Employer review'}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {job.remaining_slots} / {job.total_slots}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-sm font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCents(job.reward_cents)}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {job.my_booking_status ? (
                          <span className="text-xs font-semibold text-sky-700 capitalize">
                            {job.my_booking_status}
                          </span>
                        ) : isOwn ? (
                          <span className="text-xs font-medium text-slate-400">Your job</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedJob(job)}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white text-xs font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
                          >
                            View &amp; Book
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <div className="bg-white border border-sky-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
            <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-4 text-white flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-amber-100 font-semibold">
                  {selectedJob.category} · {selectedJob.time_limit_minutes} min limit
                </div>
                <h3 className="font-display text-lg font-bold mt-0.5">{selectedJob.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label="Close modal"
                className="p-1.5 text-white/80 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-4 text-sm">
                <div>
                  <div className="text-xs font-semibold text-sky-900 mb-1">Instructions</div>
                  <p className="text-slate-700 leading-relaxed">{selectedJob.description}</p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-sky-900 mb-1">Required Proof</div>
                  <p className="text-slate-700 leading-relaxed">{selectedJob.proof_instructions}</p>
                </div>
                {isSafeHttpUrl(selectedJob.target_url) && (
                  <div>
                    <div className="text-xs font-semibold text-sky-900 mb-1">Task Resource</div>
                    <a
                      href={selectedJob.target_url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sky-700 hover:underline font-semibold"
                    >
                      <span>Open target link</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-sky-100 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Task Reward</div>
                  <div className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                    {formatCents(selectedJob.reward_cents)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedJob(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleBook(selectedJob)}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
                  >
                    {actionLoading ? 'Booking...' : 'Book This Task'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface WorkerBookingsProps {
  token: string;
  mode: 'active' | 'completed';
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const WorkerBookingsView: React.FC<WorkerBookingsProps> = ({
  token,
  mode,
  onRefreshDashboard,
  onNavigate,
}) => {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [submittingFor, setSubmittingFor] = useState<BookingItem | null>(null);
  const [proofText, setProofText] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ bookings: BookingItem[] }>(
        `/api/bookings?scope=${mode}`,
        { token }
      );
      setBookings(data.bookings);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load tasks.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [mode]);

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingFor) return;
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ status: string; credited_cents: number }>(
        `/api/bookings/${submittingFor.id}/submit`,
        {
          method: 'POST',
          token,
          body: { proof_text: proofText, proof_url: proofUrl },
        }
      );
      setSubmittingFor(null);
      setProofText('');
      setProofUrl('');
      setFeedback({
        type: 'ok',
        text:
          res.status === 'approved'
            ? `Proof verified! ${formatCents(res.credited_cents)} added to your Withdrawal Balance.`
            : 'Proof submitted and queued for employer review.',
      });
      await loadBookings();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to submit proof.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async (bookingId: string) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, { method: 'POST', token });
      setFeedback({ type: 'ok', text: 'Booking released.' });
      await loadBookings();
      onRefreshDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel booking.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const visibleBookings =
    mode === 'completed' && statusFilter !== 'all'
      ? bookings.filter((b) => b.status === statusFilter)
      : bookings;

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
          <h2 className="font-display text-base font-semibold">
            {mode === 'active' ? 'Active Task Bookings' : 'Completed & Submitted Tasks'}
          </h2>
          {mode === 'completed' && (
            <div className="flex items-center gap-1 p-1 bg-sky-900/20 border border-white/25 rounded-lg">
              {[
                { id: 'all', label: 'All' },
                { id: 'submitted', label: 'Pending Review' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Rejected' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-sky-950 shadow-xs'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-sky-50 rounded-lg" />
            ))}
          </div>
        ) : visibleBookings.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {mode === 'active'
                ? 'You have no active booked tasks right now.'
                : 'No task submissions found in this view.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('find-jobs')}
              className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              Find Jobs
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
                  <th className="py-3 px-4 text-right">Reward</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {visibleBookings.map((item) => (
                  <tr
                    key={item.id}
                    className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {item.category} · {item.time_limit_minutes} min limit
                      </div>
                      {item.review_note && (
                        <div className="text-xs text-sky-900 mt-1.5">
                          Reviewer note: {item.review_note}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(item.submitted_at || item.booked_at)}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <StatusText status={item.status} />
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatCents(item.reward_cents)}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      {item.status === 'booked' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSubmittingFor(item);
                              setProofText('');
                              setProofUrl('');
                            }}
                            className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-semibold rounded-lg shadow-xs transition-all"
                          >
                            Submit Proof
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleCancel(item.id)}
                            className="px-3 py-1.5 border border-sky-200 bg-white hover:bg-sky-50 text-slate-700 text-xs font-medium rounded-lg transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Recorded</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submit Proof Modal */}
      {submittingFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitProof}
            className="bg-white border border-sky-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-4 text-white flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold">Submit Task Proof</h3>
                <p className="text-xs text-white/90 mt-0.5">{submittingFor.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSubmittingFor(null)}
                aria-label="Close modal"
                className="p-1.5 text-white/80 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-slate-800 leading-relaxed">
                <strong className="font-semibold text-slate-950">Required proof:</strong>{' '}
                {submittingFor.proof_instructions}
              </div>

              <div>
                <label htmlFor="proof-text" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Proof Summary / Confirmation
                </label>
                <textarea
                  id="proof-text"
                  required
                  rows={4}
                  value={proofText}
                  onChange={(e) => setProofText(e.target.value)}
                  placeholder="Describe your completed work or paste confirmation details..."
                  className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
                />
              </div>

              <div>
                <label htmlFor="proof-url" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Screenshot or Proof URL (optional)
                </label>
                <input
                  id="proof-url"
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSubmittingFor(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
                >
                  {actionLoading ? 'Submitting...' : 'Submit Proof'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
