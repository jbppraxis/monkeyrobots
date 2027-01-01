import Phaser from 'phaser';
import type { RunningGame } from '../../core/types';
import { GameScene, type Controls, type GameResult } from './GameScene';

type ControlName = keyof Pick<Controls, 'left' | 'right' | 'jump' | 'punch' | 'highKick' | 'lowKick' | 'block'>;
type SoundKind = 'attack' | 'hit' | 'block' | 'point' | 'catch' | 'hurt' | 'win';
const HIGH_SCORE_KEY = 'monkey-robots-gnome-karate-high-score';

export function mount(container: HTMLElement): RunningGame {
  container.innerHTML = `
    <div class="game-page gnome-karate-page">
      <header class="game-header"><a class="back-link" href="#">← BACK TO ARCADE</a><span>MONKEY ROBOTS <b>ARCADE</b></span></header>
      <main class="game-layout">
        <div class="game-title"><div><p class="eyebrow">NOW PLAYING / 03</p><h1>GNOME <em>KARATE</em></h1></div><div class="game-actions"><button type="button" id="sound" aria-pressed="true">SOUND ON</button><button type="button" id="pause">PAUSE</button></div></div>
        <div class="game-frame">
          <div class="karate-hud">
            <span>PLAYER<strong id="player-score">0</strong></span>
            <span>GRINCH<strong id="opponent-score">0</strong></span>
            <span>TIMER<strong id="timer">60</strong></span>
            <span>ROUND<strong id="round">MATCH</strong></span>
            <span>BONUS<strong id="bonus-score">0</strong></span>
            <span>HIGH<strong id="high-score">0</strong></span>
          </div>
          <div class="canvas-wrap"><div id="game-canvas" tabindex="0" aria-label="Gnome Karate game area"></div><div class="game-overlay" id="overlay"><div class="overlay-panel"><p class="eyebrow" id="overlay-kicker">CHRISTMAS CHAMPIONSHIP</p><h2 id="overlay-title">READY, GNOME?</h2><p id="overlay-message">Face the Grinch, land precise strikes, and defend your belt in the Christmas dojo.</p><button class="primary-button" id="start" type="button">START MATCH →</button></div></div><div class="round-result" id="round-result" hidden role="status" aria-live="assertive"><div class="round-result-panel"><p class="eyebrow">ROUND COMPLETE</p><h2 id="round-result-title"></h2><p class="round-result-score" id="round-result-score"></p><strong id="round-result-next"></strong></div></div></div>
        </div>
        <div class="karate-status" id="game-status" aria-live="polite">First to 3 points wins. Time limit: 60 seconds.</div>
        <button type="button" class="skip-bonus-button" id="skip-bonus" hidden>SKIP BONUS ROUND →</button>
        <div class="karate-controls" aria-label="Game controls">
          <div class="karate-movement"><button type="button" data-control="left" aria-label="Move left">◀</button><button type="button" data-control="right" aria-label="Move right">▶</button><button type="button" data-control="jump" aria-label="Jump">JUMP</button></div>
          <div class="karate-attacks"><button type="button" data-control="punch" aria-label="Punch">PUNCH</button><button type="button" data-control="highKick" aria-label="High kick">HIGH</button><button type="button" data-control="lowKick" aria-label="Low kick">LOW</button><button type="button" data-control="block" aria-label="Block">BLOCK</button></div>
        </div>
        <div class="instructions"><p><b>CONTROLS</b> <span>← → / A D</span> MOVE <span>↑ / W</span> JUMP <span>Z</span> PUNCH <span>X</span> HIGH KICK <span>C</span> LOW KICK <span>V / SPACE</span> BLOCK <span>ESC</span> PAUSE</p><p>Keep your distance, block incoming strikes, and counter when the Grinch is recovering. Hold a mobile button to use that move.</p></div>
      </main>
    </div>`;

  function element<T extends HTMLElement>(selector: string): T {
    const result = container.querySelector<T>(selector);
    if (!result) throw new Error(`Missing Gnome Karate element: ${selector}`);
    return result;
  }

  const controls: Controls = {
    left: false, right: false, jump: false, punch: false, highKick: false, lowKick: false, block: false,
    started: false, paused: false,
  };
  const overlay = element<HTMLDivElement>('#overlay');
  const kicker = element<HTMLElement>('#overlay-kicker');
  const title = element<HTMLElement>('#overlay-title');
  const message = element<HTMLElement>('#overlay-message');
  const startButton = element<HTMLButtonElement>('#start');
  const pauseButton = element<HTMLButtonElement>('#pause');
  const soundButton = element<HTMLButtonElement>('#sound');
  const playerScore = element<HTMLElement>('#player-score');
  const opponentScore = element<HTMLElement>('#opponent-score');
  const timer = element<HTMLElement>('#timer');
  const round = element<HTMLElement>('#round');
  const bonusScore = element<HTMLElement>('#bonus-score');
  const highScoreLabel = element<HTMLElement>('#high-score');
  const status = element<HTMLElement>('#game-status');
  const skipBonusButton = element<HTMLButtonElement>('#skip-bonus');
  const roundResult = element<HTMLDivElement>('#round-result');
  const roundResultTitle = element<HTMLElement>('#round-result-title');
  const roundResultScore = element<HTMLElement>('#round-result-score');
  const roundResultNext = element<HTMLElement>('#round-result-next');
  const gameCanvas = element<HTMLDivElement>('#game-canvas');
  const abort = new AbortController();
  const keys = new Set<string>();
  const pointers = new Map<number, ControlName>();
  let audio: AudioContext | undefined;
  let soundEnabled = true;
  let playing = false;
  let hasStarted = false;
  let destroyed = false;
  let highScore = loadHighScore();

  function loadHighScore(): number {
    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      if (saved === null) return 0;
      const parsed = Number(saved);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      status.textContent = 'Stored high score is invalid; a new record can replace it.';
      return 0;
    } catch (error) {
      if (error instanceof DOMException) {
        status.textContent = `High score storage unavailable (${error.name}).`;
        return 0;
      }
      throw error;
    }
  }

  function saveHighScore(score: number): void {
    if (score <= highScore) return;
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(score));
      highScore = score;
    } catch (error) {
      if (error instanceof DOMException) {
        status.textContent = `Could not save high score (${error.name}).`;
        return;
      }
      throw error;
    }
  }

  highScoreLabel.textContent = String(highScore);

  function syncControls(): void {
    for (const name of ['left', 'right', 'jump', 'punch', 'highKick', 'lowKick', 'block'] as const) {
      controls[name] = [...keys].some((code) => keyControls[code] === name) || [...pointers.values()].includes(name);
    }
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

  function playSound(kind: SoundKind): void {
    if (!soundEnabled || !audio || audio.state !== 'running') return;
    const frequency: Record<SoundKind, number> = {
      attack: 170, hit: 115, block: 390, point: 720, catch: 860, hurt: 85, win: 980,
    };
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(frequency[kind], audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency[kind] * 1.35, audio.currentTime + 0.09);
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.12);
  }

  const karateScene = new GameScene(controls, {
    update(gameStatus) {
      playerScore.textContent = String(gameStatus.playerScore);
      opponentScore.textContent = String(gameStatus.opponentScore);
      timer.textContent = gameStatus.suddenDeath ? 'SUDDEN' : String(Math.ceil(gameStatus.phase === 'bonus' ? gameStatus.bonusSecondsLeft : gameStatus.secondsLeft));
      round.textContent = gameStatus.phase === 'bonus' ? 'BONUS' : gameStatus.phase === 'result' ? 'FINAL' : 'MATCH';
      bonusScore.textContent = String(gameStatus.bonusScore);
      highScoreLabel.textContent = String(highScore);
      skipBonusButton.hidden = gameStatus.phase !== 'bonus';
      roundResult.hidden = gameStatus.phase !== 'match-result';
      if (gameStatus.phase === 'match-result' && gameStatus.matchWinner) {
        roundResultTitle.textContent = gameStatus.matchWinner === 'player' ? 'YOU WIN THE ROUND!' : 'GRINCH WINS THE ROUND!';
        roundResultScore.textContent = `YOU ${gameStatus.playerScore} — ${gameStatus.opponentScore} GRINCH`;
        roundResultNext.textContent = gameStatus.matchWinner === 'player' ? 'SNOWBALL CATCH NEXT' : 'MATCH OVER';
      }
      if (gameStatus.phase === 'fight') {
        status.textContent = gameStatus.suddenDeath ? 'SUDDEN DEATH — first clean hit wins!' : 'Block, evade, and strike during your opponent’s recovery.';
      } else if (gameStatus.phase === 'match-result') {
        status.textContent = gameStatus.matchWinner === 'player'
          ? `ROUND WON ${gameStatus.playerScore}–${gameStatus.opponentScore}. Snowball Catch starts shortly.`
          : `ROUND LOST ${gameStatus.playerScore}–${gameStatus.opponentScore}. Match over.`;
      } else if (gameStatus.phase === 'bonus') {
        status.textContent = `ROUND ${gameStatus.matchWinner === 'player' ? 'WON' : 'LOST'} ${gameStatus.playerScore}–${gameStatus.opponentScore}. Catch gifts; dodge snowballs!`;
      }
    },
    finish(result: GameResult) {
      playing = false;
      controls.started = false;
      clearInput();
      saveHighScore(result.totalScore);
      highScoreLabel.textContent = String(highScore);
      kicker.textContent = result.won ? 'CHRISTMAS CHAMPION!' : 'THE GRINCH TAKES THIS ROUND';
      title.textContent = result.won ? 'YOU WIN THE ROUND!' : 'GRINCH WINS THE ROUND!';
      message.textContent = `Match ${result.playerScore}–${result.opponentScore} · bonus ${result.bonusScore} · total ${result.totalScore} · high ${highScore}`;
      startButton.textContent = 'PLAY AGAIN →';
      startButton.hidden = false;
      pauseButton.textContent = 'PAUSE';
      overlay.hidden = false;
      skipBonusButton.hidden = true;
      status.textContent = result.won ? 'Championship match complete.' : 'Match over. Win to unlock Snowball Catch.';
      playSound(result.won ? 'win' : 'hurt');
    },
    sound: playSound,
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameCanvas,
    width: 640,
    height: 360,
    pixelArt: true,
    antialias: false,
    backgroundColor: '#171a38',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [karateScene],
  });

  skipBonusButton.addEventListener('click', () => {
    if (!playing || controls.paused) return;
    karateScene.skipBonus();
  }, { signal: abort.signal });

  startButton.addEventListener('click', () => {
    unlockAudio();
    clearInput();
    controls.paused = false;
    controls.started = true;
    pauseButton.textContent = 'PAUSE';
    startButton.hidden = false;
    playing = true;
    overlay.hidden = true;
    if (hasStarted) {
      game.scene.stop('gnome-karate');
      game.scene.start('gnome-karate');
    }
    hasStarted = true;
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
      message.textContent = 'The dojo will wait for you.';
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

  const keyControls: Record<string, ControlName> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'punch', KeyX: 'highKick', KeyC: 'lowKick',
    KeyV: 'block', Space: 'block',
  };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      if (!event.repeat) togglePause();
      return;
    }
    if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
    if (playing && keyControls[event.code]) {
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
    if (control !== 'left' && control !== 'right' && control !== 'jump' && control !== 'punch'
      && control !== 'highKick' && control !== 'lowKick' && control !== 'block') continue;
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
