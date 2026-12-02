import React, { useCallback, useEffect, useState } from 'react';
import {
  Hash,
  RefreshCw,
  Users,
  Bot,
  Clock,
  ArrowRight,
  Gavel,
  Trophy,
  Database,
  Trash2,
  Globe,
  Lock,
  Radio,
} from 'lucide-react';
import { apiRequest } from '../api/http';
import { useAuth } from '../context/AuthContext';
import { FRANCHISES, PublicRoomSummary, RoomSnapshot, TeamCode } from '../types';
import { FRANCHISE_CARD_THEMES, FranchiseLogo } from '../utils/franchiseAssets';

interface LobbyDirectoryProps {
  onEnterRoom: (roomCode: string) => void;
  onOpenCatalog: () => void;
}

const TIMER_OPTIONS = [
  { seconds: 10, label: '10s', tag: 'Blitz' },
  { seconds: 15, label: '15s', tag: 'Official' },
  { seconds: 20, label: '20s', tag: 'Tactical' },
  { seconds: 30, label: '30s', tag: 'Extended' },
];

export const LobbyDirectory: React.FC<LobbyDirectoryProps> = ({
  onEnterRoom,
  onOpenCatalog,
}) => {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [roomName, setRoomName] = useState(
    `${user?.displayName || 'Champions'}'s IPL Mega Auction`
  );
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [timerSeconds, setTimerSeconds] = useState<number>(15);
  const [preferredTeam, setPreferredTeam] = useState<TeamCode>('CSK');
  const [fillBots, setFillBots] = useState<boolean>(true);
  const [creating, setCreating] = useState(false);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [clearingPast, setClearingPast] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await apiRequest<{ rooms: PublicRoomSummary[] }>('/api/rooms');
      setRooms(res.rooms);
    } catch {
      // Ignore transient poll errors
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    void fetchRooms();
    const timer = setInterval(() => void fetchRooms(), 8000);
    return () => clearInterval(timer);
  }, [fetchRooms]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await apiRequest<{ room: RoomSnapshot }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: roomName.trim() || 'IPL Mega Auction Room',
          visibility,
          timerSeconds,
          preferredTeam,
          fillBots,
        }),
      });
      onEnterRoom(res.room.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setError('Please enter a valid 6-character room code.');
      return;
    }
    try {
      await apiRequest<{ room: RoomSnapshot }>(`/api/rooms/${code}`);
      onEnterRoom(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Room not found');
    }
  };

  const handleDeleteRoom = async (room: PublicRoomSummary) => {
    if (!window.confirm(`Delete "${room.name}" (#${room.code}) permanently?`)) return;
    setError(null);
    setDeletingCode(room.code);
    try {
      await apiRequest(`/api/rooms/${room.code}`, { method: 'DELETE' });
      setRooms((prev) => prev.filter((r) => r.code !== room.code));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete room');
    } finally {
      setDeletingCode(null);
    }
  };

  const handleClearPastRooms = async () => {
    if (!window.confirm('Delete all completed and empty past auction rooms from the directory?')) {
      return;
    }
    setError(null);
    setClearingPast(true);
    try {
      await apiRequest('/api/rooms/past/cleanup', { method: 'DELETE' });
      await fetchRooms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear past games');
    } finally {
      setClearingPast(false);
    }
  };

  const hasPastGames = rooms.some(
    (r) =>
      r.status === 'COMPLETED' ||
      ((r.connectedHumans ?? 0) === 0 && (r.hostUserId === user?.id || r.status !== 'ACTIVE'))
  );

  const selectedFranchise = FRANCHISES.find((f) => f.code === preferredTeam)!;
  const selectedTheme = FRANCHISE_CARD_THEMES[preferredTeam];

  return (
    <div className="mx-auto max-w-[1520px] px-3 py-5 sm:px-6">
      {/* Broadcast Hall Command Header */}
      <div className="broadcast-chyron mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded bg-amber-400 px-2 py-0.5 font-display text-xs font-black uppercase tracking-widest text-stadium-950">
            <Radio className="h-3 w-3" />
            AUCTION HALL
          </span>
          <span className="font-display text-lg sm:text-xl font-black uppercase tracking-wide text-white">
            Create or Join a Live Franchise Table
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCatalog}
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
          >
            <Database className="h-3.5 w-3.5 text-sky-400" />
            <span>Explore 588 Registered Players</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Setup Auction Table + Join by Code */}
        <div className="space-y-5 lg:col-span-5">
          {/* Create Room Form */}
          <div className="glass-panel-elevated overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0D2152] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Gavel className="h-5 w-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-lg font-black uppercase tracking-wider text-white">
                    Host New Auction Table
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    ₹120.00 Cr Salary Cap • 10 Official Franchises
                  </p>
                </div>
              </div>
              <span className="rounded border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
                MEGA 2026
              </span>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                  Auction Table Name
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={48}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#040917] px-3.5 py-2.5 text-base sm:text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Visual Franchise Selector Grid */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Your Starting Franchise
                  </label>
                  <span className={`font-display text-xs font-black uppercase ${selectedTheme.purseColor}`}>
                    {selectedFranchise.name}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {FRANCHISES.map((f) => {
                    const active = preferredTeam === f.code;
                    return (
                      <button
                        key={f.code}
                        type="button"
                        onClick={() => setPreferredTeam(f.code)}
                        className={`flex flex-col items-center gap-1 rounded-xl border py-2 px-1 transition ${
                          active
                            ? 'border-amber-400 bg-[#102558] ring-1 ring-amber-400/60 shadow-md'
                            : 'border-white/10 bg-[#040917]/90 opacity-75 hover:opacity-100 hover:border-white/30'
                        }`}
                        title={f.name}
                      >
                        <FranchiseLogo teamCode={f.code} size="xs" />
                        <span className="font-display text-[11px] font-black tracking-wide text-white">
                          {f.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Segmented Shot Clock Picker */}
              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                  Bidding Shot Clock
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {TIMER_OPTIONS.map((opt) => {
                    const active = timerSeconds === opt.seconds;
                    return (
                      <button
                        key={opt.seconds}
                        type="button"
                        onClick={() => setTimerSeconds(opt.seconds)}
                        className={`rounded-xl border py-2 text-center transition ${
                          active
                            ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                            : 'border-white/10 bg-[#040917] text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="font-mono text-sm font-black">{opt.label}</div>
                        <div className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                          {opt.tag}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setVisibility('PUBLIC')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition ${
                    visibility === 'PUBLIC'
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-white/10 bg-[#040917] text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Public Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('PRIVATE')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition ${
                    visibility === 'PRIVATE'
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-white/10 bg-[#040917] text-slate-400 hover:text-white'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Invite Only</span>
                </button>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-[#040917]/90 p-3">
                <input
                  type="checkbox"
                  checked={fillBots}
                  onChange={(e) => setFillBots(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-amber-400"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-100">
                    Auto-fill empty desks with Smart AI GMs
                  </div>
                  <div className="text-slate-400">
                    Friends joining before auction start can take over any AI franchise.
                  </div>
                </div>
              </label>

              <button
                type="submit"
                disabled={creating}
                className="btn-sports-paddle flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-lg font-black uppercase tracking-wider text-stadium-950 disabled:opacity-50"
              >
                <Gavel className="h-4.5 w-4.5" />
                <span>{creating ? 'Opening Auction Table...' : 'Open 10-Team Auction Table'}</span>
              </button>
            </form>
          </div>

          {/* Join by Code */}
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-black uppercase tracking-wider text-white">
              <Hash className="h-4 w-4 text-sky-400" />
              <span>Enter Table with 6-Digit Code</span>
            </h3>
            <form onSubmit={handleJoinByCode} className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE (E.G. IPL9X4)"
                maxLength={8}
                className="flex-1 rounded-xl border border-white/15 bg-[#040917] px-3.5 py-2.5 font-mono text-base sm:text-sm font-bold uppercase tracking-widest text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-sky-400 px-5 py-2.5 font-display text-sm font-black uppercase tracking-wider text-stadium-950 transition hover:bg-sky-300"
              >
                <span>Join</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Live & Past Auction Tables */}
        <div className="lg:col-span-7">
          <div className="glass-panel-elevated flex h-full flex-col overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#0D2152] px-5 py-3.5">
              <div>
                <h2 className="font-display text-lg font-black uppercase tracking-wider text-white">
                  Active & Past Auction Tables
                </h2>
                <p className="text-[11px] text-slate-300">
                  Real-time synchronized multiplayer rooms ({rooms.length})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasPastGames && (
                  <button
                    type="button"
                    disabled={clearingPast}
                    onClick={() => void handleClearPastRooms()}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-50"
                    title="Delete completed and abandoned past games"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{clearingPast ? 'Clearing...' : 'Delete Past Games'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void fetchRooms()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#060E24] px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400/50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col p-4 sm:p-5">
              {rooms.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#040917]/70 p-10 text-center">
                  <Gavel className="mb-3 h-10 w-10 text-amber-400/70" />
                  <div className="font-display text-lg font-black uppercase text-white">
                    No Active Auction Tables
                  </div>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Open a 10-team table on the left, share the 6-character code with friends,
                    and drop the hammer.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto pr-1">
                  {rooms.map((r) => {
                    const statusBadge =
                      r.status === 'WAITING'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : r.status === 'ACTIVE'
                          ? 'bg-rose-500/20 text-rose-200 border-rose-500/45'
                          : r.status === 'PAUSED'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                            : 'bg-slate-600/25 text-slate-300 border-slate-500/40';

                    const leftBarColor =
                      r.status === 'WAITING'
                        ? 'border-l-emerald-400'
                        : r.status === 'ACTIVE'
                          ? 'border-l-amber-400'
                          : r.status === 'PAUSED'
                            ? 'border-l-sky-400'
                            : 'border-l-slate-500';

                    const progressPct =
                      r.totalPlayers > 0
                        ? Math.min(100, Math.round((r.soldCount / r.totalPlayers) * 100))
                        : 0;

                    const canDelete =
                      r.hostUserId === user?.id ||
                      r.status === 'COMPLETED' ||
                      (r.connectedHumans ?? 0) === 0;

                    return (
                      <div
                        key={r.id}
                        className={`flex flex-col justify-between gap-3 rounded-xl border border-white/10 border-l-4 ${leftBarColor} bg-[#040917]/95 p-4 transition hover:border-white/25 sm:flex-row sm:items-center`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-display text-lg font-black uppercase tracking-wide text-white">
                              {r.name}
                            </span>
                            <span className="rounded border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                              #{r.code}
                            </span>
                            <span
                              className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${statusBadge}`}
                            >
                              {r.status === 'ACTIVE' ? 'LIVE AUCTION' : r.status}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                            <span className="inline-flex items-center gap-1.5 text-slate-200">
                              <Users className="h-3.5 w-3.5 text-emerald-400" />
                              <strong className="font-mono">{r.humanCount}/10</strong> Humans
                              {(r.connectedHumans ?? 0) > 0 && (
                                <span className="text-[10px] font-bold text-emerald-400">
                                  ({r.connectedHumans} online)
                                </span>
                              )}
                            </span>
                            {r.botCount > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Bot className="h-3.5 w-3.5 text-purple-400" />
                                {r.botCount} AI GMs
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-sky-400" />
                              {r.timerSeconds}s Clock
                            </span>
                            <span className="font-mono text-slate-300">
                              Sold: {r.soldCount}/{r.totalPlayers}
                            </span>
                          </div>

                          {/* Subtle progress line */}
                          <div className="mt-2.5 h-1 w-full max-w-md overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEnterRoom(r.code)}
                            className="flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 font-display text-sm font-black uppercase tracking-wider text-amber-300 transition hover:bg-amber-400 hover:text-stadium-950"
                          >
                            {r.status === 'COMPLETED' ? (
                              <>
                                <Trophy className="h-3.5 w-3.5" />
                                <span>Results</span>
                              </>
                            ) : (
                              <>
                                <span>Enter Table</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingCode === r.code}
                              onClick={() => void handleDeleteRoom(r)}
                              className="flex items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-rose-300 transition hover:bg-rose-500/25 hover:text-rose-200 disabled:opacity-40"
                              title={`Delete room #${r.code}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
