import fs from 'node:fs';
import path from 'node:path';
import { asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { applyPronunciationToIeltsReport } from '@/features/ielts/band';
import type { IeltsStoredEvaluation } from '@/features/ielts/schemas';
import { getSettings } from '@/features/settings/api/data';
import {
  aiErrorResponse,
  AiError,
  assessPronunciation,
  type PronunciationProviderPreference
} from '@/lib/ai';
import { getDb, schema } from '@/lib/db/client';

export const runtime = 'nodejs';

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

const ReassessSessionSchema = z.object({
  sessionId: z.string().min(1),
  provider: z.enum(['auto', 'openrouter', 'azure']).optional()
});

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const contentType = request.headers.get('content-type') || '';
    const settings = await getSettings();

    // Mode 1: Direct WAV upload (Voice Lab or ad-hoc assessment)
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      if (!(file instanceof File)) {
        throw new AiError('BAD_REQUEST', 400, 'Thiếu file âm thanh WAV (field "file").');
      }
      if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
        throw new AiError('BAD_REQUEST', 400, 'File WAV không hợp lệ (rỗng hoặc vượt quá 15 MB).');
      }

      const wav = Buffer.from(await file.arrayBuffer());
      const referenceText = String(form.get('referenceText') ?? '').trim() || undefined;
      const unscripted = form.get('unscripted') === '1';
      const providerRaw = String(form.get('provider') ?? '').trim();
      const providerOverride =
        providerRaw === 'auto' || providerRaw === 'openrouter' || providerRaw === 'azure'
          ? (providerRaw as PronunciationProviderPreference)
          : undefined;

      const result = await assessPronunciation(wav, {
        referenceText,
        unscripted,
        feedbackLanguage: settings['feedback.language'],
        providerOverride
      });

      if (!result) {
        throw new AiError(
          'INVALID_CONFIG',
          400,
          'Chấm phát âm đang tắt trong Settings → Models & Voice.'
        );
      }

      return Response.json({
        result,
        ms: Date.now() - startedAt
      });
    }

    // Mode 2: Re-run pronunciation assessment on a saved IELTS session with retained WAV audio
    const body = await request.json().catch(() => null);
    const parsed = ReassessSessionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AiError('BAD_REQUEST', 400, 'Thiếu sessionId hoặc file WAV.');
    }

    const db = await getDb();
    const { sessionId, provider } = parsed.data;
    const turnRows = await db
      .select()
      .from(schema.turns)
      .where(eq(schema.turns.sessionId, sessionId))
      .orderBy(asc(schema.turns.idx));

    const audioTurns = turnRows.filter((t) => t.role === 'user' && Boolean(t.audioPath));
    const p2Audio = audioTurns.filter((t) => t.part === 'p2');
    const pool = p2Audio.length > 0 ? p2Audio : audioTurns;
    const bestTurn = pool.toSorted(
      (a, b) => (b.metrics?.speechMs ?? b.text.length) - (a.metrics?.speechMs ?? a.text.length)
    )[0];

    if (!bestTurn?.audioPath) {
      throw new AiError(
        'BAD_REQUEST',
        404,
        'Phiên này không còn file WAV trên máy (bật "Keep Recordings" trong Settings để chấm lại sau).'
      );
    }

    const wavPath = path.join(process.cwd(), 'data', bestTurn.audioPath);
    if (!fs.existsSync(/* turbopackIgnore: true */ wavPath)) {
      throw new AiError('BAD_REQUEST', 404, 'Không tìm thấy file WAV ghi âm của phiên này.');
    }

    const wavBuffer = fs.readFileSync(/* turbopackIgnore: true */ wavPath);
    const result = await assessPronunciation(wavBuffer, {
      referenceText: bestTurn.text,
      feedbackLanguage: settings['feedback.language'],
      unscripted: bestTurn.part === 'p2',
      providerOverride: provider
    });

    if (!result) {
      throw new AiError(
        'INVALID_CONFIG',
        400,
        'Chấm phát âm đang tắt trong Settings → Models & Voice.'
      );
    }

    const [latestEval] = await db
      .select()
      .from(schema.evaluations)
      .where(eq(schema.evaluations.sessionId, sessionId))
      .orderBy(desc(schema.evaluations.createdAt))
      .limit(1);

    if (latestEval && latestEval.kind === 'ielts-report') {
      const existingReport = latestEval.data as unknown as IeltsStoredEvaluation;
      const { report, overallBand } = applyPronunciationToIeltsReport(existingReport, result);
      const updatedEval: IeltsStoredEvaluation = {
        ...existingReport,
        ...report,
        overallBand,
        pronunciationAssessment: result
      };

      await db
        .update(schema.evaluations)
        .set({
          overall: overallBand,
          data: updatedEval as unknown as Record<string, unknown>
        })
        .where(eq(schema.evaluations.id, latestEval.id));

      return Response.json({
        result,
        report: updatedEval,
        overallBand,
        ms: Date.now() - startedAt
      });
    }

    return Response.json({
      result,
      ms: Date.now() - startedAt
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
