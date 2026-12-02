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
  MapPin,
} from 'lucide-react';
import { apiRequest } from '../api/http';
import { FRANCHISES, RoomSnapshot, TeamCode } from '../types';
import { formatLakhs } from '../utils/format';
import {
  FRANCHISE_CARD_THEMES,
  FranchiseBannerBackground,
  FranchiseLogo,
} from '../utils/franchiseAssets';
import { RetentionSelectionModal } from './RetentionSelectionModal';

interface WaitingRoomViewProps {
  room: RoomSnapshot;
  currentUserId: string;
  voiceAndChatNode?: React.ReactNode;
  onClaimTeam: (teamCode: TeamCode) => void;
  onToggleReady: (ready: boolean) => void;
  onConfigureBots: (mode: 'FILL_EMPTY' | 'CLEAR_BOTS' | 'TOGGLE_TEAM', teamCode?: TeamCode) => void;
  onRemovePlayer: (teamCode: TeamCode, replaceWithBot?: boolean) => void;
  onStartAuction: () => void;
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  room,
  currentUserId,
  voiceAndChatNode,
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
      {/* Top Row: Broadcast War-Room Command Header + Voice/Chat Desk */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div
          className={`glass-panel-elevated relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6 ${
            voiceAndChatNode ? 'lg:col-span-7 xl:col-span-8' : 'lg:col-span-12'
          }`}
        >
          <div className="flex flex-col justify-between gap-5">
            <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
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

                <h1 className="mt-2.5 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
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
                      className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs font-extrabold text-amber-300 transition hover:bg-amber-500/25 active:scale-95"
                    >
                      <Star className="h-4 w-4 fill-current text-amber-400" />
                      <span>Retentions ({myTeam.retentionsCount}/5)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleReady(!myTeam.isReady)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold transition active:scale-95 ${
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-stadium-950/90 p-3.5">
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <Crown className="h-4 w-4" />
                  </div>
                  <span>
                    <strong className="text-white">Host Controls:</strong> Share code{' '}
                    <strong className="font-mono text-amber-300">{room.code}</strong>, configure AI GMs, or remove offline players below.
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
                    <span>{autoApplying2025 ? 'Applying Retentions...' : 'Official 2025 Retentions'}</span>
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
        </div>

        {/* Voice & Chat Side Desk */}
        {voiceAndChatNode && (
          <div className="lg:col-span-5 xl:col-span-4">{voiceAndChatNode}</div>
        )}
      </div>

      {/* Section Title */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <h2 className="font-display text-xl font-black uppercase tracking-wider text-white">
            Official 10 Franchise Auction Tables
          </h2>
          <p className="text-xs text-slate-400">
            Select your franchise table to manage retentions and enter the live bidding war
          </p>
        </div>
        <span className="rounded-lg border border-white/10 bg-stadium-900 px-3 py-1 font-mono text-xs font-bold text-slate-300">
          {activeCount} / 10 Franchises Ready
        </span>
      </div>

      {/* Full-Width 10 IPL Franchises Selection Grid — Custom Per-Team Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {room.teams.map((t) => {
          const isMine = t.userId === currentUserId;
          const isOtherHuman = Boolean(t.userId && t.userId !== currentUserId && !t.isBot);
          const isOfflineHuman = isOtherHuman && !t.isConnected;
          const canClaim = !isMine && !isOtherHuman;
          const franchiseMeta = FRANCHISES.find((f) => f.code === t.teamCode);
          const theme = FRANCHISE_CARD_THEMES[t.teamCode];

          return (
            <div
              key={t.teamCode}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#080C18] transition-all duration-200 ${
                isMine
                  ? 'border-amber-400 ring-2 ring-amber-400/60 shadow-2xl shadow-amber-500/15 -translate-y-0.5'
                  : isOfflineHuman
                    ? 'border-rose-500/55 shadow-lg'
                    : `${theme.borderAccent} shadow-xl`
              }`}
            >
              {/* Top Official Franchise Ribbon */}
              <div
                className="relative z-20 h-2 w-full"
                style={{
                  background: `linear-gradient(90deg, ${t.primaryColor}, ${t.secondaryColor || t.primaryColor})`,
                }}
              />

              {/* ================= BESPOKE TEAM BANNER HEADER ================= */}
              <div className="relative overflow-hidden border-b border-white/10 p-4 pb-3.5">
                {/* Unique Team Flag / Banner Artwork (Full Vibrancy!) */}
                <FranchiseBannerBackground
                  teamCode={t.teamCode}
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-90 transition-transform duration-500 group-hover:scale-105"
                />
                {/* Subtle bottom readability gradient only — preserves full top/right flag artwork */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080C18]/90 via-[#080C18]/45 to-black/20" />

                <div className="relative z-10 space-y-3">
                  {/* Top Row: Home Stadium Pill & Franchise Code Tag */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-bold text-slate-200 backdrop-blur-sm">
                      <MapPin className="h-2.5 w-2.5 text-amber-300" />
                      {theme.stadium}
                    </span>

                    <span
                      className="rounded px-2 py-0.5 font-display text-xs font-black uppercase tracking-wider shadow"
                      style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    >
                      {t.teamCode}
                    </span>
                  </div>

                  {/* Crest + Full Team Name */}
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-black/50 p-1.5 shadow-lg backdrop-blur-md">
                      <FranchiseLogo teamCode={t.teamCode} size="lg" />
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-black uppercase leading-tight tracking-wide text-white drop-shadow">
                        {t.teamName}
                      </h3>
                    </div>
                  </div>

                  {/* Full Un-truncated Team Slogan Ribbon */}
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 text-center backdrop-blur-sm ${theme.sloganBg}`}
                  >
                    <span
                      className={`font-display text-xs font-black uppercase tracking-widest whitespace-normal break-words leading-snug ${theme.sloganText}`}
                    >
                      &ldquo;{franchiseMeta?.tagline || t.teamCode}&rdquo;
                    </span>
                  </div>
                </div>
              </div>

              {/* ================= FRANCHISE TELEMETRY & CONTROLS ================= */}
              <div className="relative z-10 flex flex-1 flex-col justify-between bg-[#070B14] p-4 pt-3.5">
                <div className="space-y-3">
                  {/* Single-line Purse & Stats Box */}
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                        Purse Left
                      </span>
                      <span
                        className={`font-display text-xl font-black tabular-nums whitespace-nowrap ${theme.purseColor}`}
                      >
                        {formatLakhs(t.purseRemainingLakhs)}
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-1 border-t border-white/10 pt-2 text-center text-[11px]">
                      <div className="rounded bg-black/30 py-1 font-bold text-sky-300">
                        <Layers className="mr-1 inline h-3 w-3" />
                        {t.rtmCardsRemaining} RTM
                      </div>
                      <div
                        className={`rounded bg-black/30 py-1 font-bold ${
                          t.retentionsCount > 0 ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {t.retentionsCount} Ret
                      </div>
                      <div className="rounded bg-black/30 py-1 font-mono font-bold text-slate-200">
                        {t.squadCount}/25
                      </div>
                    </div>
                  </div>

                  {/* Desk Manager Status */}
                  <div className="rounded-xl border border-white/10 bg-black/35 px-3 py-2">
                    {isMine ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <UserCheck className="h-4 w-4 shrink-0 text-amber-400" />
                          <span className="truncate font-display text-sm font-black uppercase text-amber-300">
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
                          <span className="truncate text-xs font-bold text-purple-200">{t.ownerName}</span>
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
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-300 active:scale-95"
                    >
                      <Star className="h-3.5 w-3.5 fill-current text-amber-400" />
                      <span>Retentions ({t.retentionsCount}/5)</span>
                    </button>
                  )}
                </div>

                {/* Action Footer — Team-Branded Button */}
                <div className="mt-3.5 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-2">
                    {canClaim && (
                      <button
                        type="button"
                        onClick={() => onClaimTeam(t.teamCode)}
                        style={{
                          background: theme.buttonGradient,
                          color: theme.buttonText,
                        }}
                        className="flex-1 rounded-xl py-2.5 font-display text-sm font-black uppercase tracking-wider shadow-md transition hover:brightness-110 active:scale-95"
                      >
                        {t.isBot ? `Take Over ${t.teamCode}` : `Claim ${t.teamCode}`}
                      </button>
                    )}

                    {isMine && (
                      <div
                        className="flex-1 rounded-xl border py-2.5 text-center font-display text-sm font-black uppercase tracking-wider"
                        style={{
                          borderColor: t.primaryColor,
                          backgroundColor: `${t.primaryColor}20`,
                          color: '#FEF08A',
                        }}
                      >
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
                        className="rounded-xl border border-white/15 bg-stadium-900 px-3 py-2.5 text-xs font-bold text-purple-300 hover:bg-purple-500/20 transition"
                        title={t.isBot ? 'Remove AI Bot' : 'Assign AI Bot'}
                      >
                        {t.isBot ? '-Bot' : '+Bot'}
                      </button>
                    )}
                  </div>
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
