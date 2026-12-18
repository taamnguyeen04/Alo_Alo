import 'server-only';

export {
  getEnv,
  parseEnv,
  getAiConfig,
  registerAiSettingsLoader,
  type ParsedEnv,
  type AiRuntimeConfig,
  type AiSettingsOverrides,
  type PronunciationProviderPreference
} from './env';
export {
  AiError,
  aiErrorResponse,
  mapOpenRouterError,
  toAiError,
  type AiErrorCode
} from './errors';
export { getOpenRouterClient, getOpenRouterHeaders, OPENROUTER_BASE_URL } from './openrouter';
export {
  listModels,
  clearModelsCache,
  normalizeModelList,
  type ModelKind,
  type NormalizedModel
} from './models';
export {
  transcribe,
  cleanTranscriptText,
  type TranscribeOptions,
  type TranscribeResult,
  type TranscriptWord,
  type TranscriptSegment
} from './stt';
export { synthesize, MAX_TTS_CHARS, type SynthesizeOptions, type SynthesizeResult } from './tts';
export {
  chatModel,
  evalModel,
  streamChat,
  createChatTextStreamResponse,
  generateStructured,
  type StreamChatOptions,
  type GenerateStructuredOptions,
  type GenerateStructuredResult
} from './llm';
export {
  assessPronunciation,
  resolvePronunciationProvider,
  OpenRouterAudioPronunciationProvider,
  AzureSpeechPronunciationProvider,
  PronunciationResultSchema,
  MispronouncedWordSchema,
  scoreToIeltsBand,
  type PronunciationProvider,
  type PronunciationResult,
  type PronunciationAssessOptions,
  type MispronouncedWord
} from './pronunciation';
