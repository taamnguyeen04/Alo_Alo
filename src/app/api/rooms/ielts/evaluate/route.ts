import fs from 'node:fs';
import path from 'node:path';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { applyPronunciationToIeltsReport } from '@/features/ielts/band';
import { buildIeltsEvaluatorPrompt } from '@/features/ielts/prompts';
import {
  IeltsReportSchema,
  type IeltsSessionConfigStored,
  type IeltsStoredEvaluation
} from '@/features/ielts/schemas';
import { getProfileMarkdown } from '@/features/profile/api/data';
import { getSettings } from '@/features/settings/api/data';
import {
  aiErrorResponse,
  AiError,
  assessPronunciation,
  generateStructured,
  type PronunciationResult
} from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';
import { addDailyUsage } from '@/lib/usage';

export const runtime = 'nodejs';

const EvaluateRequestSchema = z.object({
  sessionId: z.string().min(1)
});

function formatPronunciationSummary(p: PronunciationResult): string {
  const lines = [
    `Provider: ${p.provider} (${p.model}, confidence=${p.confidence})`,
    `Overall: ${p.overallScore}/100, Accuracy: ${p.accuracyScore}/100, Fluency: ${p.fluencyScore}/100${p.prosodyScore !== undefined ? `, Prosody: ${p.prosodyScore}/100` : ''}, Suggested IELTS Band: ${p.suggestedBand}`,
    `Summary: ${p.summary}`
  ];
  if (p.mispronouncedWords.length > 0) {
    lines.push(
      `Flagged words: ${p.mispronouncedWords
        .slice(0, 10)
        .map((w) => `${w.word} (${w.issue})`)
        .join('; ')}`
    );
  }
  if (p.endingSounds.length > 0) lines.push(`Ending sounds: ${p.endingSounds.join('; ')}`);
  if (p.wordStress.length > 0) lines.push(`Word stress: ${p.wordStress.join('; ')}`);
  if (p.intonationNotes.length > 0) lines.push(`Intonation: ${p.intonationNotes.join('; ')}`);
  return lines.join('\n');
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = EvaluateRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Missing sessionId');
    }

    const db = await getDb();
    const { sessionId } = parsed.data;
    const [session] = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, sessionId))
      .limit(1);

    if (!session || session.room !== 'ielts') {
      throw new AiError('BAD_REQUEST', 404, 'IELTS session not found');
    }

    const stored = session.config as unknown as IeltsSessionConfigStored | null;
    const turnRows = await db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId))
      .orderBy(asc(schema.turns.idx));

    const userTurns = turnRows.filter((t) => t.role === 'user');
    let totalWords = 0;
    let totalSpeechMs = 0;
    let totalLongPauses = 0;
    let part2Ms = 0;

    for (const t of userTurns) {
      const m = t.metrics;
      totalWords += m?.wordCount ?? t.text.split(/\s+/).filter(Boolean).length;
      totalSpeechMs += m?.speechMs ?? 0;
      totalLongPauses += m?.longPauses ?? 0;
      if (t.part === 'p2') {
        part2Ms += m?.speechMs ?? 0;
      }
    }

    const objectiveMetrics = {
      avgWpm: totalSpeechMs > 0 ? Math.round(totalWords / (totalSpeechMs / 60_000)) : 0,
      totalLongPauses,
      avgWordsPerTurn: userTurns.length > 0 ? Math.round(totalWords / userTurns.length) : 0,
      part2DurationSec: Math.round(part2Ms / 1000)
    };

    const transcriptText = turnRows
      .map(
        (t) =>
          `[${(t.part || 'p1').toUpperCase()}] ${t.role === 'user' ? 'Candidate' : 'Examiner'}: ${t.text}`
      )
      .join('\n');

    const settings = await getSettings();
    const feedbackLanguage = stored?.testConfig.feedbackLanguage ?? settings['feedback.language'];
    const profile = getProfileMarkdown();

    // Run acoustic Pronunciation Assessment on the best available WAV (prefer Part 2 long-turn).
    let pronunciationAssessment: PronunciationResult | null = null;
    if (settings['pronunciation.provider'] !== 'off') {
      const audioTurns = userTurns.filter((t) => Boolean(t.audioPath));
      const p2AudioTurns = audioTurns.filter((t) => t.part === 'p2');
      const pool = p2AudioTurns.length > 0 ? p2AudioTurns : audioTurns;
      const bestTurn = pool.toSorted(
        (a, b) => (b.metrics?.speechMs ?? b.text.length) - (a.metrics?.speechMs ?? a.text.length)
      )[0];

      if (bestTurn?.audioPath) {
        const wavPath = path.join(process.cwd(), 'data', bestTurn.audioPath);
        if (fs.existsSync(/* turbopackIgnore: true */ wavPath)) {
          try {
            const wavBuffer = fs.readFileSync(/* turbopackIgnore: true */ wavPath);
            pronunciationAssessment = await assessPronunciation(wavBuffer, {
              referenceText: bestTurn.text,
              feedbackLanguage,
              unscripted: bestTurn.part === 'p2'
            });
          } catch {
            // Non-fatal: fall back to transcript-only pronunciation estimation.
            pronunciationAssessment = null;
          }
        }
      }
    }

    const { system, prompt } = buildIeltsEvaluatorPrompt({
      feedbackLanguage,
      profile,
      transcriptText: transcriptText || '(No transcript recorded)',
      part1SampleQuestion:
        stored?.script.part1Topics[0]?.questions[0] ?? 'Tell me about your work or studies.',
      part2CueCardTitle:
        stored?.script.part23.cueCard.title ?? 'Describe a useful skill you learned.',
      objectiveMetrics,
      pronunciationSummary: pronunciationAssessment
        ? formatPronunciationSummary(pronunciationAssessment)
        : undefined
    });

    const generated = await generateStructured({
      schema: IeltsReportSchema,
      system,
      prompt,
      role: 'eval',
      maxOutputTokens: 3400
    });

    const { report, overallBand } = applyPronunciationToIeltsReport(
      generated.data,
      pronunciationAssessment
    );

    const storedEval: IeltsStoredEvaluation = {
      ...report,
      overallBand,
      objectiveMetrics,
      ...(pronunciationAssessment ? { pronunciationAssessment } : {})
    };

    const now = new Date();
    await db.insert(schema.evaluations).values({
      id: crypto.randomUUID(),
      sessionId,
      kind: 'ielts-report',
      overall: overallBand,
      data: storedEval as unknown as Record<string, unknown>,
      model: generated.model,
      createdAt: now
    });

    // Save useful expressions into vocab notebook (deduplicated)
    if (report.usefulExpressions.length > 0) {
      const existing = await db.select({ term: schema.vocab.term }).from(schema.vocab);
      const existingSet = new Set(existing.map((e) => e.term.toLowerCase().trim()));
      for (const expr of report.usefulExpressions) {
        const key = expr.expression.toLowerCase().trim();
        if (!key || existingSet.has(key)) continue;
        existingSet.add(key);
        await db.insert(schema.vocab).values({
          id: crypto.randomUUID(),
          term: expr.expression.trim(),
          meaning: expr.meaning.trim(),
          example: expr.example.trim(),
          sourceSessionId: sessionId,
          reviewCount: 0,
          createdAt: now
        });
      }
    }

    // If user disabled local WAV retention, clean up temporary IELTS WAV files after assessment.
    if (!settings['recordings.keep'] && /^[a-z0-9-]+$/i.test(sessionId)) {
      const sessionAudioDir = path.join(process.cwd(), 'data', 'recordings', sessionId);
      if (fs.existsSync(/* turbopackIgnore: true */ sessionAudioDir)) {
        fs.rmSync(/* turbopackIgnore: true */ sessionAudioDir, { recursive: true, force: true });
      }
      await db
        .update(schema.turns)
        .set({ audioPath: null })
        .where(eq(schema.turns.sessionId, sessionId));
    }

    await db
      .update(schema.sessions)
      .set({
        status: 'completed',
        endedAt: now
      })
      .where(eq(schema.sessions.id, sessionId));

    const totalCost = generated.costUsd + (pronunciationAssessment?.costUsd ?? 0);
    if (totalCost > 0) {
      await addDailyUsage({ room: 'ielts', costUsd: totalCost });
    }

    return Response.json({
      sessionId,
      report: storedEval,
      overallBand,
      model: generated.model
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
