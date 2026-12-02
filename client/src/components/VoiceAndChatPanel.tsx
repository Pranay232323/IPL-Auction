import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Room as LiveKitRoom,
  RoomEvent,
  Track,
  Participant,
} from 'livekit-client';
import { Socket } from 'socket.io-client';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Volume2,
  VolumeX,
  Send,
  MessageSquare,
  History,
  Info,
  Radio,
  Wifi,
} from 'lucide-react';
import { apiRequest } from '../api/http';
import {
  BidEntryDTO,
  ChatMessageDTO,
  TeamCode,
  VoiceConfigResponse,
  VoicePeerMeta,
} from '../types';
import { formatLakhs, getFranchiseMeta } from '../utils/format';
import { hapticTap } from '../utils/haptics';

interface VoiceAndChatPanelProps {
  socket: Socket | null;
  roomCode: string;
  currentUserId: string;
  myTeamCode: TeamCode | null;
  chatMessages: ChatMessageDTO[];
  recentBids: BidEntryDTO[];
  voiceParticipants: VoicePeerMeta[];
  compact?: boolean;
  onSendChat: (content: string) => void;
  onSendReaction: (emoji: string) => void;
}

const REACTION_EMOJIS = ['🔥', '🔨', '💰', '😱', '👏', '😂', '🧠', '💔'];
const MAX_MESH_PEERS = 4;
const RELAY_SAMPLE_RATE = 16000;

// G.711 mu-law compression (~1.6 KB per 100ms frame @ 16kHz) for reliable cross-NAT mobile voice
function linearToUlaw(sample: number): number {
  const BIAS = 0x84;
  const CLIP = 32635;
  let pcm = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
  let sign = 0;
  if (pcm < 0) {
    sign = 0x80;
    pcm = -pcm;
  }
  if (pcm > CLIP) pcm = CLIP;
  pcm += BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1);
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return (~(sign | (exponent << 4) | mantissa)) & 0xff;
}

function ulawToLinear(ulawByte: number): number {
  const u = (~ulawByte) & 0xff;
  const sign = u & 0x80;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  return (sign ? -sample : sample) / 32768;
}

function downsampleTo16kUlaw(input: Float32Array, inputRate: number): Uint8Array {
  if (inputRate <= RELAY_SAMPLE_RATE) {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = linearToUlaw(input[i]);
    return out;
  }
  const ratio = inputRate / RELAY_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Uint8Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    out[i] = linearToUlaw(count > 0 ? sum / count : input[start]);
  }
  return out;
}

