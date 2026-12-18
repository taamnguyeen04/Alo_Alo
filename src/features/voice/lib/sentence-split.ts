const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'vs',
  'etc',
  'eg',
  'ie',
  'st',
  'no',
  'fig',
  'approx',
  'inc',
  'ltd'
]);

function isAbbreviationBeforeDot(text: string, dotIdx: number): boolean {
  // Handle dotted abbreviations like "e.g." or "i.e." or "U.S."
  if (dotIdx >= 2 && text[dotIdx - 2] === '.' && /[a-z]/i.test(text[dotIdx - 1] ?? '')) {
    return true;
  }
  const before = text.slice(0, dotIdx);
  const match = before.match(/([a-zA-Z]+)$/);
  if (!match?.[1]) return false;
  const word = match[1].toLowerCase();
  if (ABBREVIATIONS.has(word)) return true;
  // Single capital letter initial (e.g., "J. K.")
  if (match[1].length === 1 && match[1] === match[1].toUpperCase()) return true;
  return false;
}

function isDecimalDot(text: string, dotIdx: number): boolean {
  const prev = text[dotIdx - 1] ?? '';
  const next = text[dotIdx + 1] ?? '';
  return /\d/.test(prev) && /\d/.test(next);
}

/**
 * Splits spoken text into speakable sentences while preserving abbreviations (Dr., e.g.),
 * decimal numbers (3.14) and ellipses (... / …).
 */
export function splitSentences(input: string): string[] {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return [];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1] ?? '';

    const isEllipsisAscii = ch === '.' && text[i + 1] === '.' && text[i + 2] === '.';
    if (isEllipsisAscii) {
      // Advance to end of ellipsis
      i += 2;
      const afterEllipsis = text[i + 1] ?? '';
      if (!afterEllipsis || /\s/.test(afterEllipsis)) {
        const piece = text.slice(start, i + 1).trim();
        if (piece) sentences.push(piece);
        start = i + 1;
      }
      continue;
    }

    if (ch === '…' || ch === '!' || ch === '?') {
      // Consume trailing quotes/closing parens or repeated ?!
      while (i + 1 < text.length && /[!?'"”’)\]]/.test(text[i + 1] ?? '')) {
        i++;
      }
      const after = text[i + 1] ?? '';
      if (!after || /\s/.test(after)) {
        const piece = text.slice(start, i + 1).trim();
        if (piece) sentences.push(piece);
        start = i + 1;
      }
      continue;
    }

    if (ch === '.') {
      if (isDecimalDot(text, i)) continue;
      if (isAbbreviationBeforeDot(text, i)) continue;
      // Consume closing quotes/parens if present
      let endIdx = i;
      while (endIdx + 1 < text.length && /['"”’)\]]/.test(text[endIdx + 1] ?? '')) {
        endIdx++;
      }
      const after = text[endIdx + 1] ?? '';
      if (!after || /\s/.test(after)) {
        const piece = text.slice(start, endIdx + 1).trim();
        if (piece) sentences.push(piece);
        start = endIdx + 1;
        i = endIdx;
      } else if (next && next === '.') {
        continue;
      }
    }
  }

  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

/** Incremental sentence extractor for streaming LLM text chunks into TTS. */
export class SentenceStreamBuffer {
  private buffer = '';

  push(chunk: string): string[] {
    this.buffer += chunk;
    const parts = splitSentences(this.buffer);
    if (parts.length <= 1) {
      if (parts.length === 1 && /\s+$/.test(this.buffer)) {
        const trimmed = this.buffer.trimEnd();
        const lastChar = trimmed[trimmed.length - 1];
        const isTerminalPunct = lastChar === '!' || lastChar === '?' || lastChar === '…';
        const isSentenceDot =
          lastChar === '.' &&
          !isAbbreviationBeforeDot(trimmed, trimmed.length - 1) &&
          !isDecimalDot(trimmed, trimmed.length - 1);
        if (isTerminalPunct || isSentenceDot) {
          this.buffer = '';
          return parts;
        }
      }
      return [];
    }
    const ready = parts.slice(0, -1);
    const trailingSpace = /\s+$/.test(this.buffer) ? ' ' : '';
    this.buffer = `${parts[parts.length - 1] ?? ''}${trailingSpace}`;
    return ready;
  }

  flush(): string[] {
    const rest = splitSentences(this.buffer);
    this.buffer = '';
    return rest;
  }
}
