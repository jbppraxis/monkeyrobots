import './styles.css';
import { games } from './games';
import type { RunningGame } from './core/types';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('The arcade root element is missing.');
const root = app;

let runningGame: RunningGame | undefined;
let navigation = 0;

function showPortal(): void {
  root.innerHTML = `
    <header class="masthead">
      <a class="brand" href="#" aria-label="Monkey Robots Arcade home"><span class="brand-icon">MR</span><span>MONKEY ROBOTS <strong>ARCADE</strong></span></a>
      <span class="header-note">INSERT COIN <span>✦</span> PLAY FOREVER</span>
    </header>
    <main>
      <section class="hero">
        <div class="hero-content">
          <p class="eyebrow"><span class="status-dot"></span> YOUR BROWSER IS THE ARCADE</p>
          <h1>BIG PIXELS.<br><em>GOOD TIMES.</em></h1>
          <p class="hero-description">A little corner of the internet for games with a lot of character. Pick a game, get comfortable, and play like it's 1989.</p>
          <a class="primary-button hero-button" href="#games">EXPLORE THE GAMES <span>↓</span></a>
          <div class="hero-meta"><span>✦ NO INSTALLS</span><span>✦ JUST PLAY</span><span>✦ HIGH SCORES &amp; GOOD VIBES</span></div>
        </div>
        <div class="arcade-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="pixel-star star-one">✦</div><div class="pixel-star star-two">✦</div><div class="pixel-star star-three">+</div><div class="cabinet"><div class="cabinet-top">MONKEY<br><b>ARCADE</b></div><div class="cabinet-screen"><span>★</span><strong>READY<br>PLAYER<br>ONE?</strong><small>▶ PRESS START</small></div><div class="cabinet-controls"><i></i><b></b><b></b></div><div class="cabinet-bottom">1 UP <span>●</span> 2 UP</div></div></div>
      </section>
      <section class="games-section" id="games">
        <div class="section-heading"><div><p class="eyebrow">THE GOOD STUFF</p><h2>CHOOSE YOUR GAME<span>.</span></h2></div><p>Old school spirit.<br>New school convenience.</p></div>
        <div class="game-grid" id="game-grid"></div>
      </section>
      <section class="bottom-banner"><span>✦</span><div><strong>MORE PIXELS IN THE MAKING.</strong><p>New games are always just around the corner.</p></div><span>✦</span></section>
    </main>
    <footer><span>© MONKEY ROBOTS ARCADE</span><span>MADE FOR THE LOVE OF PLAY <b>♥</b></span><span>EST. WHENEVER YOU'RE READY</span></footer>`;

  const grid = root.querySelector<HTMLDivElement>('#game-grid');
  if (!grid) throw new Error('The game grid is missing.');
  for (const game of games) {
    const card = document.createElement('article');
    card.className = 'game-card';
    const image = document.createElement('img');
    image.src = game.preview;
    image.alt = '';
    image.className = 'game-preview';
    const body = document.createElement('div');
    body.className = 'card-body';
    const badge = document.createElement('span');
    badge.className = `badge ${game.status === 'available' ? 'available' : 'soon'}`;
    badge.textContent = game.status === 'available' ? '● AVAILABLE' : '● COMING SOON';
    const title = document.createElement('h3');
    title.textContent = game.name;
    const description = document.createElement('p');
    description.textContent = game.description;
    body.append(badge, title, description);
    if (game.status === 'available') {
      const link = document.createElement('a');
      link.className = 'play-link';
      link.href = `#play/${encodeURIComponent(game.id)}`;
      link.textContent = 'PLAY GAME →';
      link.setAttribute('aria-label', `Play ${game.name}`);
      body.append(link);
    }
    card.append(image, body);
    grid.append(card);
  }
}

async function navigate(): Promise<void> {
  const current = ++navigation;
  runningGame?.destroy();
  runningGame = undefined;
  const match = /^#play\/([^/]+)$/.exec(location.hash);
  if (!match) {
    showPortal();
    if (location.hash === '#games') root.querySelector('#games')?.scrollIntoView();
    return;
  }
  const game = games.find((entry) => encodeURIComponent(entry.id) === match[1] && entry.status === 'available');
  if (!game || !game.load) {
    showPortal();
    return;
  }
  root.innerHTML = '<div class="loading" role="status">LOADING GAME...</div>';
  try {
    const module = await game.load();
    if (current !== navigation) return;
    root.replaceChildren();
    runningGame = module.mount(root);
  } catch (error) {
    if (current !== navigation) return;
    console.error('Unable to load game:', error);
    root.innerHTML = '<main class="loading" role="alert">COULD NOT LOAD THE GAME. <a href="#">RETURN TO ARCADE</a></main>';
  }
}

window.addEventListener('hashchange', () => void navigate());
void navigate();
