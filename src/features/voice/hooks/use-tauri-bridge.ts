'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { VoiceState } from '../engine/types';

export interface TauriGlobalEventApi {
  listen: (event: string, handler: () => void) => Promise<() => void>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: Record<string, unknown>;
    __TAURI__?: {
      event?: TauriGlobalEventApi;
    };
  }
}

const subscribeNoop = () => () => {};
const getServerTauriSnapshot = () => false;
const getClientTauriSnapshot = () => isTauriRuntime();

export function isTauriRuntime(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  return Boolean(win && '__TAURI_INTERNALS__' in win);
}

/** Pure decision helper for the global Ctrl+Alt+Space toggle shortcut from Tauri. */
export function decideTauriToggleAction(state: VoiceState): 'start' | 'resume' | 'pause' {
  if (state === 'idle' || state === 'ended' || state === 'error') {
    return 'start';
  }
  if (state === 'paused') {
    return 'resume';
  }
  return 'pause';
}

interface UseTauriBridgeOptions {
  onToggleListen: () => void;
}

/**
 * Listens for Tauri desktop global-shortcut events (`alo:toggle-listen`) when running inside
 * the thin Tauri v2 shell. Safely becomes a complete no-op in regular browsers.
 */
export function useTauriBridge({ onToggleListen }: UseTauriBridgeOptions) {
  const isTauri = useSyncExternalStore(
    subscribeNoop,
    getClientTauriSnapshot,
    getServerTauriSnapshot
  );
  const callbackRef = useRef(onToggleListen);

  useEffect(() => {
    callbackRef.current = onToggleListen;
  }, [onToggleListen]);

  useEffect(() => {
    if (!isTauri) return;
    const tauriApi = (window as unknown as Record<string, { event?: TauriGlobalEventApi }>)[
      '__TAURI__'
    ];
    const listenFn = tauriApi?.event?.listen;
    if (!listenFn) return;

    let unlisten: (() => void) | undefined;
    let active = true;

    void listenFn('alo:toggle-listen', () => {
      if (active) {
        callbackRef.current();
      }
    })
      .then((fn) => {
        if (active) {
          unlisten = fn;
        } else {
          fn();
        }
      })
      .catch(() => {
        // Ignore if event permission is unavailable.
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [isTauri]);

  return { isTauri };
}
