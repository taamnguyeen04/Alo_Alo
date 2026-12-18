import type { Metadata } from 'next';
import { AnkiSprintRunner } from '@/features/anki/components/anki-sprint-runner';

export const metadata: Metadata = {
  title: 'Alo Alo — Anki Sprint'
};

/** Chromeless full-bleed Anki Sprint window opened automatically by Tauri Desktop every N minutes. */
export default function AnkiSprintStandalonePage() {
  return <AnkiSprintRunner standalone autoStart />;
}
