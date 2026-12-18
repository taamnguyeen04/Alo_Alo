import { mutationOptions, queryOptions } from '@tanstack/react-query';
import { fetchSettings, patchSettings } from './service';
import type { AppSettingsPatch } from './types';

export const settingsQueries = {
  all: () => ['settings'] as const,
  detail: () =>
    queryOptions({
      queryKey: [...settingsQueries.all(), 'detail'] as const,
      queryFn: () => fetchSettings()
    })
};

export const settingsMutations = {
  update: () =>
    mutationOptions({
      mutationFn: (patch: AppSettingsPatch) => patchSettings(patch)
    })
};
