import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { apiRequest, formatCents, formatShortDate } from '../lib/api';
import type {
  CategoryItem,
  DepositItem,
  PaymentMethodItem,
  WithdrawalItem,
} from '../types';
import { StatusText } from './DashboardHome';

export const AdminCategoriesView: React.FC<{
  token: string;
  onChanged: () => void;
}> = ({ token, onChanged }) => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [minPriceDollars, setMinPriceDollars] = useState('0.50');
  const [minSlots, setMinSlots] = useState('5');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setPageError(null);
    try {
      const res = await apiRequest<{ categories: CategoryItem[] }>('/api/admin/categories', {
        token,
      });
      setCategories(res.categories);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setParentId('');
    setMinPriceDollars('0.50');
    setMinSlots('5');
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat);
    setName(cat.name);
    setParentId(cat.parent_id || '');
    setMinPriceDollars((cat.min_price_cents / 100).toFixed(2));
    setMinSlots(String(cat.min_slots));
    setIsActive(cat.is_active === 1);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const body = {
        name,
        parent_id: parentId || null,
        min_price_cents: Math.round(Number(minPriceDollars) * 100),
        min_slots: Number(minSlots),
        is_active: isActive,
      };
      if (editing) {
        await apiRequest(`/api/admin/categories/${editing.id}`, {
          method: 'PATCH',
          token,
          body,
        });
      } else {
        await apiRequest('/api/admin/categories', { method: 'POST', token, body });
      }
      setModalOpen(false);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setPageError(null);
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE', token });
      setConfirmDeleteId(null);
      await load();
      onChanged();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  const parentLookup = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-5">
      {pageError && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {pageError}
        </div>
      )}
      {/* Matching reference Categories card with luminous multi-stop gradient header and bright emerald table header */}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-white">
          <div className="px-6 py-3 flex items-center justify-between border-b border-white/20">
            <h2 className="font-display text-base font-semibold">Categories</h2>
            <button
              type="button"
              onClick={load}
              className="px-3 py-1 bg-white/90 hover:bg-white text-sky-900 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
          <div className="px-6 py-2.5 flex items-center justify-between gap-4">
            <p className="text-xs text-white/95">
              Configure job categories, hierarchy, minimum unit price, and minimum worker slots.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New</span>
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="p-6 h-36 bg-sky-50 rounded-lg" />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-sky-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                    <th className="py-3 px-6">Name</th>
                    <th className="py-3 px-4">Parent</th>
                    <th className="py-3 px-4 text-right">Min Price</th>
                    <th className="py-3 px-4 text-right">Min Amount</th>
                    <th className="py-3 px-4 text-center">Active</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100 text-sm">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                      <td className="py-3.5 px-6 font-semibold text-slate-900">{cat.name}</td>
                      <td className="py-3.5 px-4 text-slate-700 text-xs">
                        {cat.parent_id ? (
                          parentLookup.get(cat.parent_id) || 'Sub-category'
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-500 text-white text-xs font-semibold">
                            Top-level
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatCents(cat.min_price_cents)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cat.min_slots}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs font-semibold">
                        {cat.is_active === 1 ? (
                          <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-500 text-white">
                            Yes
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded bg-slate-200 text-slate-600">
                            No
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold rounded-md inline-flex items-center gap-1 shadow-xs"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>View Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat.id)}
                            aria-label={`Delete ${cat.name}`}
                            className={`px-2 py-1.5 border rounded-md transition-colors text-xs font-semibold inline-flex items-center gap-1 ${
                              confirmDeleteId === cat.id
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {confirmDeleteId === cat.id && <span>Confirm</span>}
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
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editing ? 'Edit Category' : 'Add Job Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. App Testing"
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Parent Category (optional)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                >
                  <option value="">None (Top-level category)</option>
                  {categories
                    .filter((c) => c.id !== editing?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Min Price (USD)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    required
                    value={minPriceDollars}
                    onChange={(e) => setMinPriceDollars(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Min Amount</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={minSlots}
                    onChange={(e) => setMinSlots(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-sky-300 text-emerald-600"
                />
                <span className="text-sm text-slate-700">Active in marketplace</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                >
                  Save Category
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminTransactionsView: React.FC<{
  token: string;
  kind: 'deposit' | 'withdrawal';
  onRefreshOverview: () => void;
}> = ({ token, kind, onRefreshOverview }) => {
  const [deposits, setDeposits] = useState<DepositItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDeposit, setSelectedDeposit] = useState<DepositItem | null>(null);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalItem | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      if (kind === 'deposit') {
        const res = await apiRequest<{ deposits: DepositItem[] }>(
          `/api/admin/deposits?status=${statusFilter}&sort=${sortOrder}`,
          { token }
        );
        setDeposits(res.deposits);
      } else {
        const res = await apiRequest<{ withdrawals: WithdrawalItem[] }>(
          `/api/admin/withdrawals?status=${statusFilter}`,
          { token }
        );
        setWithdrawals(res.withdrawals);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [kind, statusFilter, sortOrder]);

  const handleDepositAction = async (id: string, action: 'approve' | 'reject') => {
    setError(null);
    try {
      await apiRequest(`/api/admin/deposits/${id}`, {
        method: 'PATCH',
        token,
        body: { action },
      });
      setSelectedDeposit(null);
      await load();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update deposit.');
    }
  };

  const handleWithdrawalAction = async (id: string, action: 'approve' | 'reject') => {
    setError(null);
    try {
      await apiRequest(`/api/admin/withdrawals/${id}`, {
        method: 'PATCH',
        token,
        body: { action },
      });
      setSelectedWithdrawal(null);
      await load();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update withdrawal.');
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      {/* Matching reference Deposits table header + filter bar inside vibrant gradient strip */}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-white">
          <div className="px-6 py-3 flex items-center justify-between border-b border-white/20">
            <h2 className="font-display text-base font-semibold capitalize">
              {kind === 'deposit' ? 'Deposits' : 'Withdrawals'}
            </h2>
            <button
              type="button"
              onClick={load}
              className="px-3 py-1 bg-white/90 hover:bg-white text-sky-900 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
          <div className="px-6 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full px-3.5 py-2 text-sm bg-white text-slate-900 border border-white rounded-lg shadow-xs"
            >
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="completed">Successful / Completed</option>
              <option value="rejected">Rejected</option>
            </select>

            {kind === 'deposit' ? (
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                aria-label="Sort deposits"
                className="w-full px-3.5 py-2 text-sm bg-white text-slate-900 border border-white rounded-lg shadow-xs"
              >
                <option value="latest">Latest</option>
                <option value="oldest">Oldest</option>
                <option value="highest">Highest Amount</option>
              </select>
            ) : (
              <div className="hidden sm:flex items-center justify-end text-xs font-medium text-amber-100">
                Review worker payout requests &amp; release funds
              </div>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="p-6 h-36 bg-sky-50 rounded-lg" />
          ) : kind === 'deposit' ? (
            <div className="overflow-x-auto rounded-lg border border-sky-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                    <th className="py-3 px-6">User</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100 text-sm">
                  {deposits.map((dep) => (
                    <tr key={dep.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                      <td className="py-3.5 px-6 font-semibold text-slate-900">
                        @{dep.username}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{dep.method}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatCents(dep.amount_cents)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                        {formatShortDate(dep.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={dep.status} />
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedDeposit(dep)}
                          className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold rounded-md shadow-xs"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-sky-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                    <th className="py-3 px-6">User</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100 text-sm">
                  {withdrawals.map((wd) => (
                    <tr key={wd.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                      <td className="py-3.5 px-6 font-semibold text-slate-900">
                        @{wd.username}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{wd.method}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {wd.destination}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatCents(wd.amount_cents)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={wd.status} />
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedWithdrawal(wd)}
                          className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold rounded-md shadow-xs"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Deposit Details Modal */}
      {selectedDeposit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <div className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Deposit Details</h3>
              <button
                type="button"
                onClick={() => setSelectedDeposit(null)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">User</span>
                  <span className="font-semibold text-slate-900">@{selectedDeposit.username}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Method</span>
                  <span className="text-slate-900">{selectedDeposit.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Reference Code</span>
                  <span className="font-mono text-slate-900">{selectedDeposit.reference_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatCents(selectedDeposit.amount_cents)}
                  </span>
                </div>
                {selectedDeposit.proof_note && (
                  <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-slate-700">
                    {selectedDeposit.proof_note}
                  </div>
                )}
              </div>
              {selectedDeposit.status === 'pending' && (
                <div className="flex justify-end gap-3 pt-3 border-t border-sky-100">
                  <button
                    type="button"
                    onClick={() => handleDepositAction(selectedDeposit.id, 'reject')}
                    className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold rounded-lg"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDepositAction(selectedDeposit.id, 'approve')}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                  >
                    Approve &amp; Credit
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Withdrawal Details Modal */}
      {selectedWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <div className="bg-white border border-sky-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Withdrawal Request</h3>
              <button
                type="button"
                onClick={() => setSelectedWithdrawal(null)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">User</span>
                  <span className="font-semibold text-slate-900">
                    @{selectedWithdrawal.username}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Method</span>
                  <span className="text-slate-900">{selectedWithdrawal.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Destination</span>
                  <span className="font-mono text-slate-900">{selectedWithdrawal.destination}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gross Amount</span>
                  <span className="font-mono text-slate-900">
                    {formatCents(selectedWithdrawal.amount_cents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Fee</span>
                  <span className="font-mono text-slate-500">
                    {formatCents(selectedWithdrawal.fee_cents)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-sky-100">
                  <span className="font-semibold text-slate-900">Net Payout</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatCents(selectedWithdrawal.amount_cents - selectedWithdrawal.fee_cents)}
                  </span>
                </div>
              </div>
              {selectedWithdrawal.status === 'pending' && (
                <div className="flex justify-end gap-3 pt-3 border-t border-sky-100">
                  <button
                    type="button"
                    onClick={() => handleWithdrawalAction(selectedWithdrawal.id, 'reject')}
                    className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold rounded-lg"
                  >
                    Reject &amp; Refund
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWithdrawalAction(selectedWithdrawal.id, 'approve')}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                  >
                    Mark Paid
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminPaymentMethodsView: React.FC<{
  token: string;
  kind: 'deposit' | 'withdrawal';
  onChanged: () => void;
}> = ({ token, kind, onChanged }) => {
  const [methods, setMethods] = useState<PaymentMethodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethodItem | null>(null);
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [accountLabel, setAccountLabel] = useState('');
  const [minDollars, setMinDollars] = useState('5.00');
  const [maxDollars, setMaxDollars] = useState('5000.00');
  const [feePercent, setFeePercent] = useState('0');
  const [isInstant, setIsInstant] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ methods: PaymentMethodItem[] }>(
        `/api/admin/methods?kind=${kind}`,
        { token }
      );
      setMethods(res.methods);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payment methods.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [kind]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setInstructions('');
    setAccountLabel(
      kind === 'deposit' ? 'Transaction ID / Sender Number' : 'Account / Wallet Address'
    );
    setMinDollars('5.00');
    setMaxDollars('5000.00');
    setFeePercent(kind === 'withdrawal' ? '2' : '0');
    setIsInstant(false);
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (pm: PaymentMethodItem) => {
    setEditing(pm);
    setName(pm.name);
    setInstructions(pm.instructions);
    setAccountLabel(pm.account_label);
    setMinDollars((pm.min_amount_cents / 100).toFixed(2));
    setMaxDollars((pm.max_amount_cents / 100).toFixed(2));
    setFeePercent(String(pm.fee_percent));
    setIsInstant(pm.is_instant === 1);
    setIsActive(pm.is_active === 1);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const body = {
        kind,
        name,
        instructions,
        account_label: accountLabel,
        min_amount_cents: Math.round(Number(minDollars) * 100),
        max_amount_cents: Math.round(Number(maxDollars) * 100),
        fee_percent: Number(feePercent),
        is_instant: isInstant,
        is_active: isActive,
      };
      if (editing) {
        await apiRequest(`/api/admin/methods/${editing.id}`, {
          method: 'PATCH',
          token,
          body,
        });
      } else {
        await apiRequest('/api/admin/methods', { method: 'POST', token, body });
      }
      setModalOpen(false);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save payment method.');
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setError(null);
    try {
      await apiRequest(`/api/admin/methods/${id}`, { method: 'DELETE', token });
      setConfirmDeleteId(null);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete payment method.');
    }
  };

  return (
    <div className="space-y-5">
      {error && !modalOpen && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-white">
          <h2 className="font-display text-base font-semibold capitalize">
            {kind === 'deposit' ? 'Deposit Methods' : 'Withdrawal Methods'}
          </h2>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add {kind === 'deposit' ? 'Deposit' : 'Withdrawal'} Method</span>
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="p-6 h-36 bg-sky-50 rounded-lg" />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-sky-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                    <th className="py-3 px-6">Method</th>
                    <th className="py-3 px-4">Limits</th>
                    <th className="py-3 px-4 text-right">Fee</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-center">Active</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100 text-sm">
                  {methods.map((pm) => (
                    <tr key={pm.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-slate-900">{pm.name}</div>
                        <div className="text-xs text-slate-500 truncate max-w-md mt-0.5">
                          {pm.instructions}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCents(pm.min_amount_cents)} – {formatCents(pm.max_amount_cents)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-semibold">
                        {pm.fee_percent}%
                      </td>
                      <td className="py-3.5 px-4 text-xs text-sky-900 font-medium">
                        {pm.is_instant === 1 ? 'Instant Auto' : 'Manual Review'}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs font-semibold">
                        {pm.is_active === 1 ? (
                          <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-500 text-white">
                            Yes
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded bg-slate-200 text-slate-600">
                            No
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(pm)}
                            className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold rounded-md shadow-xs"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(pm.id)}
                            aria-label={`Delete ${pm.name}`}
                            className={`px-2 py-1.5 border rounded-md transition-colors text-xs font-semibold inline-flex items-center gap-1 ${
                              confirmDeleteId === pm.id
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {confirmDeleteId === pm.id && <span>Confirm</span>}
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
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="bg-white border border-sky-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editing ? 'Edit' : 'Add'} {kind === 'deposit' ? 'Deposit' : 'Withdrawal'} Method
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Method Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. bKash Personal / Bank Wire"
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Instructions shown to users
                </label>
                <textarea
                  rows={3}
                  required
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Send payment to account number ... and paste your transaction ID."
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Input Field Label
                </label>
                <input
                  type="text"
                  required
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Min ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    required
                    value={minDollars}
                    onChange={(e) => setMinDollars(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Max ($)</label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    value={maxDollars}
                    onChange={(e) => setMaxDollars(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fee (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    required
                    value={feePercent}
                    onChange={(e) => setFeePercent(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                {kind === 'deposit' && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isInstant}
                      onChange={(e) => setIsInstant(e.target.checked)}
                      className="rounded border-sky-300 text-emerald-600"
                    />
                    <span className="text-sm text-slate-700">Instant Auto-Credit</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-sky-300 text-emerald-600"
                  />
                  <span className="text-sm text-slate-700">Active</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg"
                >
                  Save Method
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
