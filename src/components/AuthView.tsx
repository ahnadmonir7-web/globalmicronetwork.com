import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { BootstrapPayload, UserProfile } from '../types';
import { LanguageSwitcher } from './GoogleTranslator';

export type AuthMode = 'login' | 'register' | 'forgot';

interface AuthViewProps {
  bootstrap: BootstrapPayload | null;
  portal?: 'user' | 'admin';
  initialMode?: AuthMode;
  initialReferrer?: string;
  onBackToHome?: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onRefreshBootstrap: () => void;
}

const COUNTRIES = [
  'Bangladesh',
  'Canada',
  'Germany',
  'India',
  'Indonesia',
  'Nigeria',
  'Pakistan',
  'Philippines',
  'United Kingdom',
  'United States',
  'Vietnam',
  'Other',
];

export const AuthView: React.FC<AuthViewProps> = ({
  bootstrap,
  portal = 'user',
  initialMode = 'login',
  initialReferrer = '',
  onBackToHome,
  onAuthenticated,
  onRefreshBootstrap,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [adminLoginType, setAdminLoginType] = useState<'credentials' | 'passcode'>('credentials');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [country, setCountry] = useState('');
  const [referrer, setReferrer] = useState(initialReferrer);

  // Forgot password field
  const [forgotEmail, setForgotEmail] = useState('');

  // Admin credential & claim fields
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminLoginPassword, setAdminLoginPassword] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  const siteName = bootstrap?.settings?.site_name || 'globalmicronetwork.com';
  const bannerUrl = bootstrap?.settings?.banner_url || '';
  const logoUrl = bootstrap?.settings?.logo_url || '';
  const heroSubtitle =
    bootstrap?.settings?.hero_subtitle ||
    'Verified micro-tasks and escrow payouts in one bright workspace.';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password: loginPassword },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: {
          full_name: fullName,
          username,
          email,
          password: regPassword,
          confirm_password: confirmPassword,
          country,
          referrer,
        },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: forgotEmail },
      });
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/claim', {
        method: 'POST',
        body: {
          full_name: adminFullName,
          username: adminUsername,
          email: adminEmail,
          password: adminPassword,
        },
      });
      onRefreshBootstrap();
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim admin account.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>(
        '/api/admin/passcode-login',
        {
          method: 'POST',
          body: { passcode: adminPasscode },
        }
      );
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin passcode.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/login', {
        method: 'POST',
        body: { identifier: adminIdentifier, password: adminLoginPassword },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-sky-300 via-cyan-200 to-emerald-200 flex items-center justify-center p-4 sm:p-8">
      {/* Soft atmospheric light blooms */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-yellow-200/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-sky-400/45 blur-3xl"
      />
      {bannerUrl && !imgFailed && (
        <img
          src={bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15 mix-blend-soft-light"
        />
      )}

      {/* Centered Luminous Auth Card matching reference layout */}
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-3 flex items-center justify-between gap-2">
          {onBackToHome ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white text-sky-950 text-xs font-semibold border border-white shadow-xs transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to <span className="notranslate">{siteName}</span> Home</span>
            </button>
          ) : (
            <span />
          )}
          <LanguageSwitcher variant="card" />
        </div>
        <div className="rounded-xl overflow-hidden bg-gradient-to-b from-lime-200/95 via-emerald-100/95 to-sky-200/95 border border-white/80 shadow-[0_22px_55px_rgba(14,165,233,0.28)] backdrop-blur-md">
          {/* Card Brand Heading */}
          <div className="px-7 pt-7 pb-5 border-b border-sky-900/10 text-center">
            <div className="inline-flex items-center justify-center gap-3">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt={siteName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover border border-white/80 shadow-xs shrink-0"
                />
              )}
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 notranslate">
                {siteName}
              </h1>
            </div>
            <p className="text-xs font-medium text-sky-950/75 mt-1.5">{heroSubtitle}</p>
          </div>

          <div className="px-7 py-6">
            {error && (
              <div
                role="alert"
                className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 shadow-xs"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="mb-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2.5 shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {portal === 'admin' ? (
              bootstrap === null ? (
                <div className="py-8 text-center text-sm font-medium text-sky-950">
                  Checking administrator setup status...
                </div>
              ) : (
              <>
                {!bootstrap.admin_claimed && !bootstrap.admin_passcode_configured ? (
                  <>
                    <div className="text-center mb-4">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900 mb-1">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>Initial Server Setup</span>
                      </div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Create Sole Administrator Account
                      </h2>
                      <p className="text-xs text-slate-600 mt-1">
                        This one-time setup locks permanently once an administrator is created.
                      </p>
                    </div>

                    <form onSubmit={handleAdminClaim} className="space-y-3">
                      <input
                        id="adm-name"
                        type="text"
                        required
                        value={adminFullName}
                        onChange={(e) => setAdminFullName(e.target.value)}
                        placeholder="Administrator Full Name"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                      <input
                        id="adm-user"
                        type="text"
                        required
                        value={adminUsername}
                        onChange={(e) => setAdminUsername(e.target.value)}
                        placeholder="Admin Username"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                      <input
                        id="adm-email"
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="Admin Email"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                      <input
                        id="adm-pass"
                        type="password"
                        required
                        minLength={8}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Strong Password (min 8 characters)"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/35"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm"
                      >
                        {loading ? 'Creating Admin...' : 'Setup & Lock Admin Console'}
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <div className="text-center mb-4">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900 mb-1">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>Restricted Administrator Portal</span>
                      </div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Sign in with Administrator Account
                      </h2>
                    </div>

                    {bootstrap?.admin_passcode_configured && (
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/75 border border-white rounded-lg mb-4">
                        <button
                          type="button"
                          onClick={() => {
                            setAdminLoginType('credentials');
                            setError(null);
                          }}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            adminLoginType === 'credentials'
                              ? 'bg-sky-600 text-white shadow-xs'
                              : 'text-sky-950 hover:bg-white'
                          }`}
                        >
                          Credentials
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminLoginType('passcode');
                            setError(null);
                          }}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            adminLoginType === 'passcode'
                              ? 'bg-sky-600 text-white shadow-xs'
                              : 'text-sky-950 hover:bg-white'
                          }`}
                        >
                          Passcode
                        </button>
                      </div>
                    )}

                    {adminLoginType === 'passcode' && bootstrap?.admin_passcode_configured ? (
                      <form onSubmit={handleAdminPasscode} className="space-y-3.5">
                        <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                          <input
                            id="admin-passcode"
                            type="password"
                            required
                            value={adminPasscode}
                            onChange={(e) => setAdminPasscode(e.target.value)}
                            placeholder="Enter ADMIN_PASSCODE"
                            aria-label="Admin Passcode"
                            className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                          />
                          <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </span>
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all"
                        >
                          {loading ? 'Verifying...' : 'Open Admin Console'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleAdminCredentialLogin} className="space-y-3.5">
                        <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                          <input
                            id="adm-login-id"
                            type="text"
                            required
                            autoComplete="username"
                            value={adminIdentifier}
                            onChange={(e) => setAdminIdentifier(e.target.value)}
                            placeholder="Admin Username or Email"
                            aria-label="Admin Username or Email"
                            className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                          />
                          <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                          </span>
                        </div>

                        <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                          <input
                            id="adm-login-pass"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={adminLoginPassword}
                            onChange={(e) => setAdminLoginPassword(e.target.value)}
                            placeholder="Admin Password"
                            aria-label="Admin Password"
                            className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="px-2.5 text-slate-400 hover:text-slate-700 bg-white"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                            <Lock className="w-4 h-4" />
                          </span>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2"
                        >
                          <span>{loading ? 'Verifying...' : 'Sign In to Admin Console'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                  </>
                )}
              </>
              )
            ) : mode === 'login' && (
              <>
                <h2 className="text-center text-sm font-semibold text-slate-900 mb-5">
                  Sign in to your account
                </h2>

                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35 focus-within:border-sky-500">
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Username or Email"
                      aria-label="Username or Email"
                      className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Mail className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35 focus-within:border-sky-500">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Password"
                      aria-label="Password"
                      className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="px-2.5 text-slate-400 hover:text-slate-700 bg-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="my-4 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white text-sm font-semibold rounded-lg shadow-sm transition-all whitespace-nowrap"
                  >
                    Create Free Account
                  </button>

                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="w-full py-2 px-3 bg-white/85 hover:bg-white text-sky-900 border border-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    Forgot Password ?
                  </button>
                </div>
              </>
            )}

            {mode === 'register' && (
              <>
                <h2 className="text-center text-sm font-semibold text-slate-900 mb-4">
                  Register a new account
                </h2>

                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      aria-label="Full Name"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <User className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username"
                      aria-label="Username"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email address"
                      aria-label="Email address"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Mail className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Password (min 8 characters)"
                      aria-label="Password"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm Password"
                      aria-label="Confirm Password"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <select
                      id="reg-country"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      aria-label="Select Country"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 focus:outline-none"
                    >
                      <option value="">Select Country</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Globe className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="reg-referrer"
                      type="text"
                      value={referrer}
                      onChange={(e) => setReferrer(e.target.value)}
                      placeholder="Referrer Username (if any)"
                      aria-label="Referrer Username"
                      className="flex-1 px-3.5 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-10 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Users className="w-4 h-4" />
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all whitespace-nowrap"
                  >
                    {loading ? 'Creating account...' : 'Register'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mt-3 w-full py-2 px-3 bg-white/85 hover:bg-white text-sky-900 border border-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </>
            )}

            {portal === 'user' && mode === 'forgot' && (
              <>
                <h2 className="text-center text-sm font-semibold text-slate-900 mb-1">
                  Reset your password
                </h2>
                <p className="text-center text-xs text-slate-700 mb-4">
                  Enter your registered email address to request account recovery.
                </p>

                <form onSubmit={handleForgot} className="space-y-3.5">
                  <div className="flex rounded-lg overflow-hidden bg-white border border-sky-200/90 shadow-xs focus-within:ring-2 focus-within:ring-sky-500/35">
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-label="Email address"
                      className="flex-1 px-3.5 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <span className="w-11 flex items-center justify-center bg-sky-50 border-l border-sky-100 text-sky-700 shrink-0">
                      <Mail className="w-4 h-4" />
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-400 hover:to-yellow-400 disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-lg shadow-sm transition-all whitespace-nowrap"
                  >
                    {loading ? 'Submitting...' : 'Request Recovery'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mt-3 w-full py-2 px-3 bg-white/85 hover:bg-white text-sky-900 border border-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
