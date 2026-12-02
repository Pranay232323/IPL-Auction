/**
 * Lightweight mobile-only haptic vibration utilities.
 * Strictly gated to mobile viewports (< 1024px) so desktop browsers remain unaffected.
 */

export function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 1024;
}

function vibrateSafe(pattern: number | number[]): void {
  if (!isMobileViewport()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices or permission blocks
  }
}

export function hapticTap(): void {
  vibrateSafe(18);
}

export function hapticUrgent(): void {
  vibrateSafe([30, 25, 30]);
}

export function hapticHammer(): void {
  vibrateSafe([55, 35, 95]);
}
