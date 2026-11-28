import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, Plus, X } from 'lucide-react';
import { apiRequest, formatCents, formatShortDate } from '../lib/api';
import type { FaqItem, ReferredUserItem, SupportMessageItem, UserProfile } from '../types';
import { StatusText } from './DashboardHome';

export const ReferralsView: React.FC<{ token: string }> = ({ token }) => {
  const [referralCode, setReferralCode] = useState('');
  const [referralPercent, setReferralPercent] = useState(5);
  const [totalCommission, setTotalCommission] = useState(0);
  const [referred, setReferred] = useState<ReferredUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiRequest<{
      referral_code: string;
      referral_percent?: number;
      total_commission_cents: number;
      referred_users: ReferredUserItem[];
    }>('/api/referrals', { token })
      .then((res) => {
        setReferralCode(res.referral_code);
        setReferralPercent(res.referral_percent ?? 5);
        setTotalCommission(res.total_commission_cents);
        setReferred(res.referred_users);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load referrals.'))
      .finally(() => setLoading(false));
  }, []);

  const referralLink =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/?ref=${referralCode}`
      : referralCode;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked fallback ignored safely
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white">
          <h2 className="font-display text-base font-bold">
            Earn {referralPercent}% Referral Commission
          </h2>
        </div>
        <div className="p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <p className="text-sm text-slate-600 max-w-xl">
            Share your referral code or link. Whenever someone joins using your code and completes an approved task, {referralPercent}% of their task reward credits to your Withdrawal Balance.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 bg-sky-50 border border-sky-200 rounded-lg font-mono text-sm font-semibold text-sky-950">
              {referralCode || '...'}
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="px-4 py-2.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-sm font-semibold rounded-lg shadow-xs transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied Link' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-sky-500 to-cyan-600 text-white rounded-xl p-5 luminous-tile">
          <div className="text-xs font-semibold text-sky-100">Referred Members</div>
          <div className="font-mono text-3xl font-bold tabular-nums mt-1">{referred.length}</div>
        </div>
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-xl p-5 luminous-tile">
          <div className="text-xs font-semibold text-emerald-100">Total Commission Earned</div>
          <div className="font-mono text-3xl font-bold tabular-nums text-amber-200 mt-1">
            {formatCents(totalCommission)}
          </div>
        </div>
      </div>

      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white">
          <h3 className="font-display text-base font-semibold">Referred Users</h3>
        </div>
        {loading ? (
          <div className="p-6 h-24 bg-sky-50" />
        ) : referred.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No referred users have joined with your code yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-semibold text-white">
                  <th className="py-3 px-6">Username</th>
                  <th className="py-3 px-4">Country</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-6 text-right">Commission Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 text-sm">
                {referred.map((u) => (
                  <tr key={u.id} className="even:bg-sky-50/70 hover:bg-sky-100/60">
                    <td className="py-3.5 px-6 font-semibold text-slate-900">{u.username}</td>
                    <td className="py-3.5 px-4 text-slate-600">{u.country}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                      {formatShortDate(u.created_at)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono font-semibold tabular-nums text-emerald-700">
                      {formatCents(u.commission_earned_cents)}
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

export const SupportView: React.FC<{
  token: string;
  onRefreshDashboard: () => void;
}> = ({ token, onRefreshDashboard }) => {
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [selected, setSelected] = useState<SupportMessageItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ messages: SupportMessageItem[] }>('/api/support', { token });
      setMessages(res.messages);
      if (!selected && res.messages.length > 0) {
        await selectThread(res.messages[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support threads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const selectThread = async (msg: SupportMessageItem) => {
    setSelected(msg);
    if (msg.is_read === 0) {
      try {
        await apiRequest(`/api/support/${msg.id}/read`, { method: 'POST', token });
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, is_read: 1 } : m))
        );
        onRefreshDashboard();
      } catch {
        // ignore non-fatal read receipt error
      }
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: SupportMessageItem }>('/api/support', {
        method: 'POST',
        token,
        body: { subject, category, body },
      });
      setComposerOpen(false);
      setSubject('');
      setBody('');
      setMessages((prev) => [res.message, ...prev]);
      setSelected(res.message);
      onRefreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {error && !composerOpen && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex items-center justify-between text-white">
          <h2 className="font-display text-base font-semibold">Support Messages</h2>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Message</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-sky-100">
          <div className="lg:col-span-5">
            {loading ? (
              <div className="p-5 h-36 bg-sky-50" />
            ) : messages.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No support conversations yet.
              </div>
            ) : (
              <ul className="divide-y divide-sky-100">
                {messages.map((msg) => (
                  <li key={msg.id}>
                    <button
                      type="button"
                      onClick={() => selectThread(msg)}
                      className={`w-full text-left p-4 transition-colors ${
                        selected?.id === msg.id ? 'bg-sky-100/70' : 'hover:bg-sky-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {msg.subject}
                        </span>
                        {msg.is_read === 0 && (
                          <span className="text-xs font-semibold text-emerald-700 shrink-0">
                            Unread
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {msg.category} · {formatShortDate(msg.updated_at)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-7 p-6 min-h-[260px]">
            {selected ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-sky-100 pb-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {selected.subject}
                    </h3>
                    <div className="text-xs text-slate-500 mt-1">
                      {selected.category} · {formatShortDate(selected.created_at)}
                    </div>
                  </div>
                  <StatusText status={selected.status} />
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-sky-50/60 border border-sky-200">
                    <div className="text-xs font-semibold text-sky-900 mb-1">Your message</div>
                    <p className="text-sm text-slate-800 leading-relaxed">{selected.body}</p>
                  </div>

                  {selected.reply_body && (
                    <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
                      <div className="text-xs font-semibold text-emerald-800 mb-1">
                        Support Reply
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed">{selected.reply_body}</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 py-12">
                Select a support conversation to view details.
              </div>
            )}
          </div>
        </div>
      </div>

      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-sky-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">New Support Message</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-1.5 text-white/80 hover:text-white rounded-lg"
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
                <label htmlFor="sup-subj" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Subject
                </label>
                <input
                  id="sup-subj"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of your question"
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="sup-cat" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="sup-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                >
                  <option value="General">General</option>
                  <option value="Billing & Payouts">Billing &amp; Payouts</option>
                  <option value="Task Verification">Task Verification</option>
                  <option value="Account Security">Account Security</option>
                </select>
              </div>

              <div>
                <label htmlFor="sup-body" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Message
                </label>
                <textarea
                  id="sup-body"
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Describe your issue with any relevant task or reference IDs..."
                  className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-sky-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
                >
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const FaqView: React.FC<{ faqs: FaqItem[] }> = ({ faqs }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [query, setQuery] = useState('');

  const filtered = faqs
    .filter((item) => item.is_active !== 0)
    .filter(
      (item) =>
        item.question.toLowerCase().includes(query.toLowerCase()) ||
        item.answer.toLowerCase().includes(query.toLowerCase())
    );

  return (
    <div className="max-w-3xl space-y-5">
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white">
          <h2 className="font-display text-base font-semibold">Frequently Asked Questions</h2>
        </div>

        <div className="p-4 border-b border-sky-100 bg-sky-50/40">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter frequently asked questions..."
            className="w-full px-4 py-2.5 text-sm bg-white border border-sky-200 rounded-lg text-slate-900"
          />
        </div>

        <div className="divide-y divide-sky-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No matching questions found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-sky-50/70 transition-colors"
                  >
                    <span className="font-semibold text-sm text-slate-900">{item.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-sky-600 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const ProfileView: React.FC<{
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}> = ({ token, user, onUserUpdated }) => {
  const [fullName, setFullName] = useState(user.full_name);
  const [country, setCountry] = useState(user.country);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setProfileError(null);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/me', {
        method: 'PATCH',
        token,
        body: { full_name: fullName, country },
      });
      onUserUpdated(res.user);
      setNotice('Account profile updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassNotice(null);
    setSavingPass(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/me/password', {
        method: 'POST',
        token,
        body: {
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
      });
      setPassNotice(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPassError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-4 text-white">
          <h2 className="font-display text-base font-bold">Account Details</h2>
          <p className="text-xs text-white/90 mt-0.5">
            Signed in as <span className="font-mono">@{user.username}</span> ({user.email})
          </p>
        </div>

        <div className="p-6 space-y-5">
          {profileError && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {profileError}
            </div>
          )}
          {notice && (
            <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {notice}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="prof-country"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Country
              </label>
              <input
                id="prof-country"
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs transition-all"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-600 to-blue-700 px-6 py-4 text-white">
          <h2 className="font-display text-base font-bold">Password &amp; Security</h2>
          <p className="text-xs text-sky-100 mt-0.5">
            Update your account password anytime to protect your balance.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {passError && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {passError}
            </div>
          )}
          {passNotice && (
            <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {passNotice}
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label htmlFor="cur-pass" className="block text-sm font-medium text-slate-700 mb-1.5">
                Current Password
              </label>
              <input
                id="cur-pass"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="new-pass" className="block text-sm font-medium text-slate-700 mb-1.5">
                New Password (min 8 chars)
              </label>
              <input
                id="new-pass"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="conf-pass"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="conf-pass"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPass}
                className="px-5 py-2.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 disabled:opacity-60 text-slate-950 text-sm font-bold rounded-lg shadow-xs transition-all"
              >
                {savingPass ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
