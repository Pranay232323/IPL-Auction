import React, { useEffect, useState } from 'react';
import { RoomSnapshot, PlayerDTO } from '../types';
import { formatLakhs } from '../utils/format';

interface BroadcastTickerProps {
  room?: RoomSnapshot | null;
  currentLotPlayer?: PlayerDTO | null;
}

const BROADCAST_TICKER_ITEMS = [
  'TATA IPL 2026 MEGA AUCTION • OFFICIAL BROADCAST FEED',
  'FRANCHISE SALARY CAP: ₹120.00 CRORE • SQUAD SIZE: 18 TO 25 PLAYERS',
  'OVERSEAS QUOTA: MAX 8 IN SQUAD • MAX 4 IN MATCH-DAY PLAYING XI',
  'RIGHT TO MATCH (RTM): ELIGIBLE FRANCHISES MAY MATCH FINAL WINNING BIDS',
  'ACCELERATED ROUND: 7-SECOND SHOT CLOCK FOR REMAINING POOL',
  'POST-AUCTION SIMULATION: 7-FACTOR SQUAD RATING & PLAYOFF PREDICTOR',
];

export const BroadcastTicker: React.FC<BroadcastTickerProps> = React.memo(({
  room,
  currentLotPlayer,
}) => {
  const [tickerIndex, setTickerIndex] = useState(0);

  const liveFeed: string[] = [];

  if (currentLotPlayer) {
    liveFeed.push(
      `ON THE BLOCK: ${currentLotPlayer.name.toUpperCase()} (${currentLotPlayer.role} • ${currentLotPlayer.country.toUpperCase()}) • ${currentLotPlayer.overallRating} OVR`
    );
  }

  if (room) {
    if (room.counts.sold > 0) {
      liveFeed.push(
        `AUCTION PROGRESS: ${room.counts.sold} SOLD • ${room.counts.unsold} UNSOLD • ${room.counts.upcoming} LOTS REMAINING`
      );
    }
    const topPurse = [...room.teams].sort(
      (a, b) => b.purseRemainingLakhs - a.purseRemainingLakhs
    )[0];
    if (topPurse) {
      liveFeed.push(
        `HIGHEST PURSE: ${topPurse.teamName.toUpperCase()} (${topPurse.teamCode}) — ${formatLakhs(topPurse.purseRemainingLakhs)}`
      );
    }
  }

  const allItems = [...liveFeed, ...BROADCAST_TICKER_ITEMS];

  useEffect(() => {
    const timer = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % allItems.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [allItems.length]);

  const currentItem = allItems[tickerIndex] || allItems[0];

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex h-9 items-center overflow-hidden border-t border-amber-400/50 bg-[#050C1D]/95 shadow-[0_-8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md">
      {/* Left Crimson/Cobalt Broadcast Bug */}
      <div className="flex h-full shrink-0 items-center gap-2 bg-gradient-to-r from-rose-700 to-rose-600 px-3 sm:px-4">
        <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
        <span className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-white">
          IPL LIVE
        </span>
      </div>

      {/* Gold Divider */}
      <div className="h-full w-1 shrink-0 bg-amber-400" />

      {/* Center Broadcast Chyron */}
      <div className="flex flex-1 items-center overflow-hidden px-3 sm:px-4">
        <div
          key={tickerIndex}
          className="truncate font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-100"
        >
          {currentItem}
        </div>
      </div>

      {/* Right Studio Telemetry */}
      <div className="hidden h-full shrink-0 items-center gap-2 border-l border-white/10 bg-[#0A1736] px-3 sm:flex">
        <span className="font-mono text-[10px] font-bold tracking-widest text-amber-300 uppercase">
          AUCTION HALL • HD
        </span>
      </div>
    </div>
  );
});
