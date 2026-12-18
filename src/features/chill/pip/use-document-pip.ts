'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

const subscribeNoop = () => () => {};
const getPipSupportedClient = () =>
  typeof window !== 'undefined' && typeof window.documentPictureInPicture !== 'undefined';
const getPipSupportedServer = () => false;

function copyStylesToWindow(targetWin: Window): void {
  const targetDoc = targetWin.document;

  // Copy stylesheets (inline readable cssRules, or clone <link> for cross-origin sheets)
  for (const styleSheet of Array.from(document.styleSheets)) {
    try {
      const cssRules = Array.from(styleSheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      const styleEl = targetDoc.createElement('style');
      styleEl.textContent = cssRules;
      targetDoc.head.appendChild(styleEl);
    } catch {
      if (styleSheet.href) {
        const link = targetDoc.createElement('link');
        link.rel = 'stylesheet';
        link.href = styleSheet.href;
        targetDoc.head.appendChild(link);
      }
    }
  }

  // Copy html classes (light/dark) and active tweakcn data-theme attribute
  const rootEl = document.documentElement;
  targetDoc.documentElement.className = rootEl.className;
  const theme = rootEl.getAttribute('data-theme');
  if (theme) {
    targetDoc.documentElement.setAttribute('data-theme', theme);
  }
  targetDoc.body.className =
    'bg-background text-foreground m-0 overflow-hidden font-sans antialiased';
}

export function useDocumentPip() {
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const supported = useSyncExternalStore(
    subscribeNoop,
    getPipSupportedClient,
    getPipSupportedServer
  );

  const closePip = useCallback(() => {
    setPipWindow((current) => {
      if (current && !current.closed) {
        current.close();
      }
      return null;
    });
  }, []);

  const openPip = useCallback(async () => {
    if (typeof window === 'undefined' || !window.documentPictureInPicture) {
      return null;
    }
    if (pipWindow && !pipWindow.closed) {
      pipWindow.focus();
      return pipWindow;
    }

    const win = await window.documentPictureInPicture.requestWindow({
      width: 340,
      height: 220
    });
    win.document.title = 'Alo Alo — Chill';
    copyStylesToWindow(win);

    win.addEventListener(
      'pagehide',
      () => {
        setPipWindow(null);
      },
      { once: true }
    );

    setPipWindow(win);
    return win;
  }, [pipWindow]);

  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
      }
    };
  }, [pipWindow]);

  return {
    supported,
    pipWindow,
    isOpen: Boolean(pipWindow && !pipWindow.closed),
    openPip,
    closePip
  };
}
