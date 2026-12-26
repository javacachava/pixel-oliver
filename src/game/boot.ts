/** Load the game only when the page is about to show it (or the player reaches for it). */
const root = document.querySelector<HTMLElement>('[data-pixel-game]');
if (root) {
  root.removeAttribute('data-sizing'); // safety net: the inline sizing script in src/page/render.ts normally releases the hold on the screen
  const locale = root.dataset.locale === 'en' ? 'en' : 'es';
  const status = root.querySelector<HTMLElement>('[data-island-status]');
  const fallback = root.querySelector<HTMLElement>('[data-fallback]');
  const watch = root.querySelector<HTMLElement>('[data-frame]') ?? root;
  let state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  let active = true, generation = 0;
  let observer: IntersectionObserver | null = null;

  const fail = () => {
    state = 'failed'; root.dataset.islandState = state;
    if (status) status.textContent = locale === 'en' ? 'The game could not load. The four zones are listed below.' : 'No se pudo cargar el juego. Las cuatro zonas están en la lista de abajo.';
    if (fallback) fallback.hidden = false;
    root.querySelectorAll<HTMLElement>('[data-stage],[data-bar]').forEach(element => { element.hidden = true; });
    observer?.disconnect();
  };
  const start = () => {
    if (!active || state !== 'idle') return;
    state = 'loading'; root.dataset.islandState = state;
    const attempt = ++generation;
    void import('./controller').then(async ({ mountPixelGame }) => {
      if (!active || attempt !== generation) return;
      await mountPixelGame(root, locale);
      state = 'ready'; root.dataset.islandState = state;
      if (status) status.hidden = true;
      observer?.disconnect();
    }).catch(() => { if (active && attempt === generation) fail(); });
  };

  root.addEventListener('focusin', start, { once: true });
  root.addEventListener('pointerdown', start, { once: true });
  if (typeof window.IntersectionObserver === 'function') {
    observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) start(); }, { rootMargin: '250px' });
    observer.observe(watch);
  } else start();
  addEventListener('pagehide', () => {
    active = false; generation++; observer?.disconnect();
    if (state === 'loading') { state = 'idle'; root.dataset.islandState = state; }
  });
  addEventListener('pageshow', () => {
    active = true;
    if (state === 'idle') { if (observer) observer.observe(watch); else start(); }
  });
}
