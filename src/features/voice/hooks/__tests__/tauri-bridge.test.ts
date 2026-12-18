import { describe, expect, it } from 'vitest';
import { decideTauriToggleAction, isTauriRuntime } from '../use-tauri-bridge';

describe('Tauri desktop bridge helpers', () => {
  it('detects Tauri runtime only when __TAURI_INTERNALS__ exists', () => {
    expect(isTauriRuntime(undefined)).toBe(false);
    expect(isTauriRuntime({} as Window)).toBe(false);
    expect(isTauriRuntime({ __TAURI_INTERNALS__: {} } as unknown as Window)).toBe(true);
  });

  it('maps voice state to start, resume, or pause for global Ctrl+Alt+Space toggle', () => {
    expect(decideTauriToggleAction('idle')).toBe('start');
    expect(decideTauriToggleAction('ended')).toBe('start');
    expect(decideTauriToggleAction('error')).toBe('start');
    expect(decideTauriToggleAction('paused')).toBe('resume');
    expect(decideTauriToggleAction('listening')).toBe('pause');
    expect(decideTauriToggleAction('speaking')).toBe('pause');
    expect(decideTauriToggleAction('userSpeaking')).toBe('pause');
  });
});
