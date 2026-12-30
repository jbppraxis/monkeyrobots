export interface RunningGame {
  destroy(): void;
}

export interface GameModule {
  mount(container: HTMLElement): RunningGame;
}

export interface GameEntry {
  id: string;
  name: string;
  description: string;
  preview: string;
  status: 'available' | 'coming-soon';
  load?: () => Promise<GameModule>;
}
