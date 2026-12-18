import type { Metadata } from 'next';
import { ChillRoom } from '@/features/chill/components/chill-room';

export const metadata: Metadata = {
  title: 'Alo Alo — Mini'
};

/** Chromeless full-bleed Chill mini window loaded by the Tauri v2 desktop shell. */
export default function MiniChillPage() {
  return <ChillRoom miniOnly />;
}
