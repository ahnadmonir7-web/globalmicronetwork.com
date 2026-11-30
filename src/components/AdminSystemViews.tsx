import React, { useEffect, useState } from 'react';
import { CheckCircle2, Coins, KeyRound, Mail, Pencil, Plus, ShieldAlert, Trash2, Upload, UserCheck, X } from 'lucide-react';
import { apiRequest, DEFAULT_CURRENCIES, formatShortDate } from '../lib/api';
import type { CurrencyConfig, FaqItem, SiteSettings, SupportMessageItem, UserProfile } from '../types';
import { StatusText } from './DashboardHome';

export const AdminComplaintsView: React.FC<{
  token: string;
  onRefreshOverview: () => void;
}> = ({ token, onRefreshOverview }) => {
  const [items, setItems] = useState<SupportMessageItem[]>([]);
  const [selected, setSelected] = useState<SupportMessageItem | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [replyText, setReplyText] = useState('');
  const [closeAfter, setCloseAfter] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ complaints: SupportMessageItem[] }>(
        `/api/admin/complaints?status=${statusFilter}`,
        { token }
      );
      setItems(res.complaints);
      if (res.complaints.length > 0 && !selected) {
        setSelected(res.complaints[0]);
        setReplyText(res.complaints[0].reply_body || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSending(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/complaints/${selected.id}/reply`, {
        method: 'POST',
        token,
        body: {
          reply_body: replyText,
          status: closeAfter ? 'closed' : 'answered',
        },
      });
      await load();
      onRefreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
      <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
        <h2 className="font-display text-base font-semibold">Complaints &amp; Support</h2>
        <div className="flex items-center gap-1 p-1 bg-sky-900/20 border border-white/25 rounded-lg">
          {['all', 'open', 'answered', 'closed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-white text-sky-950 shadow-xs'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-sky-100">
        <div className="lg:col-span-5">
          {loading ? (
            <div className="p-6 h-36 bg-sky-50" />
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No complaints or support threads in this view.
            </div>
          ) : (
            <ul className="divide-y divide-sky-100">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setReplyText(item.reply_body || '');
                    }}
                    className={`w-full text-left p-4 transition-colors ${
                      selected?.id === item.id ? 'bg-sky-100/70' : 'hover:bg-sky-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {item.subject}
                      </span>
                      <StatusText status={item.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      @{item.username} · {item.category} · {formatShortDate(item.updated_at)}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 p-6">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          {selected ? (
            <form onSubmit={handleReply} className="space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-sky-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {selected.subject}
                    </h3>
                    {selected.category === 'Public Inquiry' && (
                      <span className="px-2 py-0.5 rounded bg-amber-200 text-slate-900 text-[11px] font-bold">
                        Public Visitor Inquiry
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {selected.category === 'Public Inquiry'
                      ? 'Submitted via Public Support Desk'
                      : `From @${selected.username} (${selected.email})`}{' '}
                    · {selected.category}
                  </div>
                </div>
                <StatusText status={selected.status} />
              </div>

              <div className="p-4 rounded-lg bg-sky-50/60 border border-sky-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {selected.body}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Administrator Reply
                </label>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a clear resolution or update for the member..."
                  className="w-full px-3.5 py-2.5 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={closeAfter}
                    onChange={(e) => setCloseAfter(e.target.checked)}
                    className="rounded border-sky-300 text-emerald-600"
                  />
                  <span>Mark ticket as closed</span>
                </label>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
                >
                  {sending ? 'Sending...' : 'Send Reply'}
                </button>
              </div>
            </form>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Select a complaint or support thread to respond.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsView: React.FC<{
  token: string;
  initialSettings: SiteSettings;
  currencies?: CurrencyConfig[];
  onSaved: () => void;
  onOpenCurrencies?: () => void;
}> = ({ token, initialSettings, currencies = DEFAULT_CURRENCIES, onSaved, onOpenCurrencies }) => {
  const [siteName, setSiteName] = useState(initialSettings.site_name || 'globalmicronetwork.com');
  const [tagline, setTagline] = useState(initialSettings.tagline || '');
  const [logoUrl, setLogoUrl] = useState(initialSettings.logo_url || '');
  const [bannerUrl, setBannerUrl] = useState(initialSettings.banner_url || '');
  const [heroTitle, setHeroTitle] = useState(initialSettings.hero_title || '');
  const [heroSubtitle, setHeroSubtitle] = useState(initialSettings.hero_subtitle || '');
  const [referralPercent, setReferralPercent] = useState(initialSettings.referral_percent || '5');
  const [requireJobApproval, setRequireJobApproval] = useState(
    initialSettings.require_job_approval === '1'
  );
  const [defaultCurrency, setDefaultCurrency] = useState(
    initialSettings.default_currency || 'USD'
  );
  const [supportEmail, setSupportEmail] = useState(
    initialSettings.support_email || 'support@globalmicronetwork.com'
  );
  const [maintenanceMode, setMaintenanceMode] = useState(
    initialSettings.maintenance_mode === '1'
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    initialSettings.maintenance_message ||
      'Scheduled maintenance is underway. Withdrawals and job approvals resume shortly.'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setSiteName(initialSettings.site_name || 'globalmicronetwork.com');
    setTagline(initialSettings.tagline || '');
    setLogoUrl(initialSettings.logo_url || '');
    setBannerUrl(initialSettings.banner_url || '');
    setHeroTitle(initialSettings.hero_title || '');
    setHeroSubtitle(initialSettings.hero_subtitle || '');
    setReferralPercent(initialSettings.referral_percent || '5');
    setRequireJobApproval(initialSettings.require_job_approval === '1');
    setDefaultCurrency(initialSettings.default_currency || 'USD');
    setSupportEmail(initialSettings.support_email || 'support@globalmicronetwork.com');
    setMaintenanceMode(initialSettings.maintenance_mode === '1');
    setMaintenanceMessage(
      initialSettings.maintenance_message ||
        'Scheduled maintenance is underway. Withdrawals and job approvals resume shortly.'
    );
  }, [initialSettings]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 1_200_000) {
      setError('Uploaded image must be under 1.2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError(null);
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token,
        body: {
          site_name: siteName,
          tagline,
          logo_url: logoUrl,
          banner_url: bannerUrl,
          hero_title: heroTitle,
          hero_subtitle: heroSubtitle,
          referral_percent: Number(referralPercent),
          require_job_approval: requireJobApproval,
          default_currency: defaultCurrency,
          support_email: supportEmail,
          maintenance_mode: maintenanceMode,
          maintenance_message: maintenanceMessage,
        },
      });
      setSavedMsg('Website branding, currency display, and platform rules saved.');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {savedMsg}
        </div>
      )}

      {/* Brand Identity & Logo */}
      <section className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-white">
          <h2 className="font-display text-base font-semibold">Website Identity &amp; Logo</h2>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Website Name
              </label>
              <input
                type="text"
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-8 space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Website Logo (Image URL or Upload PNG/JPG/WebP)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... or upload an image file"
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
                <label className="px-3.5 py-2 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleFileUpload(e, setLogoUrl)}
                    className="hidden"
                  />
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="px-3 py-2 text-xs text-slate-600 hover:text-red-700 bg-sky-50/40 border border-sky-200 rounded-lg"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="sm:col-span-4 flex justify-start sm:justify-end">
              <div className="w-20 h-20 rounded-xl border border-sky-200 bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center overflow-hidden shadow-xs">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-white font-bold text-lg">
                    {siteName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Login & Showcase Banner */}
      <section className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-cyan-500 to-sky-500 px-6 py-3.5 text-white">
          <h2 className="font-display text-base font-semibold">Banner &amp; Landing Copy</h2>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Banner Image (URL or Upload)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder="/src/assets/images/auth_workspace_hero_1795761808202.jpg"
                className="flex-1 min-w-[200px] px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
              <label className="px-3.5 py-2 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Banner</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleFileUpload(e, setBannerUrl)}
                  className="hidden"
                />
              </label>
            </div>
            {bannerUrl && (
              <div className="mt-3 h-36 rounded-lg overflow-hidden border border-sky-200 bg-sky-100">
                <img
                  src={bannerUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Hero Headline</label>
            <input
              type="text"
              required
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Hero Subtitle
            </label>
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* Marketplace Rules & Currency Display */}
      <section className="bg-white border border-amber-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-6 py-3.5 text-slate-950 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">Marketplace Rules, Currency &amp; Maintenance</h2>
          {onOpenCurrencies && (
            <button
              type="button"
              onClick={onOpenCurrencies}
              className="px-3 py-1 bg-slate-950 hover:bg-slate-800 text-amber-300 text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Manage Currencies &amp; BDT Rates</span>
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Platform Display Currency
              </label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg font-medium"
              >
                {currencies
                  .filter((c) => c.is_active)
                  .map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.symbol} {c.code} — {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Support Contact Email
              </label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="support@globalmicronetwork.com"
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Referral Commission (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                required
                value={referralPercent}
                onChange={(e) => setReferralPercent(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-sky-50/60 border border-sky-200 cursor-pointer">
              <input
                type="checkbox"
                checked={requireJobApproval}
                onChange={(e) => setRequireJobApproval(e.target.checked)}
                className="mt-0.5 rounded border-sky-300 text-emerald-600"
              />
              <span className="text-sm text-slate-700">
                Require admin approval before user-created jobs appear on Find Jobs
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50/60 border border-rose-200 cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="mt-0.5 rounded border-rose-300 text-rose-600"
              />
              <span className="text-sm text-slate-800">
                <strong>Maintenance Notice Mode</strong> — Display maintenance banner to visitors and members
              </span>
            </label>
          </div>

          {maintenanceMode && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Maintenance Notice Message
              </label>
              <input
                type="text"
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-rose-50/50 border border-rose-200 rounded-lg"
              />
            </div>
          )}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
        >
          {saving ? 'Saving Settings...' : 'Save Platform Settings'}
        </button>
      </div>
    </form>
  );
};

export const AdminAccountView: React.FC<{
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile, newToken?: string) => void;
}> = ({ token, user, onUserUpdated }) => {
  const [fullName, setFullName] = useState(user.full_name);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(user.full_name);
    setUsername(user.username);
    setEmail(user.email);
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/admin/account', {
        method: 'PATCH',
        token,
        body: {
          full_name: fullName,
          username,
          email,
          current_password: currentPassword || undefined,
          new_password: newPassword || undefined,
        },
      });
      onUserUpdated(res.user, res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSavedMsg('Administrator profile, email, and credentials updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update admin account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
        <div className="bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 px-6 py-4 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-display text-base font-bold">
                Admin Profile, Email &amp; Login Security
              </h2>
              <p className="text-xs text-white/90">
                Change your administrator display name, login username, email address, and password.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded bg-amber-300 text-slate-950 text-xs font-extrabold uppercase">
            Active Admin
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {savedMsg && (
            <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Admin Full Name
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Admin Login Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-sky-100 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Change Password &amp; Verification</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current password is required when updating your username, email, or setting a new password. Leave new password blank to keep your current one.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current admin password to confirm changes"
                className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  New Password (optional)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
            >
              {saving ? 'Updating Admin Account...' : 'Save Admin Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const AdminFaqView: React.FC<{
  token: string;
  onChanged: () => void;
}> = ({ token, onChanged }) => {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FaqItem | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ faqs: FaqItem[] }>('/api/admin/faqs', { token });
      setFaqs(res.faqs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load FAQs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setQuestion('');
    setAnswer('');
    setSortOrder(String(faqs.length + 1));
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: FaqItem) => {
    setEditing(item);
    setQuestion(item.question);
    setAnswer(item.answer);
    setSortOrder(String(item.sort_order));
    setIsActive(item.is_active === 1);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const body = {
        question,
        answer,
        sort_order: Number(sortOrder),
        is_active: isActive,
      };
      if (editing) {
        await apiRequest(`/api/admin/faqs/${editing.id}`, { method: 'PATCH', token, body });
      } else {
        await apiRequest('/api/admin/faqs', { method: 'POST', token, body });
      }
      setModalOpen(false);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save FAQ.');
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setError(null);
    try {
      await apiRequest(`/api/admin/faqs/${id}`, { method: 'DELETE', token });
      setConfirmDeleteId(null);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete FAQ.');
    }
  };

  return (
    <div className="bg-white border border-sky-200 rounded-xl overflow-hidden luminous-card">
      <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 px-6 py-3.5 flex items-center justify-between text-white">
        <h2 className="font-display text-base font-semibold">Manage F.A.Q</h2>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-1.5 bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add F.A.Q</span>
        </button>
      </div>

      {error && !modalOpen && (
        <div className="m-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="divide-y divide-sky-100">
        {loading ? (
          <div className="p-6 h-32 bg-sky-50" />
        ) : (
          faqs.map((item) => (
            <div key={item.id} className="p-5 even:bg-sky-50/60 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900">
                  #{item.sort_order} · {item.question}
                </div>
                <p className="text-sm text-slate-600">{item.answer}</p>
              </div>
              <div className="inline-flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="p-1.5 bg-sky-100 hover:bg-sky-200 text-sky-900 rounded-md"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className={`px-2 py-1.5 border rounded-md transition-colors text-xs font-semibold inline-flex items-center gap-1 ${
                    confirmDeleteId === item.id
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {confirmDeleteId === item.id && <span>Confirm</span>}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-950/50 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="bg-white border border-sky-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl"
          >
            <div className="bg-gradient-to-r from-sky-500 to-emerald-500 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editing ? 'Edit F.A.Q' : 'Add F.A.Q'}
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
                <label className="block text-sm font-medium text-slate-700 mb-1">Question</label>
                <input
                  type="text"
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Answer</label>
                <textarea
                  rows={4}
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-sky-50/40 border border-sky-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-sky-300 text-emerald-600"
                  />
                  <span className="text-sm text-slate-700">Visible to users</span>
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
                  Save F.A.Q
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
