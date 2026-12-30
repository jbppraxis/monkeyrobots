import Phaser from 'phaser';
import type { RunningGame } from '../../core/types';
import { BootScene, GameScene, MenuScene, type Controls } from './GameScene';
import { ROUTE_LENGTH, type RunState } from './rules';

export function mount(container: HTMLElement): RunningGame {
  container.innerHTML = `
    <div class="game-page">
      <header class="game-header"><a class="back-link" href="#">← BACK TO ARCADE</a><span>MONKEY ROBOTS <b>ARCADE</b></span></header>
      <main class="game-layout">
        <div class="game-title"><div><p class="eyebrow">NOW PLAYING / 01</p><h1>PAPERBOY <em>RETRO</em></h1></div><div class="game-actions"><button type="button" id="sound" aria-pressed="true">SOUND ON</button><button type="button" id="pause">PAUSE</button></div></div>
        <div class="game-frame">
          <div class="game-hud"><span>SCORE <strong id="score">00000</strong></span><span>ROUTE <strong id="progress">0%</strong></span><span>LIVES <strong id="lives">♥ ♥ ♥</strong></span></div>
          <div class="canvas-wrap"><div id="game-canvas" tabindex="0" aria-label="Game area"></div><div class="game-overlay" id="overlay"><div class="overlay-panel"><p class="eyebrow" id="overlay-kicker">SPECIAL DELIVERY!</p><h2 id="overlay-title">READY TO RIDE?</h2><p id="overlay-message">Deliver papers to mailboxes and dodge obstacles on your way to the end of the route.</p><button class="primary-button" id="start" type="button">START GAME →</button></div></div></div>
        </div>
        <div class="touch-controls" aria-label="Game controls"><div><button type="button" data-control="left" aria-label="Move left">◀</button><button type="button" data-control="right" aria-label="Move right">▶</button></div><button type="button" data-control="throw" class="throw-button" aria-label="Throw newspaper">THROW</button></div>
        <div class="instructions"><p><b>HOW TO PLAY</b> <span>← →</span> MOVE <span>SPACE</span> THROW <span>ESC</span> PAUSE</p><p>Throw toward the nearest side when you're next to a mailbox.</p></div>
      </main>
    </div>`;

  function element<T extends HTMLElement>(selector: string): T {
    const result = container.querySelector<T>(selector);
    if (!result) throw new Error(`Missing game element: ${selector}`);
    return result;
  }

  const controls: Controls = { left: false, right: false, throw: false, paused: false };
  const overlay = element<HTMLDivElement>('#overlay');
  const kicker = element<HTMLElement>('#overlay-kicker');
  const title = element<HTMLElement>('#overlay-title');
  const message = element<HTMLElement>('#overlay-message');
  const startButton = element<HTMLButtonElement>('#start');
  const pauseButton = element<HTMLButtonElement>('#pause');
  const soundButton = element<HTMLButtonElement>('#sound');
  const score = element<HTMLElement>('#score');
  const progress = element<HTMLElement>('#progress');
  const lives = element<HTMLElement>('#lives');
  const gameCanvas = element<HTMLDivElement>('#game-canvas');
  const abort = new AbortController();
  const keys = new Set<string>();
  const pointers = new Map<number, keyof Pick<Controls, 'left' | 'right' | 'throw'>>();
  let audio: AudioContext | undefined;
  let soundEnabled = true;
  let playing = false;
  let destroyed = false;

  function syncControls(): void {
    controls.left = keys.has('ArrowLeft') || [...pointers.values()].includes('left');
    controls.right = keys.has('ArrowRight') || [...pointers.values()].includes('right');
    controls.throw = keys.has('Space') || [...pointers.values()].includes('throw');
  }

  function clearInput(): void {
    keys.clear();
    pointers.clear();
    syncControls();
  }

  function unlockAudio(): void {
    if (!audio && soundEnabled && 'AudioContext' in window) audio = new AudioContext();
    if (audio?.state === 'suspended') void audio.resume();
  }

  function playSound(kind: 'throw' | 'delivery' | 'hit' | 'win'): void {
    if (!soundEnabled || !audio || audio.state !== 'running') return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const frequency = { throw: 260, delivery: 720, hit: 120, win: 880 }[kind];
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'hit' ? 65 : frequency * 1.4, audio.currentTime + 0.1);
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.12);
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameCanvas,
    width: 480,
    height: 600,
    pixelArt: true,
    backgroundColor: '#83b56c',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [
      new BootScene(),
      new MenuScene(),
      new GameScene(controls, {
        update(state) {
          score.textContent = String(state.score).padStart(5, '0');
          progress.textContent = `${Math.floor(state.distance / ROUTE_LENGTH * 100)}%`;
          lives.textContent = state.lives ? Array.from({ length: state.lives }, () => '♥').join(' ') : '—';
        },
        finish(state: RunState) {
          playing = false;
          clearInput();
          kicker.textContent = state.outcome === 'won' ? 'ROUTE COMPLETE!' : 'BETTER LUCK NEXT TIME';
          title.textContent = state.outcome === 'won' ? 'NICE DELIVERY!' : 'GAME OVER';
          message.textContent = `Final score: ${state.score}. Ready for another ride?`;
          startButton.textContent = 'PLAY AGAIN →';
          overlay.hidden = false;
          startButton.focus();
        },
        sound: playSound,
      }),
    ],
  });

  startButton.addEventListener('click', () => {
    unlockAudio();
    clearInput();
    controls.paused = false;
    pauseButton.textContent = 'PAUSE';
    playing = true;
    overlay.hidden = true;
    game.scene.stop('menu');
    game.scene.start('game');
    gameCanvas.focus();
  }, { signal: abort.signal });

  function togglePause(): void {
    if (!playing) return;
    controls.paused = !controls.paused;
    clearInput();
    pauseButton.textContent = controls.paused ? 'RESUME' : 'PAUSE';
    if (controls.paused) {
      kicker.textContent = 'TAKE A BREATHER';
      title.textContent = 'PAUSED';
      message.textContent = 'Your route will be right here when you get back.';
      startButton.hidden = true;
      overlay.hidden = false;
    } else {
      overlay.hidden = true;
      startButton.hidden = false;
      gameCanvas.focus();
    }
  }

  pauseButton.addEventListener('click', togglePause, { signal: abort.signal });
  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundButton.textContent = soundEnabled ? 'SOUND ON' : 'SOUND OFF';
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) unlockAudio();
  }, { signal: abort.signal });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      if (!event.repeat) togglePause();
      return;
    }
    if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
    if (playing && ['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
      if (!controls.paused) {
        keys.add(event.code);
        syncControls();
      }
    }
  }, { signal: abort.signal });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    syncControls();
  }, { signal: abort.signal });
  window.addEventListener('blur', () => {
    clearInput();
    if (playing && !controls.paused) togglePause();
  }, { signal: abort.signal });

  for (const button of container.querySelectorAll<HTMLButtonElement>('[data-control]')) {
    const control = button.dataset.control;
    if (control !== 'left' && control !== 'right' && control !== 'throw') continue;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (!playing || controls.paused) return;
      unlockAudio();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, control);
      syncControls();
    }, { signal: abort.signal });
    const release = (event: PointerEvent): void => {
      pointers.delete(event.pointerId);
      syncControls();
    };
    button.addEventListener('pointerup', release, { signal: abort.signal });
    button.addEventListener('pointercancel', release, { signal: abort.signal });
    button.addEventListener('lostpointercapture', release, { signal: abort.signal });
  }

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      abort.abort();
      clearInput();
      game.destroy(true);
      if (audio && audio.state !== 'closed') void audio.close();
    },
  };
}
