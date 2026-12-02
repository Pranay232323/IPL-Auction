import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { Gavel, Users, ListFilter, ArrowLeftRight, BellOff, MessageSquare, Ban, Hand } from 'lucide-react';
import { apiRequest } from '../api/http';
import { AnalysisDashboard } from '../components/AnalysisDashboard';
import { AuctionStage } from '../components/AuctionStage';
import { RoomPlayerListsPanel } from '../components/RoomPlayerListsPanel';
import { TeamsOverviewPanel } from '../components/TeamsOverviewPanel';
import { TradeHubModal } from '../components/TradeHubModal';
import { VoiceAndChatPanel } from '../components/VoiceAndChatPanel';
import { WaitingRoomView } from '../components/WaitingRoomView';
import {
  ActiveLotState,
  BidEntryDTO,
  ChatMessageDTO,
  PlayerDTO,
  PublicUser,
  RoomAnalysisReport,
  RoomSnapshot,
  RoomStatus,
  RoomTeamState,
  RTMPromptState,
  TeamCode,
  TradeDTO,
  VoicePeerMeta,
} from '../types';
import { playBidBlip, playSoldGavel, playUnsoldStamp } from '../utils/sound';
import { formatLakhs, getFranchiseMeta } from '../utils/format';
import { FRANCHISE_CARD_THEMES, FranchiseLogo } from '../utils/franchiseAssets';
import { hapticTap, hapticUrgent, isMobileViewport } from '../utils/haptics';

interface MobileThumbBidDockProps {
  room: RoomSnapshot;
  myTeam: RoomTeamState | null;
  serverOffsetMs: number;
  onBid: (teamCode: TeamCode) => void;
  onPass: () => void;
  onJumpToStage: () => void;
  onJumpToChat: () => void;
}

