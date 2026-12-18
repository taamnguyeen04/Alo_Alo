import { apiClient } from '@/lib/api-client';
import type { AppSettings, AppSettingsPatch } from './types';

export async function fetchSettings(): Promise<AppSettings> {
  return apiClient<AppSettings>('/settings');
}

export async function patchSettings(patch: AppSettingsPatch): Promise<AppSettings> {
  return apiClient<AppSettings>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
}
