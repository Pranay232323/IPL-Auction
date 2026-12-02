import React, { useEffect, useState } from 'react';
import { Bot, X, Download, Gavel, WifiOff, UserX, Hand } from 'lucide-react';
import { apiRequest } from '../api/http';
import { RoomLotItem, RoomSnapshot, TeamCode } from '../types';
import { formatLakhs, roleBadgeClasses } from '../utils/format';
import { FranchiseLogo } from '../utils/franchiseAssets';
import { PlayerHeadshot } from '../utils/playerPhotos';
import { SquadPosterModal } from './SquadPosterModal';

interface TeamsOverviewPanelProps {
  room: RoomSnapshot;
  currentUserId: string;
  onGoToStage?: () => void;
  onClaimTeam?: (teamCode: TeamCode) => void;
  onRemovePlayer?: (teamCode: TeamCode, replaceWithBot?: boolean) => void;
}

export const TeamsOverviewPanel: React.FC<TeamsOverviewPanelProps> = React.memo(({
  room,
  currentUserId,
  onGoToStage,
  onClaimTeam,
  onRemovePlayer,
}) => {
  const [inspectTeam, setInspectTeam] = useState<TeamCode | null>(null);
  const [teamSquad, setTeamSquad] = useState<RoomLotItem[]>([]);
  const [loadingSquad, setLoadingSquad] = useState(false);
  const [showPoster, setShowPoster] = useState(false);

  const isHost = room.hostUserId === currentUserId;
  const myTeam = room.teams.find((t) => t.userId === currentUserId);

  useEffect(() => {
    if (!inspectTeam) return;
    setLoadingSquad(true);
    apiRequest<{ lots: RoomLotItem[] }>(
      `/api/rooms/${room.code}/lots?status=SOLD&teamCode=${inspectTeam}`
    )
      .then((res) => setTeamSquad(res.lots))
      .finally(() => setLoadingSquad(false));
  }, [inspectTeam, room.code, room.counts.sold]);

  const leadingTeam = room.currentLot?.currentBidderTeam;
  const inspectedMeta = room.teams.find((t) => t.teamCode === inspectTeam);

  return (
    <div className="glass-panel-elevated rounded-xl p-3.5">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          <h3 className="font-display text-sm font-black uppercase tracking-wider text-amber-300">
            10 Franchises Telemetry
          </h3>
        </div>
        <span className="text-[10px] font-bold text-slate-400">Tap to inspect</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {room.teams.map((t) => {
          const isMine = t.userId === currentUserId;
          const isLeading = leadingTeam === t.teamCode;
          const isOfflineHuman = Boolean(t.userId && !t.isBot && !t.isConnected);
          const canSpectatorClaim = !myTeam && (!t.userId || t.isBot) && onClaimTeam && room.status !== 'COMPLETED';

          return (
            <div
              key={t.teamCode}
              style={{ borderLeftWidth: '4px', borderLeftColor: t.primaryColor }}
              className={`w-full rounded-xl border p-2.5 transition-all duration-150 ${
                isLeading
                  ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/40'
                  : isMine
                    ? 'border-sky-400/60 bg-[#050C1D]/95 ring-1 ring-sky-400/30'
                    : isOfflineHuman
                      ? 'border-rose-500/45 bg-[#050C1D]/90'
                      : 'border-white/10 bg-[#050C1D]/85 hover:border-white/25'
              }`}
            >
              <button
                type="button"
                onClick={() => setInspectTeam(t.teamCode)}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stadium-950/90 border border-white/10 p-1">
                      <FranchiseLogo teamCode={t.teamCode} size="sm" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-black text-xs text-white">
                          {t.teamCode}
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-300">
                          {t.ownerName || 'Unclaimed'}
                        </span>
                        {t.isBot && <Bot className="h-3 w-3 shrink-0 text-purple-400" />}
                        {isOfflineHuman && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1 py-0.5 text-[9px] font-black text-rose-300 border border-rose-500/35">
                            <WifiOff className="h-2.5 w-2.5" /> OFF
                          </span>
                        )}
                        {isMine && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-black text-sky-300 border border-sky-500/30">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                        <span>WK:{t.roleBreakdown.WK}</span>
                        <span>BAT:{t.roleBreakdown.BAT}</span>
                        <span>AR:{t.roleBreakdown.AR}</span>
                        <span>BWL:{t.roleBreakdown.BOWL}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="tabular-nums font-display text-sm font-black text-amber-300">
                      {formatLakhs(t.purseRemainingLakhs)}
                    </div>
                    <div className="tabular-nums text-[10px] font-bold text-slate-400">
                      {t.squadCount}/25 • OS <span className="text-sky-300">{t.overseasCount}/8</span>
                    </div>
                    <div className="mt-0.5 text-[10px] font-bold text-sky-300">
                      {t.rtmCardsRemaining} RTM
                      {t.retentionsCount > 0 && (
                        <span className="ml-1 text-amber-300 font-semibold">• {t.retentionsCount} Ret</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>

              {(canSpectatorClaim || (isHost && isOfflineHuman && onRemovePlayer)) && (
                <div className="mt-2 flex items-center gap-1.5 border-t border-white/10 pt-2">
                  {canSpectatorClaim && (
                    <button
                      type="button"
                      onClick={() => onClaimTeam!(t.teamCode)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/40 py-1 text-[11px] font-extrabold text-amber-300 hover:bg-amber-500/30 transition"
                    >
                      <Hand className="h-3 w-3" />
                      <span>{t.isBot ? `Take Over ${t.teamCode}` : `Claim ${t.teamCode}`}</span>
                    </button>
                  )}
                  {isHost && isOfflineHuman && onRemovePlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove offline manager ${t.ownerName} and assign AI GM (${t.teamCode})?`)) {
                          onRemovePlayer(t.teamCode, true);
                        }
                      }}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/40 py-1 text-[11px] font-extrabold text-rose-300 hover:bg-rose-500/25 transition"
                    >
                      <UserX className="h-3 w-3" />
                      <span>Replace Offline w/ AI</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Squad Depth Chart Modal */}
      {inspectTeam && inspectedMeta && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setInspectTeam(null);
              setShowPoster(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm"
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/20 bg-stadium-900 shadow-2xl">
            {/* Live Auction Alert Bar inside modal if auction is currently live */}
            {room.status === 'ACTIVE' && room.currentLot && (
              <div className="flex items-center justify-between border-b border-amber-500/40 bg-gradient-to-r from-amber-500/25 via-amber-500/15 to-transparent px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-ping shrink-0" />
                  <span className="font-black uppercase tracking-wider text-amber-300 truncate">
                    🔴 Live Lot #{room.currentLot.lotNumber}: {room.currentLot.player.name}
                  </span>
                  <span className="font-mono font-bold text-white shrink-0">
                    ({formatLakhs(room.currentLot.currentBidLakhs ?? room.currentLot.basePriceLakhs)})
                  </span>
                </div>
                {onGoToStage && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectTeam(null);
                      setShowPoster(false);
                      onGoToStage();
                    }}
                    className="btn-sports-paddle shrink-0 flex items-center gap-1 rounded-lg px-3 py-1 font-display text-[11px] font-black uppercase text-stadium-950 shadow-md active:scale-95"
                  >
                    <Gavel className="h-3.5 w-3.5" />
                    <span>Bid Now ⚡</span>
                  </button>
                )}
              </div>
            )}

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-stadium-950 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-3 min-w-0">
                <FranchiseLogo teamCode={inspectedMeta.teamCode} size="md" />
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-white truncate">
                    {inspectedMeta.teamName} Squad ({inspectedMeta.squadCount}/25)
                  </h3>
                  <p className="text-xs text-slate-400 truncate">
                    Owner: <strong className="text-slate-200">{inspectedMeta.ownerName || 'None'}</strong> • Purse:{' '}
                    <strong className="text-amber-300">
                      {formatLakhs(inspectedMeta.purseRemainingLakhs)}
                    </strong>{' '}
                    • OS: <strong className="text-sky-300">{inspectedMeta.overseasCount}/8</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {teamSquad.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPoster(true)}
                    className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Poster & Export</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInspectTeam(null);
                    setShowPoster(false);
                  }}
                  className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-2 sm:px-3 text-xs font-bold text-white hover:bg-white/20 active:scale-95"
                  title="Close Squad Roster"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Close</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {loadingSquad ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  Loading squad roster...
                </div>
              ) : teamSquad.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-slate-400">
                  No players bought by {inspectedMeta.teamCode} yet.
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {teamSquad.map((item) => (
                    <div
                      key={item.lotId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-stadium-950 p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerHeadshot
                          player={item.player}
                          teamCode={inspectedMeta.teamCode}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="text-xs font-bold text-white truncate">
                              {item.player.name}
                            </span>
                            {item.player.isOverseas && (
                              <span className="text-[10px] text-sky-300">✈️</span>
                            )}
                            {item.isRetention && (
                              <span className="rounded bg-amber-500/25 px-1.5 py-0.2 text-[9px] font-black text-amber-300">
                                ⭐ RETAINED
                              </span>
                            )}
                            {item.isRtmBuy && (
                              <span className="rounded bg-sky-500/25 px-1.5 py-0.2 text-[9px] font-black text-sky-300">
                                🏏 RTM
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                            <span
                              className={`rounded border px-1.5 py-0.2 text-[9px] font-bold ${roleBadgeClasses(
                                item.player.role
                              )}`}
                            >
                              {item.player.role}
                            </span>
                            <span>{item.player.isCapped ? 'Capped' : 'Uncapped'}</span>
                            <span>• OVR {item.player.overallRating}</span>
                          </div>
                        </div>
                      </div>
                      <div className="tabular-nums font-mono text-xs font-black text-emerald-400">
                        {formatLakhs(item.soldPriceLakhs)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Bottom Footer: Prominent Close and Return to Auction Buttons */}
            <div className="flex items-center justify-between border-t border-white/10 bg-stadium-950 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setInspectTeam(null);
                  setShowPoster(false);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20 active:scale-95 transition"
              >
                <X className="h-4 w-4" />
                <span>Close Roster</span>
              </button>

              {room.status === 'ACTIVE' && onGoToStage && (
                <button
                  type="button"
                  onClick={() => {
                    setInspectTeam(null);
                    setShowPoster(false);
                    onGoToStage();
                  }}
                  className="btn-sports-paddle flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-black uppercase tracking-wider text-stadium-950 shadow-lg active:scale-95 transition"
                >
                  <Gavel className="h-4 w-4" />
                  <span>Return to Bidding Stage ⚡</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showPoster && inspectedMeta && (
        <SquadPosterModal
          open={showPoster}
          onClose={() => setShowPoster(false)}
          teamCode={inspectedMeta.teamCode}
          teamName={inspectedMeta.teamName}
          ownerName={inspectedMeta.ownerName || 'None'}
          purseRemainingLakhs={inspectedMeta.purseRemainingLakhs}
          totalPurseLakhs={room.initialPurseLakhs}
          squad={teamSquad.map((item) => ({
            ...item.player,
            soldPriceLakhs: item.soldPriceLakhs,
            soldToTeam: item.soldToTeam,
          }))}
        />
      )}
    </div>
  );
});
