import React, { useEffect, useState } from 'react';
import { apiRequest, formatCents, formatGatewayAmount, formatShortDate } from '../lib/api';
import type { DepositItem, NavSection, PaymentMethodItem, WithdrawalItem } from '../types';
import { StatusText } from './DashboardHome';

interface DepositsViewProps {
  token: string;
  onNavigate: (section: NavSection) => void;
}

export const DepositsView: React.FC<DepositsViewProps> = ({ token, onNavigate }) => {
  const [deposits, setDeposits] = useState<DepositItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ deposits: DepositItem[] }>('/api/deposits', { token })
      .then((res) => setDeposits(res.deposits))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load deposits.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex items-center justify-between text-white">
          <h2 className="font-display text-base font-semibold">Deposit History</h2>
          <button
            type="button"
            onClick={() => onNavigate('new-deposit')}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
          >
            New Deposit
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-sky-50 rounded-lg" />
            ))}
          </div>
        ) : deposits.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">No deposits recorded yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('new-deposit')}
              className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              Make a Deposit
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Reference</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {deposits.map((dep) => (
                  <tr
                    key={dep.id}
                    className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono text-xs text-slate-800">
                      {dep.reference_code}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{dep.method}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                      {formatShortDate(dep.created_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={dep.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono font-bold tabular-nums text-emerald-700">
                      <div>{formatCents(dep.amount_cents)}</div>
                      {dep.gateway_currency && dep.gateway_currency !== 'USD' && dep.gateway_amount ? (
                        <div className="text-[11px] font-semibold text-sky-700">
                          {formatGatewayAmount(dep.gateway_amount, dep.gateway_symbol, dep.gateway_currency)}
                        </div>
                      ) : null}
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

interface NewDepositProps {
  token: string;
  availableBalanceCents: number;
  methods: PaymentMethodItem[];
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const NewDepositView: React.FC<NewDepositProps> = ({
  token,
  availableBalanceCents,
  methods,
  onRefreshDashboard,
  onNavigate,
}) => {
  const depositMethods = methods.filter((m) => m.kind === 'deposit' && m.is_active === 1);
  const [methodId, setMethodId] = useState(depositMethods[0]?.id || '');
  const [amountDollars, setAmountDollars] = useState('25');
  const [referenceCode, setReferenceCode] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!methodId && depositMethods.length > 0) {
      setMethodId(depositMethods[0].id);
    }
  }, [depositMethods, methodId]);

  const selectedMethod = depositMethods.find((m) => m.id === methodId) || depositMethods[0];
  const gwCode = (selectedMethod?.currency_code || 'USD').toUpperCase();
  const gwSymbol = selectedMethod?.currency_symbol || '$';
  const gwRate = Number(selectedMethod?.exchange_rate) > 0 ? Number(selectedMethod?.exchange_rate) : 1;
  const minLocal = selectedMethod ? Number(((selectedMethod.min_amount_cents / 100) * gwRate).toFixed(2)) : 5;
  const maxLocal = selectedMethod ? Number(((selectedMethod.max_amount_cents / 100) * gwRate).toFixed(2)) : 5000;

  useEffect(() => {
    if (!selectedMethod) return;
    const suggested = Math.max(minLocal, Number((25 * gwRate).toFixed(0)));
    setAmountDollars(String(suggested));
  }, [selectedMethod?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMethod) return;
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const gatewayAmount = Number(amountDollars);
      const res = await apiRequest<{ deposit: DepositItem }>('/api/deposits', {
        method: 'POST',
        token,
        body: {
          method_id: selectedMethod.id,
          gateway_amount: gatewayAmount,
          reference_code: referenceCode,
          proof_note: proofNote,
        },
      });
      onRefreshDashboard();
      setSuccess(
        res.deposit.status === 'completed'
          ? `${formatCents(res.deposit.amount_cents)} credited to your Available Balance.`
          : `Deposit request ${res.deposit.reference_code} (${formatGatewayAmount(
              gatewayAmount,
              gwSymbol,
              gwCode
            )}) submitted for admin verification.`
      );
      setReferenceCode('');
      setProofNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit deposit.');
    } finally {
      setLoading(false);
    }
  };

  const presetUsdAmounts = [10, 25, 50, 100];
  const convertedUsdEquivalent = Math.round((Number(amountDollars || 0) / gwRate) * 100);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-4 flex items-center justify-between text-white">
          <div>
            <h2 className="font-display text-base font-bold">Add Funds to Available Balance</h2>
            <p className="text-xs text-white/90 mt-0.5">
              Used for publishing micro-job campaigns into escrow.
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-amber-100">Current Balance</div>
            <div className="font-mono text-xl font-bold tabular-nums text-amber-200">
              {formatCents(availableBalanceCents)}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          {success && (
            <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-4">
              <span>{success}</span>
              <button
                type="button"
                onClick={() => onNavigate('deposits')}
                className="text-xs font-semibold underline whitespace-nowrap"
              >
                View Ledger
              </button>
            </div>
          )}

          {depositMethods.length === 0 ? (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
              No deposit gateways are currently enabled. Please contact platform support.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="dep-method" className="block text-sm font-medium text-slate-700 mb-1.5">
                Deposit Method
              </label>
              <select
                id="dep-method"
                value={selectedMethod?.id || ''}
                onChange={(e) => setMethodId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              >
                {depositMethods.map((m) => {
                  const mCode = (m.currency_code || 'USD').toUpperCase();
                  const mSymbol = m.currency_symbol || '$';
                  const mRate = Number(m.exchange_rate) > 0 ? Number(m.exchange_rate) : 1;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({mCode} · {mSymbol}
                      {((m.min_amount_cents / 100) * mRate).toFixed(0)} – {mSymbol}
                      {((m.max_amount_cents / 100) * mRate).toFixed(0)})
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedMethod && (
              <div className="p-4 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-slate-800 leading-relaxed space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-950">Payment Instructions</span>
                  {gwCode !== 'USD' && (
                    <span className="font-mono font-bold text-sky-800 bg-white px-2 py-0.5 rounded border border-amber-200">
                      1 USD = {gwRate} {gwCode} ({gwSymbol})
                    </span>
                  )}
                </div>
                <p>{selectedMethod.instructions}</p>
              </div>
            )}

            <div>
              <label htmlFor="dep-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
                Amount ({gwCode} {gwSymbol})
              </label>
              <div className="flex flex-wrap gap-2 mb-2.5">
                {presetUsdAmounts.map((usdPreset) => {
                  const localVal = String(Math.round(usdPreset * gwRate));
                  return (
                    <button
                      key={usdPreset}
                      type="button"
                      onClick={() => setAmountDollars(localVal)}
                      className={`px-3.5 py-1.5 text-xs font-mono font-semibold rounded-md border transition-colors ${
                        amountDollars === localVal
                          ? 'bg-amber-300 text-slate-950 border-amber-400'
                          : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      {gwSymbol}
                      {localVal}
                    </button>
                  );
                })}
              </div>
              <input
                id="dep-amount"
                type="number"
                min={minLocal}
                max={maxLocal}
                step="any"
                required
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 font-mono">
                <span>
                  Limits: {gwSymbol}
                  {minLocal} – {gwSymbol}
                  {maxLocal} {gwCode}
                </span>
                {gwCode !== 'USD' && (
                  <span className="font-semibold text-emerald-700">
                    Escrow Credit: {formatCents(convertedUsdEquivalent)}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="dep-ref" className="block text-sm font-medium text-slate-700 mb-1.5">
                {selectedMethod?.account_label || 'Transaction Reference'}
              </label>
              <input
                id="dep-ref"
                type="text"
                required={selectedMethod?.is_instant !== 1}
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder={
                  selectedMethod?.is_instant === 1
                    ? 'Auto-generated if left blank'
                    : 'Enter payment reference or TxHash'
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>

            {selectedMethod?.is_instant !== 1 && (
              <div>
                <label htmlFor="dep-note" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Sender Note (optional)
                </label>
                <input
                  id="dep-note"
                  type="text"
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="Account holder name or sender details for faster verification"
                  className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={loading || !selectedMethod}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
              >
                {loading ? 'Processing...' : 'Confirm Deposit'}
              </button>
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const WithdrawalsView: React.FC<{
  token: string;
  onNavigate: (section: NavSection) => void;
}> = ({ token, onNavigate }) => {
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ withdrawals: WithdrawalItem[] }>('/api/withdrawals', { token })
      .then((res) => setWithdrawals(res.withdrawals))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load withdrawals.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex items-center justify-between text-white">
          <h2 className="font-display text-base font-semibold">Withdrawal History</h2>
          <button
            type="button"
            onClick={() => onNavigate('withdrawal-balance')}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap"
          >
            Request Withdrawal
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-sky-50 rounded-lg" />
            ))}
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">No withdrawal requests submitted yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('withdrawal-balance')}
              className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              View Withdrawal Balance
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Method</th>
                  <th className="py-3 px-4">Destination</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {withdrawals.map((wd) => (
                  <tr
                    key={wd.id}
                    className="even:bg-sky-50/70 hover:bg-sky-100/60 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-semibold text-slate-900">{wd.method}</td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">{wd.destination}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                      {formatShortDate(wd.created_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={wd.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                      {formatCents(wd.fee_cents)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono font-bold tabular-nums text-emerald-700">
                      <div>{formatCents(wd.amount_cents)}</div>
                      {wd.gateway_currency && wd.gateway_currency !== 'USD' && wd.gateway_amount ? (
                        <div className="text-[11px] font-semibold text-sky-700">
                          Net {formatGatewayAmount(wd.gateway_amount, wd.gateway_symbol, wd.gateway_currency)}
                        </div>
                      ) : null}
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

interface WithdrawalBalanceProps {
  token: string;
  withdrawalBalanceCents: number;
  availableBalanceCents: number;
  methods: PaymentMethodItem[];
  onRefreshDashboard: () => void;
  onNavigate: (section: NavSection) => void;
}

export const WithdrawalBalanceView: React.FC<WithdrawalBalanceProps> = ({
  token,
  withdrawalBalanceCents,
  availableBalanceCents,
  methods,
  onRefreshDashboard,
  onNavigate,
}) => {
  const withdrawalMethods = methods.filter((m) => m.kind === 'withdrawal' && m.is_active === 1);
  const [methodId, setMethodId] = useState(withdrawalMethods[0]?.id || '');
  const [destination, setDestination] = useState('');
  const [amountDollars, setAmountDollars] = useState('5.00');
  const [transferDollars, setTransferDollars] = useState('5.00');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  useEffect(() => {
    if (!methodId && withdrawalMethods.length > 0) {
      setMethodId(withdrawalMethods[0].id);
    }
  }, [withdrawalMethods, methodId]);

  const selectedMethod =
    withdrawalMethods.find((m) => m.id === methodId) || withdrawalMethods[0];
  const wdCode = (selectedMethod?.currency_code || 'USD').toUpperCase();
  const wdSymbol = selectedMethod?.currency_symbol || '$';
  const wdRate = Number(selectedMethod?.exchange_rate) > 0 ? Number(selectedMethod?.exchange_rate) : 1;
  const wdMinLocal = selectedMethod
    ? Number(((selectedMethod.min_amount_cents / 100) * wdRate).toFixed(2))
    : 5;

  useEffect(() => {
    if (!selectedMethod) return;
    setAmountDollars(String(wdMinLocal));
  }, [selectedMethod?.id]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMethod) return;
    setFeedback(null);
    setLoading(true);
    try {
      await apiRequest('/api/withdrawals', {
        method: 'POST',
        token,
        body: {
          method_id: selectedMethod.id,
          destination,
          gateway_amount: Number(amountDollars),
        },
      });
      setDestination('');
      onRefreshDashboard();
      setFeedback({ type: 'ok', text: 'Withdrawal request submitted to payout queue.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to request withdrawal.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      await apiRequest('/api/wallet/transfer', {
        method: 'POST',
        token,
        body: { amount_cents: Math.round(Number(transferDollars) * 100) },
      });
      onRefreshDashboard();
      setFeedback({
        type: 'ok',
        text: 'Earnings transferred to your employer Available Balance.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to complete transfer.',
      });
    } finally {
      setLoading(false);
    }
  };

  const wdGrossCents = Math.round((Number(amountDollars || 0) / wdRate) * 100);
  const wdFeePercent = selectedMethod ? selectedMethod.fee_percent : 0;
  const wdNetLocal = Number(amountDollars || 0) * (1 - wdFeePercent / 100);

  return (
    <div className="space-y-6">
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
              onClick={() => onNavigate('withdrawals')}
              className="text-xs font-semibold underline whitespace-nowrap"
            >
              View Withdrawals
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form
          onSubmit={handleWithdraw}
          className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card"
        >
          <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-4 flex items-center justify-between text-white">
            <div>
              <h2 className="font-display text-base font-bold">Request Payout</h2>
              <p className="text-xs text-white/90 mt-0.5">
                {selectedMethod
                  ? `Min ${wdSymbol}${wdMinLocal} ${wdCode} · ${selectedMethod.fee_percent}% processing fee`
                  : 'Select an active payout method'}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-amber-100">Withdrawable</div>
              <div className="font-mono text-xl font-bold tabular-nums text-amber-200">
                {formatCents(withdrawalBalanceCents)}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="wd-method" className="block text-sm font-medium text-slate-700 mb-1.5">
                Payout Method
              </label>
              <select
                id="wd-method"
                value={selectedMethod?.id || ''}
                onChange={(e) => setMethodId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              >
                {withdrawalMethods.map((m) => {
                  const mCode = (m.currency_code || 'USD').toUpperCase();
                  const mSymbol = m.currency_symbol || '$';
                  const mRate = Number(m.exchange_rate) > 0 ? Number(m.exchange_rate) : 1;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({mCode} · {m.fee_percent}% fee · Min {mSymbol}
                      {((m.min_amount_cents / 100) * mRate).toFixed(0)})
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedMethod && (
              <div className="p-3.5 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-slate-800 space-y-1">
                {wdCode !== 'USD' && (
                  <div className="font-mono font-bold text-sky-900">
                    Rate: 1 USD = {wdRate} {wdCode} ({wdSymbol})
                  </div>
                )}
                <div>{selectedMethod.instructions}</div>
              </div>
            )}

            <div>
              <label htmlFor="wd-dest" className="block text-sm font-medium text-slate-700 mb-1.5">
                {selectedMethod?.account_label || 'Payout Account'}
              </label>
              <input
                id="wd-dest"
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Enter destination account or address"
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="wd-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
                Amount ({wdCode} {wdSymbol})
              </label>
              <input
                id="wd-amount"
                type="number"
                min={wdMinLocal}
                step="any"
                required
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 font-mono">
                <span>Deducted: {formatCents(wdGrossCents)}</span>
                <span className="font-bold text-emerald-700">
                  Net You Receive: {wdSymbol}
                  {wdNetLocal.toFixed(2)} {wdCode}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !selectedMethod || withdrawalBalanceCents < 100}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              {loading ? 'Submitting...' : 'Submit Withdrawal Request'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleTransfer}
          className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card"
        >
          <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-6 py-4 text-slate-950">
            <h2 className="font-display text-base font-bold">
              Convert Earnings to Employer Balance
            </h2>
            <p className="text-xs text-slate-800 mt-0.5">
              Move funds from Withdrawal Balance to Available Balance with zero fee to post jobs.
            </p>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm bg-sky-50/70 p-4 rounded-lg border border-sky-200">
              <div>
                <div className="text-xs text-slate-500">Withdrawal Balance</div>
                <div className="font-mono font-bold tabular-nums text-emerald-700 mt-1">
                  {formatCents(withdrawalBalanceCents)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Available Balance</div>
                <div className="font-mono font-bold tabular-nums text-sky-900 mt-1">
                  {formatCents(availableBalanceCents)}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="tr-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
                Transfer Amount (USD, min $1.00)
              </label>
              <input
                id="tr-amount"
                type="number"
                min="1"
                step="0.50"
                required
                value={transferDollars}
                onChange={(e) => setTransferDollars(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading || withdrawalBalanceCents < 100}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
            >
              Transfer to Available Balance
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
