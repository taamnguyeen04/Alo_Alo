import 'server-only';
import { getAiConfig } from '../env';
import { AiError } from '../errors';
import {
  PronunciationResultSchema,
  scoreToIeltsBand,
  type MispronouncedWord,
  type PronunciationAssessOptions,
  type PronunciationProvider,
  type PronunciationResult
} from './types';

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
}

function toSeverity(score: number): 'high' | 'medium' | 'low' {
  if (score < 60) return 'high';
  if (score < 80) return 'medium';
  return 'low';
}

export class AzureSpeechPronunciationProvider implements PronunciationProvider {
  readonly id = 'azure-speech' as const;

  async assess(
    wav: Buffer,
    options: PronunciationAssessOptions = {}
  ): Promise<PronunciationResult> {
    if (!wav || wav.length < 44) {
      throw new AiError(
        'BAD_REQUEST',
        400,
        'File âm thanh WAV rỗng hoặc quá ngắn để chấm phát âm.'
      );
    }

    const config = await getAiConfig();
    if (!config.azureSpeechKey || !config.azureSpeechRegion) {
      throw new AiError(
        'INVALID_CONFIG',
        503,
        'Chưa cấu hình AZURE_SPEECH_KEY và AZURE_SPEECH_REGION trong .env.local.'
      );
    }

    const sdk = await import('microsoft-cognitiveservices-speech-sdk');
    const speechConfig = sdk.SpeechConfig.fromSubscription(
      config.azureSpeechKey,
      config.azureSpeechRegion
    );
    speechConfig.speechRecognitionLanguage = 'en-US';

    // Empty referenceText activates Azure unscripted assessment (ideal for IELTS Part 2).
    const referenceText = options.unscripted ? '' : (options.referenceText?.trim() ?? '');
    const pronConfig = new sdk.PronunciationAssessmentConfig(
      referenceText,
      sdk.PronunciationAssessmentGradingSystem.HundredMark,
      sdk.PronunciationAssessmentGranularity.Phoneme,
      Boolean(referenceText)
    );
    pronConfig.phonemeAlphabet = 'IPA';
    pronConfig.enableProsodyAssessment = true;

    const audioConfig = sdk.AudioConfig.fromWavFileInput(wav);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
    pronConfig.applyTo(recognizer);

    const accuracyScores: number[] = [];
    const fluencyScores: number[] = [];
    const prosodyScores: number[] = [];
    const overallScores: number[] = [];
    const mispronouncedMap = new Map<string, MispronouncedWord>();
    const isVi = options.feedbackLanguage !== 'en';

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = (err?: Error) => {
        if (settled) return;
        settled = true;
        recognizer.stopContinuousRecognitionAsync(
          () => {
            recognizer.close();
            if (err) reject(err);
            else resolve();
          },
          () => {
            recognizer.close();
            if (err) reject(err);
            else resolve();
          }
        );
      };

      const timeout = setTimeout(() => {
        done(new AiError('TIMEOUT', 504, 'Azure Pronunciation Assessment bị quá thời gian.'));
      }, 60_000);

      recognizer.recognized = (_sender, event) => {
        if (event.result.reason !== sdk.ResultReason.RecognizedSpeech) return;
        const pronResult = sdk.PronunciationAssessmentResult.fromResult(event.result);
        if (!pronResult) return;

        if (Number.isFinite(pronResult.accuracyScore))
          accuracyScores.push(pronResult.accuracyScore);
        if (Number.isFinite(pronResult.fluencyScore)) fluencyScores.push(pronResult.fluencyScore);
        if (Number.isFinite(pronResult.prosodyScore) && pronResult.prosodyScore > 0) {
          prosodyScores.push(pronResult.prosodyScore);
        }
        if (Number.isFinite(pronResult.pronunciationScore)) {
          overallScores.push(pronResult.pronunciationScore);
        }

        const words = pronResult.detailResult?.Words ?? [];
        for (const w of words) {
          const score = w.PronunciationAssessment?.AccuracyScore ?? 100;
          const errorType = w.PronunciationAssessment?.ErrorType ?? 'None';
          const cleanWord = w.Word?.trim();
          if (!cleanWord) continue;

          if (score < 82 || (errorType !== 'None' && errorType !== 'Insertion')) {
            const phonemes = (w.Phonemes ?? [])
              .map((p) => p.Phoneme)
              .filter((p): p is string => Boolean(p));
            const key = cleanWord.toLowerCase();
            const existing = mispronouncedMap.get(key);
            if (!existing || (existing.accuracyScore ?? 100) > score) {
              mispronouncedMap.set(key, {
                word: cleanWord,
                issue: isVi
                  ? `Độ chính xác âm vị ${Math.round(score)}/100 (${errorType === 'None' ? 'phát âm chưa rõ' : errorType}).`
                  : `Phoneme accuracy ${Math.round(score)}/100 (${errorType}).`,
                tip: isVi
                  ? `Nghe lại phát âm chuẩn của "${cleanWord}" và chú ý rõ từng âm vị ${phonemes.length > 0 ? `/${phonemes.join('')}/` : ''}.`
                  : `Replay standard pronunciation for "${cleanWord}" focusing on ${phonemes.length > 0 ? `/${phonemes.join('')}/` : 'each phoneme'}.`,
                severity: toSeverity(score),
                accuracyScore: Math.round(score),
                phonemes: phonemes.length > 0 ? phonemes : undefined
              });
            }
          }
        }
      };

      recognizer.canceled = (_sender, event) => {
        clearTimeout(timeout);
        if (event.reason === sdk.CancellationReason.Error) {
          done(
            new AiError(
              'UPSTREAM_ERROR',
              502,
              `Azure Speech lỗi (${event.errorCode}): ${event.errorDetails || 'unknown'}`
            )
          );
        } else {
          done();
        }
      };

      recognizer.sessionStopped = () => {
        clearTimeout(timeout);
        done();
      };

      recognizer.startContinuousRecognitionAsync(
        () => {},
        (err) => {
          clearTimeout(timeout);
          done(new AiError('UPSTREAM_ERROR', 502, String(err)));
        }
      );
    });

    if (accuracyScores.length === 0 && overallScores.length === 0) {
      throw new AiError(
        'BAD_REQUEST',
        422,
        'Azure Speech không nhận diện được lời nói rõ ràng trong đoạn WAV này.'
      );
    }

    const accuracy = Math.round(avg(accuracyScores));
    const fluency = Math.round(avg(fluencyScores));
    const prosody = prosodyScores.length > 0 ? Math.round(avg(prosodyScores)) : undefined;
    const overall = Math.round(
      overallScores.length > 0 ? avg(overallScores) : (accuracy + fluency) / 2
    );

    const mispronouncedWords = Array.from(mispronouncedMap.values())
      .toSorted((a, b) => (a.accuracyScore ?? 100) - (b.accuracyScore ?? 100))
      .slice(0, 18);

    const summary = isVi
      ? `Azure Speech chấm độ chính xác âm vị ${accuracy}/100, độ trôi chảy ${fluency}/100${prosody !== undefined ? `, ngữ điệu (prosody) ${prosody}/100` : ''}. Phát hiện ${mispronouncedWords.length} từ cần luyện lại.`
      : `Azure Speech scored accuracy ${accuracy}/100, fluency ${fluency}/100${prosody !== undefined ? `, prosody ${prosody}/100` : ''}, flagging ${mispronouncedWords.length} words for review.`;

    const intonationNotes =
      prosody !== undefined
        ? [
            isVi
              ? prosody >= 80
                ? `Ngữ điệu tự nhiên tốt (${prosody}/100).`
                : `Ngữ điệu (prosody ${prosody}/100) còn đều giọng — thử nhấn mạnh từ khoá và lên/xuống giọng cuối câu.`
              : prosody >= 80
                ? `Natural prosody and rhythm (${prosody}/100).`
                : `Prosody scored ${prosody}/100 — vary pitch on stressed keywords and clause boundaries.`
          ]
        : [];

    return PronunciationResultSchema.parse({
      provider: 'azure-speech',
      model: `azure-speech:${config.azureSpeechRegion}:en-US`,
      confidence: 'high',
      overallScore: overall,
      accuracyScore: accuracy,
      fluencyScore: fluency,
      prosodyScore: prosody,
      suggestedBand: scoreToIeltsBand(overall),
      summary,
      mispronouncedWords,
      endingSounds: [],
      wordStress: [],
      intonationNotes,
      costUsd: 0
    });
  }
}