export const VoiceAndChatPanel: React.FC<VoiceAndChatPanelProps> = React.memo(({
  socket,
  roomCode,
  currentUserId,
  myTeamCode,
  chatMessages,
  recentBids,
  voiceParticipants,
  compact = false,
  onSendChat,
  onSendReaction,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'bids'>('chat');
  const [draft, setDraft] = useState('');

  // Voice State
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfigResponse | null>(null);
  const [showVoiceInfo, setShowVoiceInfo] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [connectingVoice, setConnectingVoice] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const [relayActive, setRelayActive] = useState(false);
  const [pttMode, setPttMode] = useState(false);
  const [pttHolding, setPttHolding] = useState(false);
  const [lkParticipants, setLkParticipants] = useState<
    { identity: string; name: string; teamCode: TeamCode | null; muted: boolean }[]
  >([]);

  // Live refs so socket handlers never suffer stale closures or race conditions
  const inCallRef = useRef(false);
  const micMutedRef = useRef(false);
  const deafenedRef = useRef(false);
  const voiceCountRef = useRef(0);

  // LiveKit Room Ref
  const lkRoomRef = useRef<LiveKitRoom | null>(null);
  const remoteAudioContainerRef = useRef<HTMLDivElement | null>(null);

  // WebRTC P2P Mesh + Relay Refs
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const connectedP2PPeersRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const makingOfferRef = useRef<Set<string>>(new Set());
  const remoteStreamsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const peerPlayHeadRef = useRef<Map<string, number>>(new Map());
  const vadHangoverUntilRef = useRef<number>(0);
  const callStartedAtRef = useRef<number>(0);

  const chatListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiRequest<VoiceConfigResponse>('/api/voice/config')
      .then((cfg) => setVoiceConfig(cfg))
      .catch(() => {
        // Ignore config error
      });
  }, []);

  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [chatMessages.length]);

  useEffect(() => {
    voiceCountRef.current = voiceParticipants.length;
  }, [voiceParticipants.length]);

  const closeAllMeshPeers = useCallback(() => {
    for (const pc of peerConnsRef.current.values()) {
      try {
        pc.close();
      } catch {
        // Ignore
      }
    }
    peerConnsRef.current.clear();
    connectedP2PPeersRef.current.clear();
    pendingIceRef.current.clear();
    makingOfferRef.current.clear();

    for (const el of remoteStreamsRef.current.values()) {
      el.srcObject = null;
      el.remove();
    }
    remoteStreamsRef.current.clear();
  }, []);

  // Switch automatically to lightweight Server Relay when >4 users join without LiveKit
  useEffect(() => {
    if (!inCall || voiceConfig?.livekitConfigured) return;
    if (voiceParticipants.length > MAX_MESH_PEERS) {
      if (peerConnsRef.current.size > 0) {
        closeAllMeshPeers();
      }
      setRelayActive(true);
    }
  }, [inCall, voiceParticipants.length, voiceConfig?.livekitConfigured, closeAllMeshPeers]);

  const cleanupAllVoice = useCallback(() => {
    inCallRef.current = false;
    micMutedRef.current = false;

    if (lkRoomRef.current) {
      lkRoomRef.current.disconnect();
      lkRoomRef.current = null;
    }
    setLkParticipants([]);

    if (processorNodeRef.current) {
      try {
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current.onaudioprocess = null;
      processorNodeRef.current = null;
    }
    if (captureCtxRef.current) {
      void captureCtxRef.current.close().catch(() => {});
      captureCtxRef.current = null;
    }
    if (playbackCtxRef.current) {
      void playbackCtxRef.current.close().catch(() => {});
      playbackCtxRef.current = null;
    }
    peerPlayHeadRef.current.clear();

    closeAllMeshPeers();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (remoteAudioContainerRef.current) {
      remoteAudioContainerRef.current.innerHTML = '';
    }

    if (socket && roomCode) {
      socket.emit('voice:leave', { roomCode });
    }

    setInCall(false);
    setConnectingVoice(false);
    setRelayActive(false);
    setPttMode(false);
    setPttHolding(false);
    setSpeakingIds(new Set());
  }, [socket, roomCode, closeAllMeshPeers]);

  useEffect(() => {
    return () => {
      cleanupAllVoice();
    };
  }, [cleanupAllVoice]);

  // Apply deafen state cleanly without tearing down signaling
  useEffect(() => {
    deafenedRef.current = deafened;
    for (const audioEl of remoteStreamsRef.current.values()) {
      audioEl.muted = deafened;
    }
    if (remoteAudioContainerRef.current) {
      const els = remoteAudioContainerRef.current.querySelectorAll('audio');
      els.forEach((el) => {
        el.muted = deafened;
      });
    }
  }, [deafened]);

  // Sync LiveKit participant roster
  const syncLiveKitRoster = useCallback((room: LiveKitRoom) => {
    const all: Participant[] = [
      room.localParticipant,
      ...Array.from(room.remoteParticipants.values()),
    ];
    const mapped = all.map((p) => {
      let parsedTeam: TeamCode | null = null;
      try {
        if (p.metadata) {
          const meta = JSON.parse(p.metadata);
          parsedTeam = meta.teamCode || null;
        }
      } catch {
        // Ignore metadata parse errors
      }
      return {
        identity: p.identity,
        name: p.name || p.identity.slice(0, 8),
        teamCode: parsedTeam,
        muted: !p.isMicrophoneEnabled,
      };
    });
    setLkParticipants(mapped);
  }, []);

  // LiveKit SFU Connection
  const startLiveKitCall = async () => {
    const tokenRes = await apiRequest<{
      token: string;
      roomName: string;
      livekitUrl: string;
    }>('/api/voice/token', {
      method: 'POST',
      body: JSON.stringify({ roomCode }),
    });

    const lkRoom = new LiveKitRoom({
      adaptiveStream: true,
      dynacast: true,
    });

    lkRoom.on(RoomEvent.ParticipantConnected, () => syncLiveKitRoster(lkRoom));
    lkRoom.on(RoomEvent.ParticipantDisconnected, () => syncLiveKitRoster(lkRoom));
    lkRoom.on(RoomEvent.TrackMuted, () => syncLiveKitRoster(lkRoom));
    lkRoom.on(RoomEvent.TrackUnmuted, () => syncLiveKitRoster(lkRoom));
    lkRoom.on(RoomEvent.LocalTrackPublished, () => syncLiveKitRoster(lkRoom));

    lkRoom.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      setSpeakingIds(new Set(speakers.map((s) => s.identity)));
    });

    lkRoom.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio && remoteAudioContainerRef.current) {
        const el = track.attach();
        el.setAttribute('playsinline', 'true');
        el.muted = deafenedRef.current;
        remoteAudioContainerRef.current.appendChild(el);
        void el.play().catch(() => {});
      }
    });

    lkRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove());
    });

    lkRoom.on(RoomEvent.Disconnected, () => {
      cleanupAllVoice();
    });

    await lkRoom.connect(tokenRes.livekitUrl, tokenRes.token);
    await lkRoom.localParticipant.setMicrophoneEnabled(true);

    lkRoomRef.current = lkRoom;
    inCallRef.current = true;
    syncLiveKitRoster(lkRoom);
    setInCall(true);
    setMicMuted(false);
    micMutedRef.current = false;
  };

  // Create/manage RTCPeerConnection for built-in WebRTC P2P Mesh
  const getOrCreatePeerConnection = useCallback(
    (targetSocketId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(targetSocketId);
      if (existing && existing.connectionState !== 'closed') return existing;

      const pc = new RTCPeerConnection({
        iceServers: voiceConfig?.iceServers || [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun3.l.google.com:19302' },
        ],
      });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate && socket) {
          socket.emit('voice:signal', {
            roomCode,
            targetSocketId,
            type: 'ice-candidate',
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          connectedP2PPeersRef.current.add(targetSocketId);
        } else if (state === 'failed' || state === 'disconnected' || state === 'closed') {
          connectedP2PPeersRef.current.delete(targetSocketId);
          setRelayActive(true);
          if (state === 'failed' && typeof pc.restartIce === 'function') {
            try {
              pc.restartIce();
            } catch {
              // Relay automatically handles audio while ICE restarts
            }
          }
        }
      };

      pc.ontrack = (ev) => {
        const [stream] = ev.streams;
        if (!stream) return;
        let audioEl = remoteStreamsRef.current.get(targetSocketId);
        if (!audioEl) {
          audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          audioEl.setAttribute('playsinline', 'true');
          audioEl.muted = deafenedRef.current;
          remoteAudioContainerRef.current?.appendChild(audioEl);
          remoteStreamsRef.current.set(targetSocketId, audioEl);
        }
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {});
      };

      peerConnsRef.current.set(targetSocketId, pc);
      return pc;
    },
    [roomCode, socket, voiceConfig?.iceServers]
  );

  // Flush queued ICE candidates once remoteDescription is applied
  const flushIceQueue = useCallback(async (peerSocketId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerSocketId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(peerSocketId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidate
      }
    }
  }, []);

  // Register signaling & relay listeners at mount so NO offer/answer/ICE is ever dropped
  useEffect(() => {
    if (!socket || voiceConfig?.livekitConfigured) return;

    const handleSignal = async (data: {
      fromSocketId: string;
      type: 'offer' | 'answer' | 'ice-candidate';
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    }) => {
      if (!inCallRef.current) return;
      if (voiceCountRef.current > MAX_MESH_PEERS) return;

      try {
        const pc = getOrCreatePeerConnection(data.fromSocketId);
        if (data.type === 'offer' && data.sdp) {
          const offerCollision =
            makingOfferRef.current.has(data.fromSocketId) || pc.signalingState !== 'stable';
          const polite = (socket.id || '') < data.fromSocketId;
          if (offerCollision && !polite) {
            return;
          }

          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          await flushIceQueue(data.fromSocketId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            roomCode,
            targetSocketId: data.fromSocketId,
            type: 'answer',
            sdp: pc.localDescription,
          });
        } else if (data.type === 'answer' && data.sdp) {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            await flushIceQueue(data.fromSocketId, pc);
          }
        } else if (data.type === 'ice-candidate' && data.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          } else {
            const list = pendingIceRef.current.get(data.fromSocketId) || [];
            list.push(data.candidate);
            pendingIceRef.current.set(data.fromSocketId, list);
          }
        }
      } catch {
        // Relay bridge guarantees audio continuity on transient SDP/ICE failure
      }
    };

    const handlePeerLeft = (data: { socketId: string }) => {
      connectedP2PPeersRef.current.delete(data.socketId);
      pendingIceRef.current.delete(data.socketId);
      peerPlayHeadRef.current.delete(data.socketId);

      const pc = peerConnsRef.current.get(data.socketId);
      if (pc) {
        pc.close();
        peerConnsRef.current.delete(data.socketId);
      }
      const el = remoteStreamsRef.current.get(data.socketId);
      if (el) {
        el.srcObject = null;
        el.remove();
        remoteStreamsRef.current.delete(data.socketId);
      }
    };

    const handleAudioFrame = (data: {
      fromSocketId: string;
      userId: string;
      ulaw: ArrayBuffer | Uint8Array;
      sampleRate?: number;
    }) => {
      if (!inCallRef.current || deafenedRef.current) return;
      // Avoid duplicate audio if direct WebRTC P2P is healthy for this peer and <=4 users
      if (
        voiceCountRef.current <= MAX_MESH_PEERS &&
        connectedP2PPeersRef.current.has(data.fromSocketId)
      ) {
        return;
      }

      const ctx = playbackCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const rawBytes =
        data.ulaw instanceof Uint8Array ? data.ulaw : new Uint8Array(data.ulaw);
      if (rawBytes.length === 0) return;

      const sampleRate = data.sampleRate || RELAY_SAMPLE_RATE;
      const audioBuffer = ctx.createBuffer(1, rawBytes.length, sampleRate);
      const channelData = audioBuffer.getChannelData(0);
      for (let i = 0; i < rawBytes.length; i++) {
        channelData[i] = ulawToLinear(rawBytes[i]);
      }

      const now = ctx.currentTime;
      const prevHead = peerPlayHeadRef.current.get(data.fromSocketId) || 0;
      // Jitter buffer window: 45ms min lookahead, max 320ms drift clamp
      let startAt = Math.max(now + 0.045, prevHead);
      if (startAt > now + 0.32) {
        startAt = now + 0.06;
      }

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);
      src.start(startAt);
      peerPlayHeadRef.current.set(data.fromSocketId, startAt + audioBuffer.duration);

      // Update active speaking indicator
      setSpeakingIds((prev) => {
        if (prev.has(data.userId)) return prev;
        const next = new Set(prev);
        next.add(data.userId);
        return next;
      });
      setTimeout(() => {
        setSpeakingIds((prev) => {
          if (!prev.has(data.userId)) return prev;
          const next = new Set(prev);
          next.delete(data.userId);
          return next;
        });
      }, 280);
    };

    socket.on('voice:signal', handleSignal);
    socket.on('voice:peer_left', handlePeerLeft);
    socket.on('voice:audio_frame', handleAudioFrame);

    return () => {
      socket.off('voice:signal', handleSignal);
      socket.off('voice:peer_left', handlePeerLeft);
      socket.off('voice:audio_frame', handleAudioFrame);
    };
  }, [socket, roomCode, voiceConfig?.livekitConfigured, getOrCreatePeerConnection, flushIceQueue]);

  const startWebRtcMeshCall = async () => {
    if (!socket) throw new Error('Real-time socket not connected.');
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access requires HTTPS or localhost in a modern browser.');
    }

    // Unlock WebAudio synchronously inside user tap gesture for iOS Safari / Android Chrome
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      playbackCtxRef.current = new AudioCtx();
    }
    if (playbackCtxRef.current.state === 'suspended') {
      await playbackCtxRef.current.resume().catch(() => {});
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    localStreamRef.current = stream;
    callStartedAtRef.current = Date.now();

    // Local VAD + 16kHz u-law upstream relay bridge (active when >4 peers or P2P NAT fallback needed)
    try {
      const capCtx = new AudioCtx();
      if (capCtx.state === 'suspended') {
        await capCtx.resume().catch(() => {});
      }
      captureCtxRef.current = capCtx;
      const src = capCtx.createMediaStreamSource(stream);
      const processor = capCtx.createScriptProcessor(2048, 1, 1);
      const silentGain = capCtx.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (ev) => {
        if (!inCallRef.current) return;
        const input = ev.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / input.length);
        const now = Date.now();
        const isSpeakingNow = !micMutedRef.current && rms > 0.014;
        if (isSpeakingNow) {
          vadHangoverUntilRef.current = now + 350;
        }

        const withinHangover = !micMutedRef.current && now < vadHangoverUntilRef.current;

        setSpeakingIds((prev) => {
          const hasMe = prev.has(currentUserId);
          if (withinHangover && !hasMe) {
            const next = new Set(prev);
            next.add(currentUserId);
            return next;
          }
          if (!withinHangover && hasMe) {
            const next = new Set(prev);
            next.delete(currentUserId);
            return next;
          }
          return prev;
        });

        if (!withinHangover) return;

        // Send relay frame when >4 peers (SFU mode) OR when any peer lacks an established WebRTC P2P connection
        const peerTotal = voiceCountRef.current;
        const otherPeersCount = Math.max(0, peerTotal - 1);
        const needsRelay =
          peerTotal > MAX_MESH_PEERS ||
          (otherPeersCount > 0 && connectedP2PPeersRef.current.size < otherPeersCount);

        if (needsRelay && now - callStartedAtRef.current > 800) {
          const ulaw = downsampleTo16kUlaw(input, capCtx.sampleRate);
          socket.emit('voice:audio_frame', {
            roomCode,
            ulaw,
            sampleRate: RELAY_SAMPLE_RATE,
          });
        }
      };

      src.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(capCtx.destination);
      processorNodeRef.current = processor;
    } catch {
      // Optional WebAudio fallback
    }

    inCallRef.current = true;
    micMutedRef.current = false;

    socket.emit(
      'voice:join',
      { roomCode, teamCode: myTeamCode },
      async (res: { ok?: boolean; existingPeers?: VoicePeerMeta[]; error?: string }) => {
        if (!res?.ok) {
          setVoiceError(res?.error || 'Could not join voice room');
          cleanupAllVoice();
          return;
        }
        setInCall(true);
        setMicMuted(false);

        const existing = res.existingPeers || [];
        if (existing.length + 1 > MAX_MESH_PEERS) {
          // Use clean 1-upstream Server SFU Audio Relay when 5+ players are in call
          setRelayActive(true);
          return;
        }

        for (const peer of existing) {
          try {
            const pc = getOrCreatePeerConnection(peer.socketId);
            makingOfferRef.current.add(peer.socketId);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            makingOfferRef.current.delete(peer.socketId);
            socket.emit('voice:signal', {
              roomCode,
              targetSocketId: peer.socketId,
              type: 'offer',
              sdp: pc.localDescription,
            });
          } catch {
            makingOfferRef.current.delete(peer.socketId);
            setRelayActive(true);
          }
        }
      }
    );
  };

  const handleJoinVoice = async () => {
    setVoiceError(null);
    setConnectingVoice(true);
    try {
      if (voiceConfig?.livekitConfigured) {
        await startLiveKitCall();
      } else {
        await startWebRtcMeshCall();
      }
    } catch (err) {
      setVoiceError(
        err instanceof Error
          ? err.message
          : 'Could not access microphone. Check browser mic permissions.'
      );
      cleanupAllVoice();
    } finally {
      setConnectingVoice(false);
    }
  };

  const setMicrophoneMuted = useCallback(
    async (nextMuted: boolean) => {
      setMicMuted(nextMuted);
      micMutedRef.current = nextMuted;

      if (lkRoomRef.current) {
        await lkRoomRef.current.localParticipant.setMicrophoneEnabled(!nextMuted);
        syncLiveKitRoster(lkRoomRef.current);
      } else if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !nextMuted;
        });
        socket?.emit('voice:mute', { roomCode, muted: nextMuted });
      }
    },
    [roomCode, socket, syncLiveKitRoster]
  );

  const toggleMic = async () => {
    const nextMuted = !micMuted;
    if (pttMode && !nextMuted) {
      setPttMode(false);
      setPttHolding(false);
    }
    await setMicrophoneMuted(nextMuted);
  };

  const togglePttMode = async () => {
    const nextPtt = !pttMode;
    setPttMode(nextPtt);
    setPttHolding(false);
    hapticTap();
    if (nextPtt) {
      await setMicrophoneMuted(true);
    } else {
      await setMicrophoneMuted(false);
    }
  };

  const startPttHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!inCall || !pttMode) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture fallback
    }
    if (!pttHolding) {
      setPttHolding(true);
      hapticTap();
      void setMicrophoneMuted(false);
    }
  };

  const stopPttHold = () => {
    if (!pttHolding) return;
    setPttHolding(false);
    if (pttMode && inCall) {
      void setMicrophoneMuted(true);
    }
  };

  // Safety guard: release PTT mic if window/tab loses focus on mobile
  useEffect(() => {
    if (!pttMode || !pttHolding) return;
    const onBlur = () => stopPttHold();
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  });

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setDraft('');
  };

  const displayedVoiceUsers = voiceConfig?.livekitConfigured
    ? lkParticipants.map((p) => ({
        key: p.identity,
        userId: p.identity,
        name: p.name,
        teamCode: p.teamCode,
        muted: p.muted,
      }))
    : voiceParticipants.map((p) => ({
        key: p.socketId,
        userId: p.userId,
        name: p.displayName,
        teamCode: p.teamCode,
        muted: p.muted,
      }));

  const modeBadgeLabel = voiceConfig?.livekitConfigured
    ? 'LiveKit SFU'
    : displayedVoiceUsers.length > MAX_MESH_PEERS || relayActive
      ? 'SFU Bridge'
      : 'WebRTC Hybrid';

  return (
    <div className="flex flex-col gap-3.5">
      {/* Portal remote <audio> container directly to document.body so iOS/Android never pauses tracks when switching mobile tabs */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={remoteAudioContainerRef}
            className="fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none"
            aria-hidden="true"
          />,
          document.body
        )}

      {/* ================= LIVE VOICE ROOM MODULE ================= */}
      <div className="rounded-xl border border-white/10 bg-stadium-900/95 p-3.5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Radio
              className={`h-4 w-4 shrink-0 ${
                inCall ? 'animate-pulse text-emerald-400' : 'text-amber-400'
              }`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-display text-sm font-black uppercase tracking-wider text-white">
                  War-Room Voice
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-300">
                  <Wifi className="h-2.5 w-2.5 text-emerald-400" />
                  {modeBadgeLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!voiceConfig?.livekitConfigured && (
              <button
                type="button"
                onClick={() => setShowVoiceInfo((v) => !v)}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:text-white"
                title="Voice Architecture Info"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            )}

            {!inCall ? (
              <button
                type="button"
                disabled={connectingVoice}
                onClick={() => void handleJoinVoice()}
                className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-stadium-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>{connectingVoice ? 'Joining...' : 'Join Voice'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void togglePttMode()}
                  className={`lg:hidden rounded-lg px-2 py-1.5 text-[10px] font-black uppercase tracking-wider border transition ${
                    pttMode
                      ? 'border-amber-400/60 bg-amber-500/25 text-amber-300'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                  title="Switch between Open Mic and Hold-to-Talk on mobile"
                >
                  {pttMode ? 'PTT' : 'Open'}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  className={`rounded-lg p-2 transition ${
                    micMuted
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                  title={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                >
                  {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setDeafened((d) => !d)}
                  className={`rounded-lg p-2 transition ${
                    deafened
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-white/10 text-slate-200'
                  }`}
                  title={deafened ? 'Undeafen Audio' : 'Deafen Incoming Voice'}
                >
                  {deafened ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={cleanupAllVoice}
                  className="rounded-lg bg-rose-600 px-2.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  title="Leave Voice Call"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {showVoiceInfo && (
          <div className="mt-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-[11px] leading-relaxed text-sky-200">
            Adaptive Hybrid Voice: Direct WebRTC P2P for small lobbies + automatic low-latency Server SFU Audio Bridge for 5–10 managers and mobile 4G/5G NAT traversal.
          </div>
        )}

        {voiceError && (
          <div className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
            {voiceError}
          </div>
        )}

        {/* Active Voice Participants */}
        <div className="mt-2.5">
          {displayedVoiceUsers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 bg-stadium-950/70 py-2 text-center text-[11px] text-slate-400">
              Voice channel idle — tap <strong className="text-emerald-400">Join Voice</strong> for live desk comms
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {displayedVoiceUsers.map((vp) => {
                const fMeta = getFranchiseMeta(vp.teamCode);
                const isSpeaking = speakingIds.has(vp.userId);
                return (
                  <div
                    key={vp.key}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition ${
                      isSpeaking
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-white/10 bg-stadium-950'
                    }`}
                  >
                    {fMeta && (
                      <span
                        className="rounded px-1 text-[9px] font-black text-stadium-950"
                        style={{ backgroundColor: fMeta.primaryColor }}
                      >
                        {fMeta.code}
                      </span>
                    )}
                    <span className="max-w-[90px] truncate font-semibold text-white">
                      {vp.name}
                    </span>
                    {vp.muted ? (
                      <MicOff className="h-3 w-3 text-rose-400" />
                    ) : (
                      <Mic className={`h-3 w-3 ${isSpeaking ? 'text-emerald-300' : 'text-emerald-500'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Mobile-only Quick Hold-to-Talk (PTT) Thumb Pill */}
        {inCall && pttMode && (
          <button
            type="button"
            onPointerDown={startPttHold}
            onPointerUp={stopPttHold}
            onPointerCancel={stopPttHold}
            onContextMenu={(e) => e.preventDefault()}
            className={`mt-2.5 flex w-full min-h-[46px] touch-none select-none items-center justify-center gap-2 rounded-xl border font-display text-xs font-black uppercase tracking-widest transition lg:hidden ${
              pttHolding
                ? 'border-emerald-300 bg-emerald-500 text-stadium-950 shadow-lg shadow-emerald-500/30 scale-[0.99]'
                : 'border-amber-400/45 bg-amber-500/15 text-amber-300 active:bg-emerald-500/25'
            }`}
          >
            <Mic className={`h-4 w-4 ${pttHolding ? 'animate-pulse' : ''}`} />
            <span>{pttHolding ? 'TRANSMITTING LIVE • RELEASE TO MUTE' : 'HOLD TO TALK (PTT)'}</span>
          </button>
        )}
      </div>

      {/* ================= LIVE TEXT CHAT & BID FEED ================= */}
      <div
        className={`flex flex-col rounded-xl border border-white/10 bg-stadium-900/95 shadow-lg overflow-hidden ${
          compact ? 'h-[235px]' : 'h-[290px] lg:h-[440px]'
        }`}
      >
        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-white/10 p-1.5 bg-stadium-950/90">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-display text-xs font-extrabold uppercase tracking-wider transition ${
              activeTab === 'chat'
                ? 'bg-amber-500 text-stadium-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Room Feed</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bids')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-display text-xs font-extrabold uppercase tracking-wider transition ${
              activeTab === 'bids'
                ? 'bg-amber-500 text-stadium-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Bid Log ({recentBids.length})</span>
          </button>
        </div>

        {activeTab === 'chat' ? (
          <>
            {/* Messages Stream */}
            <div ref={chatListRef} className="flex-1 space-y-2 overflow-y-auto p-3">
              {chatMessages.map((msg) => {
                if (msg.messageType === 'SYSTEM') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200"
                    >
                      {msg.content}
                    </div>
                  );
                }

                const teamMeta = getFranchiseMeta(msg.teamCode);
                const isMe = msg.userId === currentUserId;

                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border px-2.5 py-2 text-xs ${
                      isMe
                        ? 'border-sky-500/30 bg-sky-500/10'
                        : 'border-white/10 bg-stadium-950/90'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {teamMeta && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-black text-stadium-950"
                          style={{ backgroundColor: teamMeta.primaryColor }}
                        >
                          {teamMeta.code}
                        </span>
                      )}
                      <span className="font-bold text-slate-200">{msg.senderName}</span>
                    </div>
                    <p className="mt-1 break-words text-slate-100">{msg.content}</p>
                  </div>
                );
              })}
            </div>

            {/* Quick Reactions Bar */}
            <div className="flex items-center justify-between border-t border-white/10 bg-stadium-950/70 px-2.5 py-1">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onSendReaction(emoji)}
                  className="rounded-md p-1 text-base transition hover:scale-125 hover:bg-white/10 active:scale-95"
                  title={`Send ${emoji} reaction`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <form
              onSubmit={handleChatSubmit}
              className="flex gap-1.5 border-t border-white/10 p-2.5 bg-stadium-950/50"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={280}
                placeholder="Message managers..."
                className="flex-1 rounded-lg border border-white/15 bg-stadium-950 px-3 py-2 text-base sm:text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center justify-center rounded-lg bg-amber-500 px-3 py-2 text-stadium-950 transition hover:bg-amber-400"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {recentBids.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No bids recorded yet.
              </div>
            ) : (
              recentBids.map((b) => {
                const fMeta = getFranchiseMeta(b.teamCode);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-stadium-950/90 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black text-stadium-950 shrink-0"
                        style={{ backgroundColor: fMeta?.primaryColor || '#F59E0B' }}
                      >
                        {b.teamCode}
                      </span>
                      <span className="truncate font-semibold text-white">{b.playerName}</span>
                    </div>
                    <span className="font-mono font-bold text-amber-300 shrink-0 ml-2">
                      {formatLakhs(b.amountLakhs)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
});
