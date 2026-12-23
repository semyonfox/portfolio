import { track } from '../lib/track';

let cleanup: (() => void) | undefined;

function initializePlayer() {
  cleanup?.();
  const catalog = document.getElementById('game-catalog');
  const intro = document.getElementById('games-intro');
  const renders = document.getElementById('renders');
  const player = document.getElementById('game-player');
  const frame = document.querySelector<HTMLIFrameElement>('#player-frame');
  const title = document.getElementById('player-title');
  const description = document.getElementById('player-description');
  const tech = document.getElementById('player-tech');
  const githubLink =
    document.querySelector<HTMLAnchorElement>('#player-github');
  const downloadLink =
    document.querySelector<HTMLAnchorElement>('#player-download');
  const downloadLabel = document.getElementById('player-download-label');
  const privateRepo = document.getElementById('player-private');
  const backBtn = document.getElementById('player-back');
  const fullscreenBtn = document.getElementById('player-fullscreen');
  const stage = document.getElementById('player-stage');
  const status = document.getElementById('player-status');
  const retryBtn = document.getElementById('player-retry');
  const directLink =
    document.querySelector<HTMLAnchorElement>('#player-direct');
  if (!catalog || !player || !frame || !title || !stage || !status) return;

  const controller = new AbortController();
  const options = { signal: controller.signal };
  const cards = [...document.querySelectorAll<HTMLAnchorElement>('.game-card')];
  let activeCard: HTMLAnchorElement | undefined;
  // true when this page's catalogue opened the game, so Back can pop that entry
  let openedHere = false;
  let loadingTimeout: number | undefined;
  const clearLoading = () => window.clearTimeout(loadingTimeout);
  cleanup = () => {
    controller.abort();
    clearLoading();
  };

  // replace() keeps the game out of the tab's history. setting or removing src adds an
  // entry, so browser Back would step the hidden iframe instead of leaving the page
  const navigateFrame = (url: string) =>
    frame.contentWindow?.location.replace(url);

  const loadEmbed = (card: HTMLAnchorElement) => {
    clearLoading();
    navigateFrame(card.dataset.gameEmbed || 'about:blank');
    status.textContent = 'Opening player...';
    loadingTimeout = window.setTimeout(() => {
      status.textContent =
        'Taking a while? Retry the player or open it in a new tab.';
    }, 12000);
  };

  frame.addEventListener(
    'load',
    () => {
      if (!activeCard?.dataset.gameEmbed) return;
      clearLoading();
      // a load event can also mean an error page, so keep recovery available
      status.textContent =
        'If the player is blank, retry it or open it in a new tab.';
    },
    options,
  );
  frame.addEventListener(
    'error',
    () => {
      clearLoading();
      status.textContent =
        'The player could not load. Retry it or open it in a new tab.';
    },
    options,
  );

  const openGame = (card: HTMLAnchorElement) => {
    if (activeCard === card) return;
    activeCard = card;
    const embedUrl = card.dataset.gameEmbed;
    track('action_completed', 'game');
    title.textContent = card.dataset.gameTitle || '';
    frame.title = `${card.dataset.gameTitle || 'Game'} player`;
    if (description)
      description.textContent = card.dataset.gameDescription || '';
    if (tech) tech.textContent = card.dataset.gameTech || '';

    const source = card.dataset.gameSource;
    const isPrivate = source === 'private';
    privateRepo?.classList.toggle('hidden', !isPrivate);
    githubLink?.classList.toggle('hidden', isPrivate || !source);
    if (githubLink && source && !isPrivate) githubLink.href = source;

    downloadLink?.classList.toggle('hidden', !card.dataset.gameDownload);
    if (downloadLink && card.dataset.gameDownload) {
      downloadLink.href = card.dataset.gameDownload;
      if (downloadLabel) {
        downloadLabel.textContent = card.dataset.gameDownload.endsWith('.zip')
          ? 'download desktop ZIP'
          : 'download JAR';
      }
    }

    clearLoading();
    stage.classList.toggle('hidden', !embedUrl);
    retryBtn?.classList.toggle('hidden', !embedUrl);
    directLink?.classList.toggle('hidden', !embedUrl);
    fullscreenBtn?.classList.toggle(
      'hidden',
      !embedUrl || !document.fullscreenEnabled,
    );
    if (directLink && embedUrl) directLink.href = embedUrl;

    const displayWidth = Number(card.dataset.gameDisplayWidth);
    const displayHeight = Number(card.dataset.gameDisplayHeight);
    if (displayWidth > 0 && displayHeight > 0) {
      stage.style.setProperty(
        '--game-aspect',
        `${displayWidth} / ${displayHeight}`,
      );
      stage.style.setProperty(
        '--game-aspect-value',
        String(displayWidth / displayHeight),
      );
    } else {
      stage.style.removeProperty('--game-aspect');
      stage.style.removeProperty('--game-aspect-value');
    }

    if (embedUrl) loadEmbed(card);
    else {
      navigateFrame('about:blank');
      status.textContent = card.dataset.gameNoembed || 'Game embed coming soon';
    }
    catalog.classList.add('hidden');
    intro?.classList.add('hidden');
    renders?.classList.add('hidden');
    player.classList.remove('hidden');
    player.scrollIntoView({ block: 'start' });
    title.focus({ preventScroll: true });
  };

  const closeGame = () => {
    if (!activeCard) return;
    const previousCard = activeCard;
    activeCard = undefined;
    clearLoading();
    player.classList.add('hidden');
    intro?.classList.remove('hidden');
    renders?.classList.remove('hidden');
    catalog.classList.remove('hidden');
    navigateFrame('about:blank');
    status.textContent = '';
    previousCard.focus();
  };

  const syncGameFromUrl = () => {
    const id = window.location.hash.slice(1);
    const card = cards.find((candidate) => candidate.dataset.gameId === id);
    if (card) openGame(card);
    else closeGame();
  };

  cards.forEach((card) => {
    card.addEventListener(
      'click',
      () => {
        openedHere = true;
      },
      options,
    );
  });
  backBtn?.addEventListener(
    'click',
    () => {
      if (openedHere) {
        openedHere = false;
        window.history.back();
        return;
      }
      // deep link: there is no catalogue entry to go back to, so rewrite this one
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      );
      closeGame();
    },
    options,
  );
  retryBtn?.addEventListener(
    'click',
    () => {
      if (activeCard?.dataset.gameEmbed) loadEmbed(activeCard);
    },
    options,
  );
  window.addEventListener('popstate', syncGameFromUrl, options);
  window.addEventListener('hashchange', syncGameFromUrl, options);
  syncGameFromUrl();

  fullscreenBtn?.addEventListener(
    'click',
    async () => {
      try {
        await stage.requestFullscreen();
      } catch {
        status.textContent =
          'Fullscreen is unavailable. You can open the player in a new tab.';
      }
    },
    options,
  );
}

document.addEventListener('astro:page-load', initializePlayer);
document.addEventListener('astro:before-swap', () => cleanup?.());
