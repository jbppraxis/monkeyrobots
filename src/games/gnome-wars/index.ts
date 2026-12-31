import Phaser from 'phaser';
import type { RunningGame } from '../../core/types';
import { currentAmmo, type RunState } from './rules';
import { GameScene, type Controls } from './GameScene';

export function mount(container: HTMLElement): RunningGame {
  container.innerHTML = `
    <div class="game-page gnome-wars-page">
      <header class="game-header"><a class="back-link" href="#">← BACK TO ARCADE</a><span>MONKEY ROBOTS <b>ARCADE</b></span></header>
      <main class="game-layout">
        <div class="game-title"><div><p class="eyebrow">NOW PLAYING / 02</p><h1>GNOME <em>WARS</em></h1></div><div class="game-actions"><button type="button" id="sound" aria-pressed="true">SOUND ON</button><button type="button" id="pause">PAUSE</button></div></div>
        <div class="game-frame">
          <div class="game-hud"><span>SCORE<strong id="score">00000</strong></span><span>LIVES<strong id="lives">♥ ♥ ♥</strong></span><span>WEAPON<strong id="weapon">FISTS</strong></span><span>AMMO<strong id="ammo">∞</strong></span><span>AREA<strong id="area">MAIN ST.</strong></span></div>
          <div class="gnome-boss-hud" id="boss-hud" hidden><span>THE EVIL GRINCH KING</span><div class="gnome-boss-meter" role="progressbar" aria-label="Boss health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div id="boss-health-fill"></div></div><strong id="boss-health-text">100 / 100</strong></div>
          <div class="canvas-wrap"><div id="game-canvas" tabindex="0" aria-label="Gnome Wars game area"></div><div class="game-overlay" id="overlay"><div class="overlay-panel"><p class="eyebrow" id="overlay-kicker">A VERY MERRY BEATDOWN</p><h2 id="overlay-title">READY, SANTA?</h2><p id="overlay-message">March through the snowy streets, collect weapons, and send those festive troublemakers packing.</p><button class="primary-button" id="start" type="button">START GAME →</button></div></div></div>
        </div>
        <div class="touch-controls" aria-label="Game controls"><div><button type="button" data-control="left" aria-label="Move left">◀</button><button type="button" data-control="right" aria-label="Move right">▶</button></div><div><button type="button" data-control="down" aria-label="Crouch">↓</button><button type="button" data-control="up" aria-label="Jump">↑</button></div><button type="button" data-control="fire" class="throw-button" aria-label="Fire weapon">FIRE</button></div>
        <div class="instructions"><p><b>HOW TO PLAY</b> <span>← →</span> MOVE <span>↓</span> CROUCH <span>↑</span> JUMP <span>SPACE</span> FIRE <span>ESC</span> PAUSE</p><p>Crouch under snowballs, jump over enemies, and collect weapons to keep fighting.</p></div>
      </main>
    </div>`;

  function element<T extends HTMLElement>(selector: string): T {
    const result = container.querySelector<T>(selector);
    if (!result) throw new Error(`Missing game element: ${selector}`);
    return result;
  }

  const controls: Controls = { left: false, right: false, up: false, down: false, fire: false, cheatNextLevel: false, paused: false };
  const overlay = element<HTMLDivElement>('#overlay');
  const kicker = element<HTMLElement>('#overlay-kicker');
  const title = element<HTMLElement>('#overlay-title');
  const message = element<HTMLElement>('#overlay-message');
  const startButton = element<HTMLButtonElement>('#start');
  const pauseButton = element<HTMLButtonElement>('#pause');
  const soundButton = element<HTMLButtonElement>('#sound');
  const score = element<HTMLElement>('#score');
  const lives = element<HTMLElement>('#lives');
  const weapon = element<HTMLElement>('#weapon');
  const ammo = element<HTMLElement>('#ammo');
  const area = element<HTMLElement>('#area');
  const bossHud = element<HTMLDivElement>('#boss-hud');
  const bossHealthFill = element<HTMLDivElement>('#boss-health-fill');
  const bossHealthMeter = element<HTMLDivElement>('.gnome-boss-meter');
  const bossHealthText = element<HTMLElement>('#boss-health-text');
  const gameCanvas = element<HTMLDivElement>('#game-canvas');
  const abort = new AbortController();
  const keys = new Set<string>();
  const pointers = new Map<number, keyof Pick<Controls, 'left' | 'right' | 'up' | 'down' | 'fire'>>();
  let audio: AudioContext | undefined;
  let soundEnabled = true;
  let playing = false;
  let destroyed = false;

  function syncControls(): void {
    controls.left = keys.has('ArrowLeft') || keys.has('KeyA') || [...pointers.values()].includes('left');
    controls.right = keys.has('ArrowRight') || keys.has('KeyD') || [...pointers.values()].includes('right');
    controls.up = keys.has('ArrowUp') || [...pointers.values()].includes('up');
    controls.down = keys.has('ArrowDown') || [...pointers.values()].includes('down');
    controls.fire = keys.has('Space') || [...pointers.values()].includes('fire');
  }

  function clearInput(): void {
    keys.clear();
    pointers.clear();
    controls.cheatNextLevel = false;
    syncControls();
  }

  function unlockAudio(): void {
    if (!audio && soundEnabled && 'AudioContext' in window) audio = new AudioContext();
    if (audio?.state === 'suspended') void audio.resume();
  }

  function playSound(kind: 'shot' | 'hit' | 'pickup' | 'enemy' | 'hurt' | 'win'): void {
    if (!soundEnabled || !audio || audio.state !== 'running') return;
    const frequency = { shot: 290, hit: 160, pickup: 740, enemy: 105, hurt: 95, win: 880 }[kind];
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'hurt' ? 45 : frequency * 1.5, audio.currentTime + 0.1);
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.12);
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameCanvas,
    width: 640,
    height: 360,
    pixelArt: true,
    antialias: false,
    backgroundColor: '#192644',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new GameScene(controls, {
      update(state: RunState, status) {
        score.textContent = String(state.score).padStart(5, '0');
        lives.textContent = state.lives ? Array.from({ length: state.lives }, () => '♥').join(' ') : '—';
        weapon.textContent = state.activeWeapon.toUpperCase();
        ammo.textContent = currentAmmo(state)?.toString() ?? '∞';
        area.textContent = status.stageLabel;
        const hasBoss = status.bossHealth !== undefined && status.bossMaxHealth !== undefined;
        bossHud.hidden = !hasBoss;
        if (status.bossHealth !== undefined && status.bossMaxHealth !== undefined) {
          const healthPercent = status.bossHealth / status.bossMaxHealth * 100;
          bossHealthFill.style.width = `${healthPercent}%`;
          bossHealthMeter.setAttribute('aria-valuenow', String(status.bossHealth));
          bossHealthText.textContent = `${status.bossHealth} / ${status.bossMaxHealth}`;
        }
      },
      finish(state: RunState) {
        playing = false;
        clearInput();
        kicker.textContent = state.outcome === 'won' ? 'THE TOWN IS SAVED!' : 'NORTH POLE DOWN';
        title.textContent = state.outcome === 'won' ? 'MERRY VICTORY!' : 'GAME OVER';
        message.textContent = `Final score: ${state.score}. Ready to defend Christmas again?`;
        startButton.textContent = 'PLAY AGAIN →';
        startButton.hidden = false;
        pauseButton.textContent = 'PAUSE';
        overlay.hidden = false;
        startButton.focus();
      },
      sound: playSound,
    })],
  });

  startButton.addEventListener('click', () => {
    unlockAudio();
    clearInput();
    controls.paused = false;
    pauseButton.textContent = 'PAUSE';
    startButton.hidden = false;
    playing = true;
    overlay.hidden = true;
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
      message.textContent = 'Christmas can wait a moment.';
      startButton.hidden = true;
      overlay.hidden = false;
    } else {
      overlay.hidden = true;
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
    if (event.code === 'KeyL' && event.shiftKey) {
      if (playing && !controls.paused && !event.repeat) {
        event.preventDefault();
        controls.cheatNextLevel = true;
      }
      return;
    }
    if (playing && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'Space'].includes(event.code)) {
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
    if (control !== 'left' && control !== 'right' && control !== 'up' && control !== 'down' && control !== 'fire') continue;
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
