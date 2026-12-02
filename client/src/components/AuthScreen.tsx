import React, { useState } from 'react';
import {
  Gavel,
  Mic,
  Trophy,
  Users,
  ShieldCheck,
  ArrowRight,
  BadgeCheck,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FRANCHISES } from '../types';
import { FRANCHISE_CARD_THEMES, FranchiseLogo } from '../utils/franchiseAssets';

export const AuthScreen: React.FC = () => {
  const { login, register, guestJoin } = useAuth();
  const [mode, setMode] = useState<'guest' | 'login' | 'register'>('guest');
  const [guestName, setGuestName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await guestJoin(guestName.trim() || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        username,
        email,
        password,
        displayName: displayName.trim() || username,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-10">
      {/* Broadcast Top Event Ribbon */}
      <div className="broadcast-chyron mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded bg-rose-600 px-2 py-0.5 font-display text-[11px] font-black uppercase tracking-widest text-white">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE ARENA
          </span>
          <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
            TATA IPL 2026 MEGA AUCTION • FRANCHISE WAR ROOM
          </span>
        </div>
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
          SALARY CAP ₹120.00 CR • 588 REGISTERED PLAYERS
        </span>
      </div>

      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* Left Studio Showcase */}
        <div className="space-y-6 lg:col-span-7">
          <div className="glass-panel-elevated relative overflow-hidden rounded-2xl p-6 sm:p-8">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-500" />

            <h1 className="font-display text-4xl font-black uppercase leading-[0.98] tracking-tight text-white sm:text-6xl">
              ENTER THE{' '}
              <span className="gold-gradient-text">OFFICIAL IPL</span>{' '}
              AUCTION HALL
            </h1>

            <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
              Command one of the <strong className="text-white">10 IPL Franchises</strong> at the live auction table.
              Manage pre-auction retentions, deploy <strong className="text-amber-300">Right-To-Match (RTM)</strong> cards,
              compete on the real-time shot clock with voice comms, and simulate the entire season & playoffs.
            </p>

            {/* Architectural Telemetry Bar */}
            <div className="mt-6 grid grid-cols-2 divide-y sm:divide-y-0 sm:grid-cols-4 sm:divide-x divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-[#040917]">
              <div className="p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                  <Users className="h-3.5 w-3.5" />
                  <span>Tables</span>
                </div>
                <div className="mt-1 font-display text-2xl font-black text-white">10 TEAMS</div>
                <div className="text-[11px] text-slate-400">Humans + AI GMs</div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                  <Gavel className="h-3.5 w-3.5" />
                  <span>Catalog</span>
                </div>
                <div className="mt-1 font-display text-2xl font-black text-white">588 STARS</div>
                <div className="text-[11px] text-slate-400">Capped & Uncapped</div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-emerald-300">
                  <Mic className="h-3.5 w-3.5" />
                  <span>Comms</span>
                </div>
                <div className="mt-1 font-display text-2xl font-black text-white">HYBRID SFU</div>
                <div className="text-[11px] text-slate-400">Mobile + Desktop Voice</div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-purple-300">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Season</span>
                </div>
                <div className="mt-1 font-display text-2xl font-black text-white">XI SOLVER</div>
                <div className="text-[11px] text-slate-400">League & Playoffs</div>
              </div>
            </div>
          </div>

          {/* 10 Official Franchise Desk Plates */}
          <div className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-display text-sm font-black uppercase tracking-wider text-slate-200">
                Participating IPL Franchises
              </span>
              <span className="font-mono text-[10px] font-bold uppercase text-amber-300">
                Season 2026 Roster Cap: 25
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {FRANCHISES.map((f) => {
                const theme = FRANCHISE_CARD_THEMES[f.code];
                return (
                  <div
                    key={f.code}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#040917]/90 px-2.5 py-2"
                    style={{ borderLeftWidth: '3px', borderLeftColor: f.primaryColor }}
                  >
                    <FranchiseLogo teamCode={f.code} size="xs" />
                    <div className="min-w-0">
                      <div className="font-display text-xs font-black tracking-wide text-white">
                        {f.code}
                      </div>
                      <div className={`truncate text-[9px] font-bold ${theme.sloganText}`}>
                        {f.tagline}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Official Franchise Manager Accreditation Pass */}
        <div className="lg:col-span-5">
          <div className="glass-panel-elevated overflow-hidden rounded-2xl">
            <div className="border-b border-amber-400/30 bg-gradient-to-r from-[#13295E] via-[#0E204A] to-[#08132E] px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BadgeCheck className="h-5 w-5 text-amber-400" />
                  <div>
                    <h2 className="font-display text-xl font-black uppercase tracking-wider text-white">
                      Manager Accreditation
                    </h2>
                    <p className="text-[11px] font-medium text-slate-300">
                      Issue your Franchise Table Credential
                    </p>
                  </div>
                </div>
                <span className="rounded border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
                  VIP DESK
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {/* Mode Switcher */}
              <div className="mb-5 grid grid-cols-3 rounded-xl border border-white/15 bg-[#040917] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('guest');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                    mode === 'guest'
                      ? 'bg-amber-400 text-stadium-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Instant Pass
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                    mode === 'login'
                      ? 'bg-amber-400 text-stadium-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                    mode === 'register'
                      ? 'bg-amber-400 text-stadium-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                  {error}
                </div>
              )}

              {mode === 'guest' && (
                <form onSubmit={handleGuest} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Franchise Owner / Manager Name
                    </label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Akash / Vikram"
                      maxLength={28}
                      className="w-full rounded-xl border border-white/15 bg-[#040917] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <p className="mt-2 text-xs text-slate-400">
                      Enter the auction hall immediately with an authenticated session token.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-sports-paddle flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-base font-black uppercase tracking-wider text-stadium-950 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Entering Auction Hall...' : 'Enter Auction Hall'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Username or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="username or you@example.com"
                      className="w-full rounded-xl border border-white/15 bg-[#040917] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/15 bg-[#040917] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-sports-paddle flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-base font-black uppercase tracking-wider text-stadium-950 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{submitting ? 'Signing In...' : 'Sign In to Account'}</span>
                  </button>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="virat_18"
                        className="w-full rounded-xl border border-white/15 bg-[#040917] px-3 py-2 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="King Kohli"
                        className="w-full rounded-xl border border-white/15 bg-[#040917] px-3 py-2 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@iplfranchise.com"
                      className="w-full rounded-xl border border-white/15 bg-[#040917] px-3 py-2 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Password (6+ chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/15 bg-[#040917] px-3 py-2 text-base sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-sports-paddle flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-base font-black uppercase tracking-wider text-stadium-950 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{submitting ? 'Creating Account...' : 'Create Manager Account'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
