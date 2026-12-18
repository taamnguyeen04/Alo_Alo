'use client';

import { useEffect } from 'react';

interface RoomShortcutOptions {
  active: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRequestEnd?: () => void;
  onTogglePip?: () => void;
}

/** Shared in-room keyboard shortcuts: M mute AI, P pause/resume, Esc end session (with confirm), Ctrl+Shift+P PiP. */
export function useRoomShortcuts({
  active,
  onToggleMute,
  onTogglePause,
  onRequestEnd,
  onTogglePip
}: RoomShortcutOptions) {
  useEffect(() => {
    const handler = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = ev.key.toLowerCase();
      if (ev.ctrlKey && ev.shiftKey && key === 'p' && onTogglePip) {
        ev.preventDefault();
        onTogglePip();
        return;
      }

      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      if (key === 'm') {
        onToggleMute();
      } else if (key === 'p' && active) {
        onTogglePause();
      } else if (ev.key === 'Escape' && active && onRequestEnd) {
        if (window.confirm('End this speaking session and generate your report?')) {
          onRequestEnd();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, onRequestEnd, onToggleMute, onTogglePause, onTogglePip]);
}
