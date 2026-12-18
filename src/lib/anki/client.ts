import 'server-only';
import { getSettings } from '@/features/settings/api/data';
import { AiError } from '@/lib/ai/errors';
import { buildAnkiSearchQuery, parseAnkiCardHtml, type AnkiCardFilter } from './scheduler';

const ANKI_CONNECT_VERSION = 6;
const ANKI_TIMEOUT_MS = 6_000;

export interface AnkiSprintCard {
  cardId: number;
  noteId: number;
  deckName: string;
  modelName: string;
  frontText: string;
  backText: string;
  frontSounds: string[];
  backSounds: string[];
  primaryTerm: string;
  isNew: boolean;
  lapses: number;
  reps: number;
  intervalDays: number;
}

export interface AnkiHealthStatus {
  connected: boolean;
  version: number | null;
  url: string;
  decks: string[];
  models: string[];
  selectedDeck: string;
  counts: {
    newCount: number;
    dueCount: number;
    leechCount: number;
  };
  error?: string;
}

interface AnkiConnectResponse<T> {
  result: T;
  error: string | null;
}

interface RawAnkiCardInfo {
  cardId: number;
  note: number;
  deckName: string;
  modelName: string;
  question: string;
  answer: string;
  fields?: Record<string, { value: string; order: number }>;
  type: number; // 0=new, 1=learning, 2=review, 3=relearning
  queue: number;
  interval: number;
  reps: number;
  lapses: number;
}

export async function invokeAnkiConnect<T>(
  action: string,
  params: Record<string, unknown> = {},
  opts?: { url?: string; fetchImpl?: typeof fetch }
): Promise<T> {
  const url = opts?.url || (await getSettings())['anki.url'];
  const fetcher = opts?.fetchImpl ?? fetch;

  let res: Response;
  try {
    res = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, version: ANKI_CONNECT_VERSION, params }),
      signal: AbortSignal.timeout(ANKI_TIMEOUT_MS)
    });
  } catch {
    throw new AiError(
      'UPSTREAM_ERROR',
      503,
      `Không kết nối được AnkiConnect tại ${url}. Hãy mở Anki Desktop và đảm bảo đã cài add-on AnkiConnect (2055492159).`,
      true
    );
  }

  if (!res.ok) {
    throw new AiError('UPSTREAM_ERROR', 502, `AnkiConnect trả về HTTP ${res.status}.`, true);
  }

  const payload = (await res.json()) as AnkiConnectResponse<T>;
  if (payload.error) {
    throw new AiError('BAD_REQUEST', 400, `AnkiConnect lỗi (${action}): ${payload.error}`, false);
  }
  return payload.result;
}

export async function checkAnkiStatus(opts?: {
  url?: string;
  deck?: string;
  fetchImpl?: typeof fetch;
}): Promise<AnkiHealthStatus> {
  const settings = await getSettings();
  const url = opts?.url || settings['anki.url'];
  const selectedDeck = opts?.deck !== undefined ? opts.deck : settings['anki.deck'];

  try {
    const [version, decks, models] = await Promise.all([
      invokeAnkiConnect<number>('version', {}, { url, fetchImpl: opts?.fetchImpl }),
      invokeAnkiConnect<string[]>('deckNames', {}, { url, fetchImpl: opts?.fetchImpl }),
      invokeAnkiConnect<string[]>('modelNames', {}, { url, fetchImpl: opts?.fetchImpl })
    ]);

    const effectiveDeck =
      selectedDeck && decks.includes(selectedDeck) ? selectedDeck : (decks[0] ?? '');

    const [newIds, dueIds, leechIds] = effectiveDeck
      ? await Promise.all([
          invokeAnkiConnect<number[]>(
            'findCards',
            { query: buildAnkiSearchQuery(effectiveDeck, 'new') },
            { url, fetchImpl: opts?.fetchImpl }
          ),
          invokeAnkiConnect<number[]>(
            'findCards',
            { query: buildAnkiSearchQuery(effectiveDeck, 'due') },
            { url, fetchImpl: opts?.fetchImpl }
          ),
          invokeAnkiConnect<number[]>(
            'findCards',
            { query: buildAnkiSearchQuery(effectiveDeck, 'leech') },
            { url, fetchImpl: opts?.fetchImpl }
          )
        ])
      : [[], [], []];

    return {
      connected: true,
      version,
      url,
      decks,
      models,
      selectedDeck: effectiveDeck,
      counts: {
        newCount: newIds.length,
        dueCount: dueIds.length,
        leechCount: leechIds.length
      }
    };
  } catch (err) {
    return {
      connected: false,
      version: null,
      url,
      decks: [],
      models: [],
      selectedDeck,
      counts: { newCount: 0, dueCount: 0, leechCount: 0 },
      error: err instanceof Error ? err.message : 'Không kết nối được tới AnkiConnect.'
    };
  }
}

export async function getModelFields(
  modelName: string,
  opts?: { url?: string; fetchImpl?: typeof fetch }
): Promise<string[]> {
  return invokeAnkiConnect<string[]>('modelFieldNames', { modelName }, opts);
}

function extractPrimaryTerm(card: RawAnkiCardInfo, frontText: string): string {
  if (card.fields) {
    const ordered = Object.values(card.fields).toSorted((a, b) => a.order - b.order);
    const first = ordered[0]?.value;
    if (first) {
      const parsed = parseAnkiCardHtml(first).text;
      const line = parsed.split('\n')[0]?.trim();
      if (line) return line.slice(0, 120);
    }
  }
  return (frontText.split('\n')[0] ?? '').trim().slice(0, 120);
}

