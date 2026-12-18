import { describe, expect, it } from 'vitest';
import { encodeWAVBuffer } from '../wav';

describe('encodeWAVBuffer', () => {
  it('writes a valid 16-bit mono PCM RIFF WAV header and exact byte length', () => {
    const sampleRate = 16000;
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const buffer = encodeWAVBuffer(samples, sampleRate);
    const view = new DataView(buffer);

    expect(buffer.byteLength).toBe(44 + samples.length * 2);

    const ascii = (offset: number, len: number) =>
      Array.from({ length: len }, (_, i) => String.fromCharCode(view.getUint8(offset + i))).join(
        ''
      );

    expect(ascii(0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(samples.length * 2);

    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBeGreaterThan(16000);
    expect(view.getInt16(48, true)).toBeLessThan(-16000);
    expect(view.getInt16(50, true)).toBe(32767);
    expect(view.getInt16(52, true)).toBe(-32768);
  });
});
