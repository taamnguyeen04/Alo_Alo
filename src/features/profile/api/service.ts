import { apiClient } from '@/lib/api-client';
import type { ProfilePayload } from './types';

export async function fetchProfile(): Promise<ProfilePayload> {
  return apiClient<ProfilePayload>('/profile');
}

export async function updateProfile(content: string): Promise<ProfilePayload> {
  return apiClient<ProfilePayload>('/profile', {
    method: 'PUT',
    body: JSON.stringify({ content })
  });
}

export async function resetProfile(): Promise<ProfilePayload> {
  return apiClient<ProfilePayload>('/profile', {
    method: 'POST'
  });
}
