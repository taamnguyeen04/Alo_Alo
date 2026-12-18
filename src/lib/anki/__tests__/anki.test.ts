import { describe, expect, it, vi } from 'vitest';
import { answerAnkiCard, fetchAnkiSprintCards, pushNoteToAnki } from '../client';
import {
  buildAnkiSearchQuery,
  isWithinActiveHours,
  parseAnkiCardHtml,
  shouldTriggerAnkiSprint
} from '../scheduler';

describe('Anki scheduler & HTML helpers', () => {
  it('builds safe AnkiConnect queries for every card filter', () => {
    expect(buildAnkiSearchQuery('IELTS::Speaking "Core"', 'new_and_due')).toBe(
      '-is:suspended -is:buried deck:"IELTS::Speaking \\"Core\\"" (is:new OR is:due)'
    );
    expect(buildAnkiSearchQuery('AI Vocab', 'new')).toContain('is:new');
    expect(buildAnkiSearchQuery('AI Vocab', 'due')).toContain('is:due');
    expect(buildAnkiSearchQuery('AI Vocab', 'leech')).toContain('(tag:leech OR prop:lapses>=3)');
  });

  it('extracts [sound:...] tags and cleans Anki HTML into readable plain text', () => {
    const parsed = parseAnkiCardHtml(
      '<style>.card{color:red}</style><div><b>ubiquitous</b> [sound:ubi.mp3]</div><br>everywhere &amp; common [sound:ubi.mp3]'
    );
    expect(parsed.sounds).toEqual(['ubi.mp3']);
    expect(parsed.text).toBe('ubiquitous\n\neverywhere & common');
  });

  it('checks active hours including daytime and overnight ranges', () => {
    expect(isWithinActiveHours(10, 8, 23)).toBe(true);
    expect(isWithinActiveHours(2, 8, 23)).toBe(false);
    expect(isWithinActiveHours(23, 22, 6)).toBe(true);
    expect(isWithinActiveHours(3, 22, 6)).toBe(true);
    expect(isWithinActiveHours(12, 22, 6)).toBe(false);
  });

  it('triggers sprint only when enabled, active hours, not busy, not snoozed, and interval elapsed', () => {
    const now = 1_700_000_000_000;
    const base = {
      enabled: true,
      intervalMinutes: 15,
      lastCompletedAtMs: now - 16 * 60_000,
      snoozedUntilMs: 0,
      nowMs: now,
      activeHoursStart: 8,
      activeHoursEnd: 23,
      currentHour: 14,
      isBusyOrInSession: false
    };

    expect(shouldTriggerAnkiSprint(base)).toBe(true);
    expect(shouldTriggerAnkiSprint({ ...base, enabled: false })).toBe(false);
    expect(shouldTriggerAnkiSprint({ ...base, isBusyOrInSession: true })).toBe(false);
    expect(shouldTriggerAnkiSprint({ ...base, currentHour: 3 })).toBe(false);
    expect(shouldTriggerAnkiSprint({ ...base, snoozedUntilMs: now + 60_000 })).toBe(false);
    expect(shouldTriggerAnkiSprint({ ...base, lastCompletedAtMs: now - 5 * 60_000 })).toBe(false);
  });
});

describe('AnkiConnect v6 client', () => {
  it('fetches and normalizes sprint cards from AnkiConnect', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const req = JSON.parse(String(init?.body ?? '{}')) as { action: string };
      if (req.action === 'findCards') {
        return new Response(JSON.stringify({ result: [101], error: null }), { status: 200 });
      }
      if (req.action === 'cardsInfo') {
        return new Response(
          JSON.stringify({
            result: [
              {
                cardId: 101,
                note: 55,
                deckName: 'English::Core',
                modelName: 'Basic',
                question: '<div>resilient [sound:resilient.mp3]</div>',
                answer: '<div>resilient</div><hr id=answer><div>kiên cường, phục hồi nhanh</div>',
                fields: {
                  Front: { value: 'resilient [sound:resilient.mp3]', order: 0 },
                  Back: { value: 'kiên cường, phục hồi nhanh', order: 1 }
                },
                type: 0,
                queue: 0,
                interval: 0,
                reps: 0,
                lapses: 0
              }
            ],
            error: null
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ result: null, error: 'unexpected' }), { status: 200 });
    });

    const cards = await fetchAnkiSprintCards({
      deck: 'English::Core',
      filter: 'new_and_due',
      limit: 30,
      url: 'http://127.0.0.1:8765',
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(cards).toHaveLength(1);
    expect(cards[0]?.primaryTerm).toBe('resilient');
    expect(cards[0]?.frontSounds).toEqual(['resilient.mp3']);
    expect(cards[0]?.backText).toBe('kiên cường, phục hồi nhanh');
    expect(cards[0]?.isNew).toBe(true);
  });

  it('answers card and pushes vocab note with embedded TTS audio', async () => {
    const actions: string[] = [];
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const req = JSON.parse(String(init?.body ?? '{}')) as { action: string };
      actions.push(req.action);
      if (req.action === 'answerCards') {
        return new Response(JSON.stringify({ result: [true], error: null }), { status: 200 });
      }
      if (req.action === 'addNote') {
        return new Response(JSON.stringify({ result: 99901, error: null }), { status: 200 });
      }
      return new Response(JSON.stringify({ result: null, error: null }), { status: 200 });
    });

    const ans = await answerAnkiCard(101, 3, {
      url: 'http://127.0.0.1:8765',
      fetchImpl: fetchMock as unknown as typeof fetch
    });
    expect(ans.synced).toBe(true);

    const pushed = await pushNoteToAnki({
      deckName: 'Alo_Alo',
      modelName: 'Basic',
      frontField: 'Front',
      backField: 'Back',
      term: 'mitigate',
      meaning: 'giảm thiểu',
      example: 'Caching helps mitigate latency.',
      audioBase64: 'AAA=',
      audioFilename: 'alo-mitigate.mp3',
      url: 'http://127.0.0.1:8765',
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    expect(pushed.noteId).toBe(99901);
    expect(actions).toEqual(['answerCards', 'createDeck', 'storeMediaFile', 'addNote']);
  });
});
