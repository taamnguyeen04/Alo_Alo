import 'server-only';
import { getAiConfig, type PronunciationProviderPreference } from '../env';
import { AiError } from '../errors';
import { AzureSpeechPronunciationProvider } from './azure-speech';
import { OpenRouterAudioPronunciationProvider } from './openrouter-audio';
import type {
  PronunciationAssessOptions,
  PronunciationProvider,
  PronunciationResult
} from './types';

export {
  MispronouncedWordSchema,
  PronunciationResultSchema,
  scoreToIeltsBand,
  type MispronouncedWord,
  type PronunciationAssessOptions,
  type PronunciationProvider,
  type PronunciationResult
} from './types';
export { AzureSpeechPronunciationProvider } from './azure-speech';
export { OpenRouterAudioPronunciationProvider } from './openrouter-audio';

export function resolvePronunciationProvider(params: {
  preference: PronunciationProviderPreference;
  azureConfigured: boolean;
}): PronunciationProvider | null {
  if (params.preference === 'off') return null;
  if (params.preference === 'azure') {
    if (!params.azureConfigured) {
      throw new AiError(
        'INVALID_CONFIG',
        503,
        'Bạn đã chọn Azure Speech nhưng chưa điền AZURE_SPEECH_KEY và AZURE_SPEECH_REGION trong .env.local.'
      );
    }
    return new AzureSpeechPronunciationProvider();
  }
  if (params.preference === 'openrouter') {
    return new OpenRouterAudioPronunciationProvider();
  }
  // 'auto': prefer Azure when explicitly configured; otherwise use OpenRouter audio-capable model.
  return params.azureConfigured
    ? new AzureSpeechPronunciationProvider()
    : new OpenRouterAudioPronunciationProvider();
}

export async function assessPronunciation(
  wav: Buffer,
  options: PronunciationAssessOptions & { providerOverride?: PronunciationProviderPreference } = {}
): Promise<PronunciationResult | null> {
  const config = await getAiConfig();
  const provider = resolvePronunciationProvider({
    preference: options.providerOverride ?? config.pronunciationProvider,
    azureConfigured: Boolean(config.azureSpeechKey && config.azureSpeechRegion)
  });

  if (!provider) return null;
  return provider.assess(wav, options);
}
