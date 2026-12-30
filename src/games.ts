import type { GameEntry } from './core/types';
import paperboyPreview from './assets/paperboy-preview.svg';

export const games: readonly GameEntry[] = [
  {
    id: 'paperboy',
    name: 'Paperboy Retro',
    description: 'Hop on your bike, dodge the traffic, and deliver the news. Your neighborhood needs you!',
    preview: paperboyPreview,
    status: 'available',
    load: () => import('./games/paperboy'),
  },
];