const MobileThumbBidDock: React.FC<MobileThumbBidDockProps> = React.memo(({
  room,
  myTeam,
  serverOffsetMs,
  onBid,
  onPass,
  onJumpToStage,
  onJumpToChat,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(room.timerSeconds * 1000);
  const lot = room.currentLot;
  const status: RoomStatus = room.status;

  useEffect(() => {
    if (status === 'PAUSED') {
      setRemainingMs(room.pausedRemainingMs ?? room.timerSeconds * 1000);
      return;
    }
    if (!room.timerEndsAt || status !== 'ACTIVE') {
      setRemainingMs(0);
      return;
    }
    const tick = () => {
      const syncedNow = Date.now() + serverOffsetMs;
      setRemainingMs(Math.max(0, room.timerEndsAt! - syncedNow));
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [room.timerEndsAt, status, room.pausedRemainingMs, room.timerSeconds, serverOffsetMs]);

  if (!lot || lot.status !== 'ON_BLOCK') return null;

  const totalTimerMs = (room.acceleratedMode ? Math.min(8, room.timerSeconds) : room.timerSeconds) * 1000;
  const pctRemaining = Math.min(100, Math.max(0, (remainingMs / totalTimerMs) * 100));
  const secondsDisplay = (remainingMs / 1000).toFixed(1);
  const isUrgent = remainingMs > 0 && remainingMs <= 4000 && status === 'ACTIVE';

  const isLeadingBidder = Boolean(myTeam && lot.currentBidderTeam === myTeam.teamCode);
  const hasPassed = Boolean(myTeam && room.passedTeams.includes(myTeam.teamCode));
  const nextMin = lot.nextMinBidLakhs || 0;

  let blockReason: string | null = null;
  if (!myTeam) {
    blockReason = 'Spectator';
  } else if (status === 'PAUSED') {
    blockReason = 'Paused';
  } else if (isLeadingBidder) {
    blockReason = `${myTeam.teamCode} Leading`;
  } else if (myTeam.squadCount >= room.maxSquadSize) {
    blockReason = 'Squad Full';
  } else if (lot.player.isOverseas && myTeam.overseasCount >= room.maxOverseas) {
    blockReason = 'OS Full';
  } else if (nextMin > myTeam.purseRemainingLakhs) {
    blockReason = 'Low Purse';
  }

  const canBid = !blockReason && Boolean(myTeam && status === 'ACTIVE');
  const myTheme = myTeam ? FRANCHISE_CARD_THEMES[myTeam.teamCode] : null;
  const leadingMeta = getFranchiseMeta(lot.currentBidderTeam);

  return (
    <div className="fixed inset-x-0 bottom-9 z-40 border-t border-amber-400/50 bg-[#050C1D]/95 shadow-[0_-10px_28px_rgba(0,0,0,0.88)] backdrop-blur-md lg:hidden">
      {/* Slim Top Countdown Bar */}
      <div className="h-1 w-full bg-stadium-950">
        <div
          className={`h-full transition-all duration-100 ${
            isUrgent ? 'bg-rose-500' : 'bg-gradient-to-r from-emerald-400 to-amber-400'
          }`}
          style={{ width: `${pctRemaining}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
        {/* Tap left readout to jump to Stage card */}
        <button
          type="button"
          onClick={onJumpToStage}
          className="min-w-0 flex-1 text-left active:opacity-80"
        >
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
            <span
              className={`font-mono ${
                isUrgent ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
              }`}
            >
              {status === 'PAUSED' ? 'PAUSED' : `${secondsDisplay}s`}
            </span>
            <span className="text-slate-500">•</span>
            <span className="truncate text-white font-display text-xs">
              {lot.player.name}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="font-mono text-sm font-black text-amber-300 tabular-nums">
              {formatLakhs(lot.currentBidLakhs ?? lot.basePriceLakhs)}
            </span>
            {leadingMeta ? (
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-black text-stadium-950"
                style={{ backgroundColor: leadingMeta.primaryColor }}
              >
                {leadingMeta.code}
              </span>
            ) : (
              <span className="text-[10px] text-slate-400 font-semibold">Base</span>
            )}
          </div>
        </button>

        {/* Thumb-Zone Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onJumpToChat}
            className="flex h-10 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 active:scale-95"
            title="Scroll to Voice & Chat"
          >
            <MessageSquare className="h-4 w-4 text-amber-300" />
          </button>

          {myTeam && (
            <button
              type="button"
              disabled={isLeadingBidder || hasPassed || status !== 'ACTIVE'}
              onClick={() => {
                hapticTap();
                onPass();
              }}
              className={`flex h-10 items-center justify-center rounded-lg border px-2.5 text-[11px] font-black uppercase active:scale-95 ${
                hasPassed
                  ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                  : 'border-white/15 bg-white/5 text-slate-300 disabled:opacity-35'
              }`}
              title="Pass on current player"
            >
              <Ban className="h-3.5 w-3.5" />
            </button>
          )}

          {myTeam ? (
            <button
              type="button"
              disabled={!canBid}
              onClick={() => {
                hapticTap();
                onBid(myTeam.teamCode);
              }}
              style={
                canBid && myTheme
                  ? { background: myTheme.buttonGradient, color: myTheme.buttonText }
                  : undefined
              }
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 font-display text-sm font-black uppercase tracking-wider transition ${
                canBid
                  ? 'border border-white/25 shadow-lg active:scale-95'
                  : 'border border-white/10 bg-white/5 text-slate-400 opacity-65'
              }`}
            >
              {canBid ? (
                <>
                  <FranchiseLogo teamCode={myTeam.teamCode} size="xs" />
                  <span className="tabular-nums">{formatLakhs(nextMin)}</span>
                </>
              ) : (
                <>
                  <Hand className="h-3.5 w-3.5" />
                  <span className="text-[11px]">{blockReason}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onJumpToStage}
              className="btn-sports-paddle flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-black uppercase text-stadium-950 active:scale-95"
            >
              <Gavel className="h-3.5 w-3.5" />
              <span>Stage</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

interface RoomArenaPageProps {
  roomCode: string;
  user: PublicUser;
  socket: Socket | null;
  onExitRoom: () => void;
}

export const RoomArenaPage: React.FC<RoomArenaPageProps> = ({
  roomCode,
  user,
  socket,
  onExitRoom,
}) => {
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastError, setToastError] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);

  const [voiceParticipants, setVoiceParticipants] = useState<VoicePeerMeta[]>([]);
  const [hammerBanner, setHammerBanner] = useState<{
    lotId?: string;
    type: 'SOLD' | 'UNSOLD';
    player: PlayerDTO;
    teamCode?: TeamCode;
    priceLakhs?: number;
  } | null>(null);

  const [floatingReactions, setFloatingReactions] = useState<
    { id: string; emoji: string; sender: string; leftPct: number }[]
  >([]);

  const [analysisReport, setAnalysisReport] = useState<RoomAnalysisReport | null>(null);
  const [showLivePreviewModal, setShowLivePreviewModal] = useState(false);
  const [showTradeHub, setShowTradeHub] = useState(false);

  // Mobile responsive view tab ('stage' | 'teams' | 'pool')
  const [mobileTab, setMobileTab] = useState<'stage' | 'teams' | 'pool'>('stage');
  const [mobilePaddleVisible, setMobilePaddleVisible] = useState(true);
  const [mobileChatPopup, setMobileChatPopup] = useState<{
    id: string;
    senderName: string;
    teamCode: TeamCode | null;
    content: string;
  } | null>(null);
  const [mobileChatPopupMuted, setMobileChatPopupMuted] = useState(false);

  const mobileTabRef = useRef(mobileTab);
  mobileTabRef.current = mobileTab;
  const mobileChatPopupMutedRef = useRef(mobileChatPopupMuted);
  mobileChatPopupMutedRef.current = mobileChatPopupMuted;
  const chatPopupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenChatIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastError(msg);
    setTimeout(() => {
      setToastError((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const serverOffsetRef = useRef<number>(0);
  const syncServerClock = useCallback((serverNow?: number) => {
    if (typeof serverNow === 'number') {
      const currentOffset = serverNow - Date.now();
      if (
        serverOffsetRef.current === 0 ||
        Math.abs(currentOffset - serverOffsetRef.current) > 600
      ) {
        serverOffsetRef.current = currentOffset;
        setServerOffsetMs(currentOffset);
      }
    }
  }, []);

  // Auto-clear hammerBanner if lot changes or after 4.5s fail-safe so mobile never stays trapped on overlay
  useEffect(() => {
    if (!hammerBanner) return;
    if (
      room?.rtmPrompt ||
      (room?.currentLot?.status === 'ON_BLOCK' &&
        hammerBanner.lotId &&
        room.currentLot.lotId !== hammerBanner.lotId)
    ) {
      setHammerBanner(null);
      return;
    }
    const timer = setTimeout(() => {
      setHammerBanner((curr) => (curr === hammerBanner ? null : curr));
    }, 4500);
    return () => clearTimeout(timer);
  }, [hammerBanner, room?.currentLot?.lotId, room?.currentLot?.status, room?.rtmPrompt]);

  const emitWithAckToast = useCallback(
    (event: string, payload: Record<string, unknown>) => {
      if (!socket) {
        showToast('Connecting to live server...');
        return;
      }
      if (!socket.connected) {
        socket.connect();
        showToast('Reconnecting to auction server — please tap again.');
        return;
      }
      socket.emit(event, payload, (res?: { ok?: boolean; error?: string }) => {
        if (res && res.ok === false && res.error) {
          showToast(res.error);
        }
      });
    },
    [socket, showToast]
  );

  // Initial REST snapshot load + analysis if COMPLETED
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiRequest<{ room: RoomSnapshot }>(`/api/rooms/${roomCode}`)
      .then((res) => {
        if (cancelled) return;
        setRoom(res.room);
        syncServerClock(res.room.serverNow);
        if (res.room.status === 'COMPLETED') {
          void apiRequest<{ analysis: RoomAnalysisReport }>(
            `/api/rooms/${roomCode}/analysis`
          ).then((a) => {
            if (!cancelled) setAnalysisReport(a.analysis);
          });
        }
      })
      .catch((err) => {
        if (!cancelled) showToast(err instanceof Error ? err.message : 'Room not found');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roomCode, showToast, syncServerClock]);

  // Socket.IO Room Subscription & Event Listeners
  useEffect(() => {
    if (!socket) return;

    const joinRoomNow = () => {
      socket.emit(
        'room:join',
        { roomCode },
        (ack: {
          ok?: boolean;
          room?: RoomSnapshot;
          voiceParticipants?: VoicePeerMeta[];
          error?: string;
        }) => {
          if (ack?.ok && ack.room) {
            setRoom(ack.room);
            syncServerClock(ack.room.serverNow);
            if (ack.voiceParticipants) {
              setVoiceParticipants(ack.voiceParticipants);
            }
          } else if (ack?.error) {
            showToast(ack.error);
          }
        }
      );
    };

    joinRoomNow();
    socket.on('connect', joinRoomNow);

    const onRoomState = (nextSnap: RoomSnapshot) => {
      setRoom(nextSnap);
      syncServerClock(nextSnap.serverNow);
      if (nextSnap.rtmPrompt) {
        setHammerBanner(null);
      } else if (nextSnap.currentLot?.status === 'ON_BLOCK') {
        setHammerBanner((curr) =>
          curr && curr.lotId && curr.lotId !== nextSnap.currentLot?.lotId ? null : curr
        );
      }
    };

    const onLotStarted = (data: {
      currentLot: ActiveLotState | null;
      timerEndsAt: number | null;
      serverNow: number;
      counts: RoomSnapshot['counts'];
    }) => {
      setHammerBanner(null);
      syncServerClock(data.serverNow);
      setRoom((prev) =>
        prev
          ? {
            ...prev,
            currentLot: data.currentLot,
            timerEndsAt: data.timerEndsAt,
            passedTeams: [],
            counts: data.counts,
          }
          : prev
      );
    };

    const onTick = (data: {
      remainingMs: number;
      timerEndsAt: number;
      serverNow: number;
    }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (prev.timerEndsAt === data.timerEndsAt) return prev;
        return { ...prev, timerEndsAt: data.timerEndsAt };
      });
    };

    const onBidPlaced = (data: {
      bid: BidEntryDTO;
      currentLot: ActiveLotState | null;
      timerEndsAt: number | null;
      serverNow: number;
      passedTeams: TeamCode[];
    }) => {
      playBidBlip();
      syncServerClock(data.serverNow);
      setRoom((prev) => {
        if (!prev) return prev;
        const dedupedBids = [
          data.bid,
          ...prev.recentBids.filter((b) => b.id !== data.bid.id),
        ].slice(0, 30);
        return {
          ...prev,
          currentLot: data.currentLot,
          timerEndsAt: data.timerEndsAt,
          passedTeams: data.passedTeams,
          recentBids: dedupedBids,
        };
      });
    };

    const onPassUpdated = (data: { passedTeams: TeamCode[] }) => {
      setRoom((prev) => (prev ? { ...prev, passedTeams: data.passedTeams } : prev));
    };

    const onLotSold = (data: {
      lotId?: string;
      player: PlayerDTO;
      soldToTeam: TeamCode;
      soldPriceLakhs: number;
    }) => {
      playSoldGavel();
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          currentLot: prev.currentLot
            ? {
              ...prev.currentLot,
              currentBidLakhs: data.soldPriceLakhs,
              currentBidderTeam: data.soldToTeam,
              status: 'SOLD',
            }
            : prev.currentLot,
        };
      });
      setHammerBanner({
        lotId: data.lotId,
        type: 'SOLD',
        player: data.player,
        teamCode: data.soldToTeam,
        priceLakhs: data.soldPriceLakhs,
      });
    };

    const onLotUnsold = (data: { lotId?: string; player: PlayerDTO }) => {
      playUnsoldStamp();
      setHammerBanner({
        lotId: data.lotId,
        type: 'UNSOLD',
        player: data.player,
      });
    };

    const onChatMessage = (msg: ChatMessageDTO) => {
      const alreadySeen = seenChatIdsRef.current.has(msg.id);
      if (!alreadySeen) {
        seenChatIdsRef.current.add(msg.id);
        if (seenChatIdsRef.current.size > 200) {
          const oldest = seenChatIdsRef.current.values().next().value;
          if (oldest) seenChatIdsRef.current.delete(oldest);
        }
      }

      setRoom((prev) => {
        if (!prev) return prev;
        if (prev.recentChat.some((c) => c.id === msg.id)) return prev;
        return {
          ...prev,
          recentChat: [...prev.recentChat, msg].slice(-80),
        };
      });

      // Mobile-only non-annoying 2-second popup for messages sent by OTHER managers
      if (
        !alreadySeen &&
        msg.userId !== user.id &&
        msg.messageType !== 'SYSTEM' &&
        isMobileViewport() &&
        !mobileChatPopupMutedRef.current
      ) {
        const chatAnchor = document.getElementById('mobile-voice-chat-anchor');
        const chatVisibleNow =
          mobileTabRef.current === 'stage' &&
          Boolean(chatAnchor) &&
          (() => {
            const rect = chatAnchor!.getBoundingClientRect();
            return rect.top < window.innerHeight - 100 && rect.bottom > 80;
          })();

        if (!chatVisibleNow) {
          setMobileChatPopup({
            id: msg.id,
            senderName: msg.senderName,
            teamCode: msg.teamCode,
            content: msg.content,
          });
          if (chatPopupTimerRef.current) {
            clearTimeout(chatPopupTimerRef.current);
          }
          chatPopupTimerRef.current = setTimeout(() => {
            setMobileChatPopup(null);
            chatPopupTimerRef.current = null;
          }, 2000);
        }
      }
    };

    const onChatReaction = (msg: ChatMessageDTO) => {
      const id = msg.id;
      const leftPct = 15 + Math.floor(Math.random() * 70);
      setFloatingReactions((prev) => [
        ...prev,
        { id, emoji: msg.content, sender: msg.senderName, leftPct },
      ]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2500);
    };

    const onVoiceParticipants = (data: { participants: VoicePeerMeta[] }) => {
      setVoiceParticipants(data.participants);
    };

    const onRtmPrompt = (prompt: RTMPromptState) => {
      hapticUrgent();
      setRoom((prev) => (prev ? { ...prev, rtmPrompt: prompt } : prev));
    };

    const onAuctionCompleted = (data: {
      analysis: RoomAnalysisReport;
      room: RoomSnapshot;
    }) => {
      setHammerBanner(null);
      setAnalysisReport(data.analysis);
      setRoom(data.room);
      setShowLivePreviewModal(false);
    };

    const onTradeProposed = (data: { trade: TradeDTO; snapshot: RoomSnapshot }) => {
      setRoom(data.snapshot);
    };
    const onTradeAccepted = (data: {
      trade: TradeDTO;
      snapshot: RoomSnapshot;
      analysis?: RoomAnalysisReport;
    }) => {
      setRoom(data.snapshot);
      if (data.analysis) setAnalysisReport(data.analysis);
    };
    const onTradeRejected = (data: { trade: TradeDTO; snapshot: RoomSnapshot }) => {
      setRoom(data.snapshot);
    };
    const onTradeCancelled = (data: { trade: TradeDTO; snapshot: RoomSnapshot }) => {
      setRoom(data.snapshot);
    };
    const onTradeWindowOpened = (data: {
      tradeWindowEndsAt: number;
      snapshot: RoomSnapshot;
    }) => {
      setRoom(data.snapshot);
      setShowTradeHub(true);
    };
    const onTradeWindowClosed = (data: {
      snapshot: RoomSnapshot;
      analysis: RoomAnalysisReport;
    }) => {
      setRoom(data.snapshot);
      setAnalysisReport(data.analysis);
    };

    const onAuctionError = (data: { error: string }) => {
      showToast(data.error);
    };

    const onRoomDeleted = (data: { message?: string }) => {
      showToast(data?.message || 'Auction room was deleted.');
      onExitRoom();
    };

    const onPlayerRemoved = (data: { teamCode: TeamCode; removedUserId: string }) => {
      if (data.removedUserId === user.id) {
        showToast(`Host removed you from ${data.teamCode}.`);
      }
    };

    socket.on('room:state', onRoomState);
    socket.on('auction:lot_started', onLotStarted);
    socket.on('auction:tick', onTick);
    socket.on('auction:bid_placed', onBidPlaced);
    socket.on('auction:pass_updated', onPassUpdated);
    socket.on('auction:rtm_prompt', onRtmPrompt);
    socket.on('auction:lot_sold', onLotSold);
    socket.on('auction:lot_unsold', onLotUnsold);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:reaction', onChatReaction);
    socket.on('voice:participants', onVoiceParticipants);
    socket.on('auction:completed', onAuctionCompleted);
    socket.on('trade:proposed', onTradeProposed);
    socket.on('trade:accepted', onTradeAccepted);
    socket.on('trade:rejected', onTradeRejected);
    socket.on('trade:cancelled', onTradeCancelled);
    socket.on('trade:window_opened', onTradeWindowOpened);
    socket.on('trade:window_closed', onTradeWindowClosed);
    socket.on('auction:error', onAuctionError);
    socket.on('room:deleted', onRoomDeleted);
    socket.on('room:player_removed', onPlayerRemoved);

    return () => {
      if (chatPopupTimerRef.current) {
        clearTimeout(chatPopupTimerRef.current);
        chatPopupTimerRef.current = null;
      }
      socket.emit('room:leave', { roomCode });
      socket.off('connect', joinRoomNow);
      socket.off('room:state', onRoomState);
      socket.off('auction:lot_started', onLotStarted);
      socket.off('auction:tick', onTick);
      socket.off('auction:bid_placed', onBidPlaced);
      socket.off('auction:pass_updated', onPassUpdated);
      socket.off('auction:rtm_prompt', onRtmPrompt);
      socket.off('auction:lot_sold', onLotSold);
      socket.off('auction:lot_unsold', onLotUnsold);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:reaction', onChatReaction);
      socket.off('voice:participants', onVoiceParticipants);
      socket.off('auction:completed', onAuctionCompleted);
      socket.off('trade:proposed', onTradeProposed);
      socket.off('trade:accepted', onTradeAccepted);
      socket.off('trade:rejected', onTradeRejected);
      socket.off('trade:cancelled', onTradeCancelled);
      socket.off('trade:window_opened', onTradeWindowOpened);
      socket.off('trade:window_closed', onTradeWindowClosed);
      socket.off('auction:error', onAuctionError);
      socket.off('room:deleted', onRoomDeleted);
      socket.off('room:player_removed', onPlayerRemoved);
    };
  }, [socket, roomCode, showToast, syncServerClock, onExitRoom, user.id]);

  const handleRtmDecision = useCallback(
    (decision: 'MATCH' | 'DECLINE') => {
      socket?.emit(
        'auction:rtm_decision',
        { roomCode, decision },
        (res?: { ok?: boolean; error?: string }) => {
          if (res && !res.ok && res.error) {
            showToast(res.error);
          }
        }
      );
    },
    [socket, roomCode, showToast]
  );

  const handleRtmRaise = useCallback(
    (action: 'RAISE' | 'PASS', amountLakhs?: number) => {
      socket?.emit(
        'auction:rtm_raise',
        { roomCode, action, raiseAmountLakhs: amountLakhs },
        (res?: { ok?: boolean; error?: string }) => {
          if (res && !res.ok && res.error) {
            showToast(res.error);
          }
        }
      );
    },
    [socket, roomCode, showToast]
  );

  const fetchLiveAnalysisPreview = async (openModal = true) => {
    try {
      const res = await apiRequest<{ analysis: RoomAnalysisReport }>(
        `/api/rooms/${roomCode}/analysis?refresh=1`
      );
      setAnalysisReport(res.analysis);
      if (openModal) setShowLivePreviewModal(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to compute rankings');
    }
  };

  const handleProposeTrade = useCallback(
    async (payload: {
      proposerTeam: TeamCode;
      receiverTeam: TeamCode;
      offeredPlayerIds: number[];
      requestedPlayerIds: number[];
      purseTransferLakhs: number;
    }) => {
      await apiRequest(`/api/rooms/${roomCode}/trades`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    [roomCode]
  );

  const handleRespondTrade = useCallback(
    async (tradeId: string, decision: 'ACCEPT' | 'REJECT') => {
      const res = await apiRequest<{ analysis?: RoomAnalysisReport }>(
        `/api/rooms/${roomCode}/trades/${tradeId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ decision }),
        }
      );
      if (res.analysis) {
        setAnalysisReport(res.analysis);
      }
    },
    [roomCode]
  );

  const handleCancelTrade = useCallback(
    async (tradeId: string) => {
      await apiRequest(`/api/rooms/${roomCode}/trades/${tradeId}/cancel`, {
        method: 'POST',
      });
    },
    [roomCode]
  );

  const handleConcludeWindow = useCallback(async () => {
    const res = await apiRequest<{ analysis: RoomAnalysisReport }>(
      `/api/rooms/${roomCode}/trades/conclude`,
      { method: 'POST' }
    );
    if (res.analysis) {
      setAnalysisReport(res.analysis);
    }
  }, [roomCode]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm font-semibold text-slate-400">
        Connecting to IPL Auction Arena #{roomCode}...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-base font-bold text-rose-300">
          Auction room #{roomCode} could not be found.
        </p>
        <button
          onClick={onExitRoom}
          className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-stadium-950"
        >
          Return to Rooms Lobby
        </button>
      </div>
    );
  }

  const myTeam = room.teams.find((t) => t.userId === user.id) || null;

  return (
    <div className="mx-auto max-w-[1600px] px-2.5 py-4 sm:px-5">
      {/* Toast Error Notification */}
      {toastError && (
        <div className="fixed bottom-16 right-4 z-50 max-w-sm rounded-xl border border-rose-500/50 bg-stadium-950/95 px-4 py-3 text-xs font-bold text-rose-300 shadow-2xl sm:bottom-5">
          ⚠️ {toastError}
        </div>
      )}

      {/* Mobile-Only Non-Annoying 2-Second Chat Toast Popup (< lg) */}
      {mobileChatPopup && (
        <div className="pointer-events-none fixed inset-x-3 top-14 z-50 flex justify-center lg:hidden">
          <div
            onClick={() => {
              setMobileChatPopup(null);
              if (mobileTab !== 'stage') {
                setMobileTab('stage');
              }
              setTimeout(() => {
                document
                  .getElementById('mobile-voice-chat-anchor')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            className="pointer-events-auto flex w-full max-w-md cursor-pointer items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-[#07132E]/95 px-3 py-2 shadow-2xl backdrop-blur-md active:scale-[0.99]"
          >
            <div className="flex min-w-0 items-center gap-2 text-xs">
              {mobileChatPopup.teamCode ? (
                <span
                  className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black text-stadium-950"
                  style={{
                    backgroundColor:
                      getFranchiseMeta(mobileChatPopup.teamCode)?.primaryColor || '#FACC15',
                  }}
                >
                  {mobileChatPopup.teamCode}
                </span>
              ) : (
                <MessageSquare className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              )}
              <span className="shrink-0 font-bold text-amber-200">
                {mobileChatPopup.senderName}:
              </span>
              <span className="truncate text-slate-100">{mobileChatPopup.content}</span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMobileChatPopupMuted(true);
                setMobileChatPopup(null);
              }}
              className="shrink-0 rounded-md p-1 text-slate-400 hover:text-white"
              title="Mute chat popups"
            >
              <BellOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ================= 1. WAITING LOBBY STATE ================= */}
      {room.status === 'WAITING' && (
        <WaitingRoomView
          room={room}
          currentUserId={user.id}
          onClaimTeam={(teamCode) =>
            emitWithAckToast('room:claim_team', { roomCode, teamCode })
          }
          onToggleReady={(isReady) =>
            emitWithAckToast('room:ready', { roomCode, isReady })
          }
          onConfigureBots={(mode, teamCode) =>
            emitWithAckToast('room:configure_bots', { roomCode, mode, teamCode })
          }
          onRemovePlayer={(teamCode, replaceWithBot) =>
            emitWithAckToast('room:remove_player', { roomCode, teamCode, replaceWithBot })
          }
          onStartAuction={() => emitWithAckToast('auction:start', { roomCode })}
          voiceAndChatNode={
            <VoiceAndChatPanel
              socket={socket}
              roomCode={roomCode}
              currentUserId={user.id}
              myTeamCode={myTeam?.teamCode || null}
              chatMessages={room.recentChat}
              recentBids={room.recentBids}
              voiceParticipants={voiceParticipants}
              compact
              onSendChat={(content) =>
                socket?.emit('chat:send', { roomCode, content })
              }
              onSendReaction={(emoji) =>
                socket?.emit('chat:react', { roomCode, emoji })
              }
            />
          }
        />
      )}

      {/* ================= 2. ACTIVE / PAUSED LIVE AUCTION STATE ================= */}
      {(room.status === 'ACTIVE' || room.status === 'PAUSED') && (
        <div className="pb-20 lg:pb-0">
          {/* Mobile Navigation Switcher (< 1024px) — Stage includes Voice & Chat right below */}
          <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-stadium-900 p-1 lg:hidden">
            {[
              { id: 'stage', label: 'Stage & Chat', icon: Gavel },
              { id: 'teams', label: '10 Teams', icon: Users },
              { id: 'pool', label: 'Lists', icon: ListFilter },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setMobileTab(tab.id as 'stage' | 'teams' | 'pool')
                  }
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-black transition active:scale-95 ${active
                    ? 'bg-amber-500 text-stadium-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-300 hover:bg-white/5'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Live Mid-Auction Ranking Modal */}
          {showLivePreviewModal && analysisReport && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowLivePreviewModal(false);
              }}
              className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-3 backdrop-blur-sm sm:p-6"
            >
              <div className="mx-auto max-w-6xl">
                <AnalysisDashboard
                  report={analysisReport}
                  isModalPreview
                  onClosePreview={() => setShowLivePreviewModal(false)}
                  onRefresh={() => void fetchLiveAnalysisPreview(true)}
                />
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left Column: 10 Franchises Live Purse & Squads */}
            <div
              className={`${mobileTab === 'teams' ? 'block' : 'hidden'
                } lg:col-span-3 lg:block`}
            >
              <TeamsOverviewPanel
                room={room}
                currentUserId={user.id}
                onGoToStage={() => setMobileTab('stage')}
                onClaimTeam={(teamCode) =>
                  emitWithAckToast('room:claim_team', { roomCode, teamCode })
                }
                onRemovePlayer={(teamCode, replaceWithBot) =>
                  emitWithAckToast('room:remove_player', { roomCode, teamCode, replaceWithBot })
                }
              />
            </div>

            {/* Center Column: Auction Stage + Player Lists */}
            <div
              className={`${mobileTab === 'stage' || mobileTab === 'pool' ? 'block' : 'hidden'
                } space-y-4 lg:col-span-6 lg:block`}
            >
              <div className={mobileTab === 'pool' ? 'hidden lg:block' : 'block'}>
                <AuctionStage
                  room={room}
                  currentUserId={user.id}
                  serverOffsetMs={serverOffsetMs}
                  hammerBanner={hammerBanner}
                  floatingReactions={floatingReactions}
                  onBid={(teamCode, amountLakhs) =>
                    emitWithAckToast('auction:bid', { roomCode, teamCode, amountLakhs })
                  }
                  onPass={() => emitWithAckToast('auction:pass', { roomCode })}
                  onPause={() => emitWithAckToast('auction:pause', { roomCode })}
                  onResume={() => emitWithAckToast('auction:resume', { roomCode })}
                  onSkip={() => emitWithAckToast('auction:skip', { roomCode })}
                  onToggleAccelerated={(enabled) =>
                    emitWithAckToast('auction:accelerated', { roomCode, enabled })
                  }
                  onUnsoldRound={() => emitWithAckToast('auction:unsold_round', { roomCode })}
                  onFinishAuction={() => emitWithAckToast('auction:finish', { roomCode })}
                  onClaimTeam={(teamCode) =>
                    emitWithAckToast('room:claim_team', { roomCode, teamCode })
                  }
                  onOpenLiveRankPreview={() => void fetchLiveAnalysisPreview(true)}
                  onRtmDecision={handleRtmDecision}
                  onRtmRaise={handleRtmRaise}
                  onMobilePaddleVisibilityChange={setMobilePaddleVisible}
                />
              </div>

              <div className={mobileTab === 'stage' ? 'hidden lg:block' : 'block'}>
                <RoomPlayerListsPanel
                  roomCode={roomCode}
                  soldCount={room.counts.sold}
                  unsoldCount={room.counts.unsold}
                  upcomingCount={room.counts.upcoming}
                />
              </div>
            </div>

            {/* Right Column on Desktop / Directly Below Stage Card on Mobile */}
            <div
              id="mobile-voice-chat-anchor"
              className={`${mobileTab === 'stage' ? 'block' : 'hidden'
                } lg:col-span-3 lg:block scroll-mt-16`}
            >
              <VoiceAndChatPanel
                socket={socket}
                roomCode={roomCode}
                currentUserId={user.id}
                myTeamCode={myTeam?.teamCode || null}
                chatMessages={room.recentChat}
                recentBids={room.recentBids}
                voiceParticipants={voiceParticipants}
                onSendChat={(content) =>
                  socket?.emit('chat:send', { roomCode, content })
                }
                onSendReaction={(emoji) =>
                  socket?.emit('chat:react', { roomCode, emoji })
                }
              />
            </div>
          </div>

          {/* Mobile-Only Sticky Thumb-Zone Bid Dock (Shown when scrolling to chat or viewing Teams/Lists) */}
          {!hammerBanner &&
            !room.rtmPrompt &&
            (mobileTab !== 'stage' || !mobilePaddleVisible) && (
              <MobileThumbBidDock
                room={room}
                myTeam={myTeam}
                serverOffsetMs={serverOffsetMs}
                onBid={(teamCode) =>
                  emitWithAckToast('auction:bid', { roomCode, teamCode })
                }
                onPass={() => emitWithAckToast('auction:pass', { roomCode })}
                onJumpToStage={() => {
                  setMobileTab('stage');
                  setTimeout(() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }, 40);
                }}
                onJumpToChat={() => {
                  setMobileTab('stage');
                  setTimeout(() => {
                    document
                      .getElementById('mobile-voice-chat-anchor')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 60);
                }}
              />
            )}
        </div>
      )}

      {/* ================= 3. COMPLETED POST-AUCTION AI RANKINGS STATE ================= */}
      {room.status === 'COMPLETED' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8 xl:col-span-9">
            {/* Post-Auction Trade Window Banner */}
            {room.tradeWindowActive ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/20 via-stadium-900 to-stadium-950 p-4 shadow-xl">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/30 text-amber-300 shadow">
                    <ArrowLeftRight className="h-5 w-5 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-white">
                        Post-Auction Trade Window is Active!
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300">
                        5-Minute Window
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Swap players or transfer purse cash with other franchises before final rosters lock.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowTradeHub(true)}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-5 py-2.5 text-xs font-black text-stadium-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>OPEN TRADE HUB</span>
                </button>
              </div>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowTradeHub(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-stadium-900/80 px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-white/20 hover:text-white"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-amber-400" />
                  <span>Franchise Trade Hub</span>
                </button>
              </div>
            )}

            {analysisReport ? (
              <AnalysisDashboard
                report={analysisReport}
                onRefresh={() => void fetchLiveAnalysisPreview(false)}
              />
            ) : (
              <div className="rounded-2xl border border-white/15 bg-stadium-900 p-10 text-center text-sm text-slate-300">
                Computing AI Post-Auction Team Rankings (#1–#10)...
              </div>
            )}

            <RoomPlayerListsPanel
              roomCode={roomCode}
              soldCount={room.counts.sold}
              unsoldCount={room.counts.unsold}
              upcomingCount={room.counts.upcoming}
            />
          </div>

          <div className="lg:col-span-4 xl:col-span-3">
            <VoiceAndChatPanel
              socket={socket}
              roomCode={roomCode}
              currentUserId={user.id}
              myTeamCode={myTeam?.teamCode || null}
              chatMessages={room.recentChat}
              recentBids={room.recentBids}
              voiceParticipants={voiceParticipants}
              onSendChat={(content) =>
                socket?.emit('chat:send', { roomCode, content })
              }
              onSendReaction={(emoji) =>
                socket?.emit('chat:react', { roomCode, emoji })
              }
            />
          </div>
        </div>
      )}

      {/* Post-Auction Trade Hub Modal */}
      <TradeHubModal
        isOpen={showTradeHub}
        onClose={() => setShowTradeHub(false)}
        room={room}
        currentUserId={user.id}
        onProposeTrade={handleProposeTrade}
        onRespondTrade={handleRespondTrade}
        onCancelTrade={handleCancelTrade}
        onConcludeWindow={handleConcludeWindow}
      />
    </div>
  );
};
