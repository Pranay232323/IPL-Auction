import React, { useState } from 'react';
import {
  Copy,
  Check,
  Bot,
  Play,
  Crown,
  CheckCircle2,
  UserCheck,
  Sparkles,
  Trash2,
  Star,
  Users,
  UserX,
  WifiOff,
  Layers,
} from 'lucide-react';
import { apiRequest } from '../api/http';
import { FRANCHISES, RoomSnapshot, TeamCode } from '../types';
import { formatLakhs } from '../utils/format';
import { FranchiseBannerBackground, FranchiseLogo } from '../utils/franchiseAssets';
import { RetentionSelectionModal } from './RetentionSelectionModal';

interface WaitingRoomViewProps {
  room: RoomSnapshot;
  currentUserId: string;
  onClaimTeam: (teamCode: TeamCode) => void;
  onToggleReady: (ready: boolean) => void;
  onConfigureBots: (mode: 'FILL_EMPTY' | 'CLEAR_BOTS' | 'TOGGLE_TEAM', teamCode?: TeamCode) => void;
  onRemovePlayer: (teamCode: TeamCode, replaceWithBot?: boolean) => void;
  onStartAuction: () => void;
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  room,
  currentUserId,
  onClaimTeam,
  onToggleReady,
  onConfigureBots,
  onRemovePlayer,
  onStartAuction,
}) => {
  const [copied, setCopied] = useState(false);
  const [retentionTeam, setRetentionTeam] = useState<TeamCode | null>(null);
  const [autoApplying2025, setAutoApplying2025] = useState(false);

  const isHost = room.hostUserId === currentUserId;
  const myTeam = room.teams.find((t) => t.userId === currentUserId);
  const activeCount = room.teams.filter((t) => t.userId !== null || t.isBot).length;
  const humanCount = room.teams.filter((t) => t.userId !== null && !t.isBot).length;
  const offlineHumanCount = room.teams.filter(
    (t) => t.userId !== null && !t.isBot && !t.isConnected
  ).length;
  const botCount = room.teams.filter((t) => t.isBot).length;

  const copyCode = () => {
    void navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Broadcast War-Room Header */}
      <div className="glass-panel-elevated relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Franchise Draft Room</span>
              </span>
              <span className="text-xs font-medium text-slate-300">
                Purse: <strong className="font-mono text-amber-300">₹120.00 Cr</strong> • Squad:{' '}
                <strong className="text-white">18–25</strong> (Max{' '}
                <strong className="text-sky-300">8 Overseas</strong>) • Pool:{' '}
                <strong className="text-white">{room.counts.totalLots} Players</strong>
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl lg:text-4xl">
              {room.name}
            </h1>

            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                <strong className="text-white">{humanCount}</strong> Human Manager{humanCount === 1 ? '' : 's'}
                {offlineHumanCount > 0 && (
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                    {offlineHumanCount} Offline
                  </span>
                )}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-purple-400" />
                <strong className="text-white">{botCount}</strong> AI GM{botCount === 1 ? '' : 's'}
              </span>
              <span>•</span>
              <span>
                <strong className="text-amber-300">{10 - activeCount}</strong> Open Seat{10 - activeCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Primary Actions Bar */}
          <div className="flex flex-wrap items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={copyCode}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 active:scale-95"
              title="Copy room invite code"
            >
              <span className="text-[10px] uppercase tracking-wider text-slate-300">Code</span>
              <span className="font-mono text-base font-black tracking-widest text-white">
                {room.code}
              </span>
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4 text-amber-300" />
              )}
            </button>

            {myTeam && (
              <>
                <button
                  type="button"
                  onClick={() => setRetentionTeam(myTeam.teamCode)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-extrabold text-amber-300 transition hover:bg-amber-500/25 active:scale-95"
                >
                  <Star className="h-4 w-4 fill-current text-amber-400" />
                  <span>Retentions & RTM ({myTeam.retentionsCount}/5)</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleReady(!myTeam.isReady)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition active:scale-95 ${
                    myTeam.isReady
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-white/20 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{myTeam.isReady ? 'READY TO BID' : 'MARK READY'}</span>
                </button>
              </>
            )}

            {isHost && (
              <button
                type="button"
                onClick={onStartAuction}
                disabled={activeCount < 2}
                className="btn-sports-paddle flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-display text-base font-black uppercase tracking-wider text-stadium-950 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Auction ({activeCount}/10)</span>
              </button>
            )}
          </div>
        </div>

        {/* Host Control Bar */}
        {isHost && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-stadium-950/90 p-3.5">
            <div className="flex items-center gap-2.5 text-xs text-slate-300">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                <Crown className="h-4 w-4" />
              </div>
              <span>
                <strong className="text-white">Host Controls:</strong> Share code{' '}
                <strong className="font-mono text-amber-300">{room.code}</strong>, configure AI GMs, or remove offline players.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setAutoApplying2025(true);
                  try {
                    await apiRequest(`/api/rooms/${room.code}/retentions/auto-2025`, {
                      method: 'POST',
                    });
                  } catch {
                    // Handled
                  } finally {
                    setAutoApplying2025(false);
                  }
                }}
                disabled={autoApplying2025}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20 transition disabled:opacity-50"
                title="Apply official 2025 IPL retentions for all 10 franchises"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{autoApplying2025 ? 'Applying 2025 Retentions...' : 'Official 2025 Retentions'}</span>
              </button>

              <button
                type="button"
                onClick={() => onConfigureBots('FILL_EMPTY')}
                className="flex items-center gap-1.5 rounded-lg border border-purple-500/35 bg-purple-500/15 px-3 py-2 text-xs font-bold text-purple-300 hover:bg-purple-500/25 transition"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>Fill Empty with AI</span>
              </button>

              {botCount > 0 && (
                <button
                  type="button"
                  onClick={() => onConfigureBots('CLEAR_BOTS')}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Bots</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 10 IPL Franchises Selection Grid — Generous Spacing + Team Flag Banner Backdrops */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 sm:gap-5">
        {room.teams.map((t) => {
          const isMine = t.userId === currentUserId;
          const isOtherHuman = Boolean(t.userId && t.userId !== currentUserId && !t.isBot);
          const isOfflineHuman = isOtherHuman && !t.isConnected;
          const canClaim = !isMine && !isOtherHuman;
          const franchiseMeta = FRANCHISES.find((f) => f.code === t.teamCode);

          return (
            <div
              key={t.teamCode}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 ${
                isMine
                  ? 'border-amber-400 shadow-xl shadow-black/60 ring-1 ring-amber-400/60'
                  : isOfflineHuman
                    ? 'border-rose-500/45 shadow-lg'
                    : isOtherHuman
                      ? 'border-white/20 shadow-md'
                      : 'border-white/10 hover:border-amber-400/50 shadow-lg'
              }`}
            >
              {/* Unique Franchise Flag / Banner Graphic Backdrop */}
              <FranchiseBannerBackground
                teamCode={t.teamCode}
                className="pointer-events-none absolute inset-0 h-full w-full opacity-60 transition-opacity duration-300 group-hover:opacity-80"
              />
              {/* Legibility Gradient Scrim */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060911]/55 via-[#060911]/80 to-[#060911]/95" />

              {/* Top Official Franchise Ribbon */}
              <div
                className="relative z-10 h-1.5 w-full"
                style={{
                  background: `linear-gradient(90deg, ${t.primaryColor}, ${t.secondaryColor || t.primaryColor})`,
                }}
              />

              <div className="relative z-10 p-4 sm:p-5">
                {/* Franchise Crest & Identity */}
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-stadium-950/90 p-1.5 shadow-inner">
                    <FranchiseLogo teamCode={t.teamCode} size="md" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-black uppercase leading-tight tracking-wide text-white">
                      {t.teamName}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase text-stadium-950"
                        style={{ backgroundColor: t.primaryColor }}
                      >
                        {t.teamCode}
                      </span>
                      <span className="truncate text-[11px] font-medium text-slate-300">
                        {franchiseMeta?.tagline || 'IPL Franchise'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Purse & Retention Telemetry */}
                <div className="mt-4 rounded-xl border border-white/10 bg-stadium-950/85 p-3 backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Purse Left
                    </span>
                    <span className="font-display text-lg font-black tabular-nums text-amber-300">
                      {formatLakhs(t.purseRemainingLakhs)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-sky-300">
                      <Layers className="h-3 w-3" />
                      {t.rtmCardsRemaining} RTM
                    </span>

                    <span className={t.retentionsCount > 0 ? 'font-bold text-amber-300' : 'text-slate-500'}>
                      {t.retentionsCount} Retained
                    </span>

                    <span className="font-mono font-bold text-slate-300">
                      {t.squadCount}/25
                    </span>
                  </div>
                </div>

                {/* Desk Manager Status */}
                <div className="mt-3 rounded-xl border border-white/10 bg-stadium-950/80 px-3 py-2 backdrop-blur-sm">
                  {isMine ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <UserCheck className="h-4 w-4 shrink-0 text-amber-400" />
                        <span className="truncate font-display text-xs font-black uppercase text-amber-300">
                          YOU ({t.ownerName})
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                          t.isReady
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {t.isReady ? 'READY' : 'WAIT'}
                      </span>
                    </div>
                  ) : isOtherHuman ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {t.isConnected ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        )}
                        <span className="truncate text-xs font-bold text-white">{t.ownerName}</span>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[9px] font-black uppercase ${
                          t.isConnected
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {t.isConnected ? (t.isReady ? 'ONLINE • READY' : 'ONLINE') : 'OFFLINE'}
                      </span>
                    </div>
                  ) : t.isBot ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Bot className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                        <span className="truncate text-xs font-bold text-purple-300">{t.ownerName}</span>
                      </div>
                      <span className="shrink-0 rounded border border-purple-500/30 bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-purple-300">
                        {t.botStrategy || 'AI GM'}
                      </span>
                    </div>
                  ) : (
                    <div className="py-0.5 text-center text-xs font-bold uppercase tracking-wider text-slate-400">
                      Open Franchise Desk
                    </div>
                  )}
                </div>

                {/* Manage Retentions Trigger */}
                {(isMine || (isHost && !isOtherHuman)) && (
                  <button
                    type="button"
                    onClick={() => setRetentionTeam(t.teamCode)}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/20 active:scale-95"
                  >
                    <Star className="h-3.5 w-3.5 fill-current text-amber-400" />
                    <span>Retentions ({t.retentionsCount}/5)</span>
                  </button>
                )}
              </div>

              {/* Action Footer */}
              <div className="relative z-10 border-t border-white/10 bg-stadium-950/90 p-3 sm:px-4">
                <div className="flex items-center gap-2">
                  {canClaim && (
                    <button
                      type="button"
                      onClick={() => onClaimTeam(t.teamCode)}
                      className="btn-sports-paddle flex-1 rounded-xl py-2.5 font-display text-xs font-black uppercase tracking-wider text-stadium-950"
                    >
                      {t.isBot ? `Take Over ${t.teamCode}` : `Claim ${t.teamCode}`}
                    </button>
                  )}

                  {isMine && (
                    <div className="flex-1 rounded-xl border border-amber-400/40 bg-amber-500/15 py-2.5 text-center font-display text-xs font-black uppercase tracking-wider text-amber-300">
                      Your Franchise
                    </div>
                  )}

                  {isOtherHuman && !isHost && (
                    <div className="flex-1 rounded-xl bg-white/5 py-2.5 text-center text-xs font-bold text-slate-400">
                      {isOfflineHuman ? 'Manager Offline' : 'Claimed'}
                    </div>
                  )}

                  {isOtherHuman && isHost && (
                    <>
                      <div className="flex-1 rounded-xl bg-white/5 py-2 px-2 text-center text-[11px] font-bold text-slate-300 truncate">
                        {isOfflineHuman ? 'Offline Slot' : 'Human GM'}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove ${t.ownerName || 'this player'} from ${t.teamCode}?`
                            )
                          ) {
                            onRemovePlayer(t.teamCode, false);
                          }
                        }}
                        className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                          isOfflineHuman
                            ? 'border-rose-500/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300'
                        }`}
                        title={`Remove ${t.ownerName || 'player'} from ${t.teamCode}`}
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>{isOfflineHuman ? 'Remove Offline' : 'Kick'}</span>
                      </button>
                    </>
                  )}

                  {isHost && !t.userId && (
                    <button
                      type="button"
                      onClick={() => onConfigureBots('TOGGLE_TEAM', t.teamCode)}
                      className="rounded-xl border border-white/10 bg-stadium-900 px-3 py-2.5 text-xs font-bold text-purple-300 hover:bg-purple-500/20 transition"
                      title={t.isBot ? 'Remove AI Bot' : 'Assign AI Bot'}
                    >
                      {t.isBot ? '-Bot' : '+Bot'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Retention Selection Modal */}
      {retentionTeam && (
        <RetentionSelectionModal
          roomCode={room.code}
          teamCode={retentionTeam}
          teamName={
            room.teams.find((t) => t.teamCode === retentionTeam)?.teamName || retentionTeam
          }
          primaryColor={
            room.teams.find((t) => t.teamCode === retentionTeam)?.primaryColor || '#FACC15'
          }
          isOpen={Boolean(retentionTeam)}
          onClose={() => setRetentionTeam(null)}
          onSaveSuccess={() => {
            // Real-time snapshot updates via socket
          }}
        />
      )}
    </div>
  );
};
