import { mutationOptions, queryOptions } from '@tanstack/react-query';
import { fetchProfile, resetProfile, updateProfile } from './service';

export const profileQueries = {
  all: () => ['profile'] as const,
  detail: () =>
    queryOptions({
      queryKey: [...profileQueries.all(), 'detail'] as const,
      queryFn: () => fetchProfile()
    })
};

export const profileMutations = {
  update: () =>
    mutationOptions({
      mutationFn: (content: string) => updateProfile(content)
    }),
  reset: () =>
    mutationOptions({
      mutationFn: () => resetProfile()
    })
};