function stripFrontDuplicateFromBack(frontText: string, backText: string): string {
  const hrSplit = backText.split(/\n---\n/);
  if (hrSplit.length > 1) {
    return hrSplit.slice(1).join('\n').trim();
  }
  if (frontText && backText.startsWith(frontText)) {
    const trimmed = backText.slice(frontText.length).trim();
    if (trimmed) return trimmed;
  }
  return backText;
}

export async function fetchAnkiSprintCards(params: {
  deck: string;
  filter: AnkiCardFilter;
  limit: number;
  url?: string;
  fetchImpl?: typeof fetch;
}): Promise<AnkiSprintCard[]> {
  const query = buildAnkiSearchQuery(params.deck, params.filter);
  const cardIds = await invokeAnkiConnect<number[]>(
    'findCards',
    { query },
    { url: params.url, fetchImpl: params.fetchImpl }
  );

  if (cardIds.length === 0) return [];

  const slicedIds = cardIds.slice(0, Math.max(1, Math.min(100, params.limit)));
  const infos = await invokeAnkiConnect<RawAnkiCardInfo[]>(
    'cardsInfo',
    { cards: slicedIds },
    { url: params.url, fetchImpl: params.fetchImpl }
  );

  return infos.map((info) => {
    const front = parseAnkiCardHtml(info.question || '');
    const back = parseAnkiCardHtml(info.answer || '');
    const cleanBack = stripFrontDuplicateFromBack(front.text, back.text);
    const primaryTerm = extractPrimaryTerm(info, front.text);

    return {
      cardId: info.cardId,
      noteId: info.note,
      deckName: info.deckName,
      modelName: info.modelName,
      frontText: front.text || primaryTerm,
      backText: cleanBack || back.text,
      frontSounds: front.sounds,
      backSounds: back.sounds.filter((s) => !front.sounds.includes(s)),
      primaryTerm,
      isNew: info.type === 0,
      lapses: info.lapses ?? 0,
      reps: info.reps ?? 0,
      intervalDays: info.interval ?? 0
    };
  });
}

/**
 * Answers a card in Anki with ease 1=Again, 2=Hard, 3=Good, 4=Easy.
 * Uses AnkiConnect's `answerCards` action (supported in modern AnkiConnect v6).
 */
export async function answerAnkiCard(
  cardId: number,
  ease: 1 | 2 | 3 | 4,
  opts?: { url?: string; fetchImpl?: typeof fetch }
): Promise<{ synced: boolean; warning?: string }> {
  try {
    const result = await invokeAnkiConnect<boolean[]>(
      'answerCards',
      { answers: [{ cardId, ease }] },
      opts
    );
    const ok = Array.isArray(result) ? Boolean(result[0]) : true;
    return { synced: ok };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Older AnkiConnect builds may not support `answerCards`; surface a clear non-fatal warning.
    if (/unsupported action/i.test(msg)) {
      return {
        synced: false,
        warning: 'Bản AnkiConnect trên máy bạn chưa hỗ trợ answerCards. Hãy cập nhật AnkiConnect.'
      };
    }
    throw err;
  }
}

export async function retrieveAnkiMedia(
  filename: string,
  opts?: { url?: string; fetchImpl?: typeof fetch }
): Promise<Buffer | null> {
  const clean = filename.trim();
  if (!clean || clean.includes('/') || clean.includes('\\') || clean.includes('..')) {
    return null;
  }
  const b64 = await invokeAnkiConnect<string | false>(
    'retrieveMediaFile',
    { filename: clean },
    opts
  );
  if (!b64 || typeof b64 !== 'string') return null;
  return Buffer.from(b64, 'base64');
}

export async function pushNoteToAnki(params: {
  deckName: string;
  modelName: string;
  frontField: string;
  backField: string;
  term: string;
  meaning: string;
  example?: string;
  audioBase64?: string;
  audioFilename?: string;
  tags?: string[];
  url?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ noteId: number }> {
  // Ensure deck exists before adding note
  await invokeAnkiConnect(
    'createDeck',
    { deck: params.deckName },
    { url: params.url, fetchImpl: params.fetchImpl }
  );

  let soundTag = '';
  if (params.audioBase64 && params.audioFilename) {
    await invokeAnkiConnect(
      'storeMediaFile',
      {
        filename: params.audioFilename,
        data: params.audioBase64
      },
      { url: params.url, fetchImpl: params.fetchImpl }
    );
    soundTag = ` [sound:${params.audioFilename}]`;
  }

  const backHtml = [
    `<div><b>${params.meaning}</b></div>`,
    params.example ? `<div style="margin-top:6px;opacity:0.85;"><i>${params.example}</i></div>` : ''
  ]
    .filter(Boolean)
    .join('');

  const noteId = await invokeAnkiConnect<number>(
    'addNote',
    {
      note: {
        deckName: params.deckName,
        modelName: params.modelName,
        fields: {
          [params.frontField]: `${params.term}${soundTag}`,
          [params.backField]: backHtml
        },
        options: {
          allowDuplicate: false,
          duplicateScope: 'deck'
        },
        tags: params.tags ?? ['alo-alo']
      }
    },
    { url: params.url, fetchImpl: params.fetchImpl }
  );

  return { noteId };
}
