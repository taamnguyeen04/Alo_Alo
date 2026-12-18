import { z } from 'zod';

export const ProfileUpdateSchema = z.object({
  content: z.string().max(20000, 'Profile content must be under 20,000 characters.')
});

export interface ProfilePayload {
  content: string;
  updatedAt: string;
}
