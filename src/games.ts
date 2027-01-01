import type { GameEntry } from './core/types';
import paperboyPreview from './assets/paperboy-preview.svg';
import gnomeWarsPreview from './assets/gnome-wars-preview.svg';
import gnomeKaratePreview from './assets/gnome-karate-preview.svg';

export const games: readonly GameEntry[] = [
  {
    id: 'paperboy',
    name: 'Paperboy Retro',
    description: 'Hop on your bike, dodge the traffic, and deliver the news. Your neighborhood needs you!',
    preview: paperboyPreview,
    status: 'available',
    load: () => import('./games/paperboy'),
  },
  {
    id: 'gnome-wars',
    name: 'Gnome Wars',
    description: 'Suit up Santa, collect retro weapons, and clear the snowy streets of festive troublemakers.',
    preview: gnomeWarsPreview,
    status: 'available',
    load: () => import('./games/gnome-wars'),
  },
  {
    id: 'gnome-karate',
    name: 'Gnome Karate',
    description: 'Defeat five festive karate opponents and catch Christmas gifts on your way to the championship.',
    preview: gnomeKaratePreview,
    status: 'available',
    load: () => import('./games/gnome-karate'),
  },
];
