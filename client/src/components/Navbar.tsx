import React, { useState } from 'react';
import {
  Gavel,
  LogOut,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Database,
  UserPlus,
  ArrowLeft,
  Mic,
  MicOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSfxMuted, setSfxMuted } from '../utils/sound';
import {
  isAuctioneerVoiceEnabled,
  setAuctioneerVoiceEnabled,
  cancelAuctioneerSpeech,
} from '../utils/auctioneerVoice';

interface NavbarProps {
  socketConnected: boolean;
  activeRoomCode: string | null;
  onExitRoom: () => void;
  onOpenCatalog: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  socketConnected,
  activeRoomCode,
  onExitRoom,
  onOpenCatalog,
}) => {
  const { user, logout, guestJoin } = useAuth();
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted());
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState<boolean>(() => isAuctioneerVoiceEnabled());
  const [switchingTab, setSwitchingTab] = useState(false);

  const toggleMute = () => {
    const next = !muted;
    setSfxMuted(next);
    setMuted(next);
  };

  const toggleAiVoice = () => {
    const next = !aiVoiceEnabled;
    setAuctioneerVoiceEnabled(next);
    setAiVoiceEnabled(next);
    if (!next) {
      cancelAuctioneerSpeech();
    }
  };

  const handleNewTabIdentity = async () => {
    const customName = window.prompt(
      'Create an independent player identity for THIS browser tab (great for testing multiplayer across tabs):',
      `GM ${Math.floor(10 + Math.random() * 89)}`
    );
    if (!customName) return;
    setSwitchingTab(true);
    try {
      await guestJoin(customName, true);
    } finally {
      setSwitchingTab(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-amber-400/25 bg-[#040917]/95 backdrop-blur-md shadow-lg">
      {/* Thin Championship Gold Hairline Accent */}
      <div className="h-[2px] w-full bg-gradient-to-r from-blue-600 via-amber-400 to-blue-600" />
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <div className="flex items-center gap-2.5">
          {activeRoomCode && (
            <button
              onClick={onExitRoom}
              className="flex items-center gap-1 rounded-lg border border-slate-600/40 bg-stadium-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-white"
              title="Back to Auction Hall"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Hall</span>
            </button>
          )}

          <div
            onClick={activeRoomCode ? onExitRoom : undefined}
            className={`flex items-center gap-3 ${activeRoomCode ? 'cursor-pointer' : ''}`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-300/40 bg-gradient-to-b from-amber-400 to-amber-600 text-stadium-950 shadow">
              <Gavel className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base sm:text-xl font-black tracking-wider text-white truncate max-w-[140px] sm:max-w-none uppercase">
                  TATA IPL AUCTION
                </span>
                <span className="hidden rounded border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-amber-300 md:inline-block">
                  ₹120 CR • 10 FRANCHISES
                </span>
              </div>
              <p className="hidden text-[10px] font-semibold uppercase tracking-widest text-slate-400 sm:block">
                Official Multiplayer Bidding War-Room
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {user && (
            <button
              onClick={onOpenCatalog}
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20"
              title="Explore all 588 Registered IPL Players"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden md:inline">588 Pool</span>
              <span className="md:hidden">Pool</span>
            </button>
          )}

          <button
            onClick={toggleMute}
            className="flex items-center justify-center rounded-lg border border-white/15 bg-stadium-900 p-2 text-slate-300 transition hover:border-white/30 hover:text-white"
            title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>

          <button
            onClick={toggleAiVoice}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              aiVoiceEnabled
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
            }`}
            title={aiVoiceEnabled ? 'Auctioneer Voice: ON (Click to Mute)' : 'Auctioneer Voice: MUTED'}
          >
            {aiVoiceEnabled ? (
              <Mic className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <MicOff className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span className="hidden lg:inline">{aiVoiceEnabled ? 'Voice ON' : 'Muted'}</span>
          </button>

          {user && (
            <>
              <div
                className={`hidden items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-black uppercase tracking-wider sm:flex ${
                  socketConnected
                    ? 'border-rose-500/50 bg-rose-600/20 text-rose-200'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {socketConnected ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                <span>{socketConnected ? 'ON AIR' : 'SYNC'}</span>
              </div>

              <button
                onClick={handleNewTabIdentity}
                disabled={switchingTab}
                className="hidden items-center gap-1 rounded-lg border border-slate-600/40 bg-stadium-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-sky-400/40 hover:text-white lg:flex"
                title="Open an independent manager identity in this tab"
              >
                <UserPlus className="h-3.5 w-3.5 text-sky-400" />
                <span>Switch Tab ID</span>
              </button>

              <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-stadium-900 px-2.5 py-1">
                <div
                  className="flex h-6 w-6 items-center justify-center rounded text-xs font-black text-stadium-950"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {user.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div className="max-w-[72px] sm:max-w-[140px] truncate text-xs font-bold text-white">
                  {user.displayName}
                </div>
                <button
                  onClick={logout}
                  className="ml-0.5 rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-rose-400"
                  title="Sign Out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}

          {!user && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Users className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">10-Player Live Broadcast</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
