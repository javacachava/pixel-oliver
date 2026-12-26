import {
  buildLevel, createWorld, snapCamera, step, totalBits, GROUND_ROW, PLAYER, STEP_MS, T, TILE, VIEW_H, VIEW_W, ZONE_SPANS,
} from './engine/index.ts';
import type { BadgeZone, GameEvent, World, ZoneId } from './engine/index.ts';
import { createAudio } from './audio.ts';
import { COPY, formatTime } from './i18n.ts';
import type { Locale } from './i18n.ts';
import { createInput, GAME_KEYS } from './input.ts';
import type { TouchKey } from './input.ts';
import { createRenderer } from './render.ts';
import type { Frame } from './render.ts';
import { clearProgress, emptyProgress, loadProgress, saveProgress } from './save.ts';

type State = 'idle' | 'playing' | 'paused' | 'panel' | 'finished';
type OverlayName = 'start' | 'pause' | 'panel' | 'finish';
const BADGES: BadgeZone[] = ['web', 'soft', 'ai', 'sec'];

function find<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Pixel Oliver: falta ${selector}`);
  return element;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Pixel Oliver: no se pudo cargar ${url}`));
    image.src = url;
  });
}

/** First solid ground column at or after the start of a zone, so a "go to" button never drops the player in a pit. */
function zoneStartColumn(world: World, zone: ZoneId): number {
  const [from, to] = ZONE_SPANS[zone];
  for (let col = from + 2; col < to; col++) {
    const below = world.tiles[GROUND_ROW * world.level.w + col];
    const above = world.tiles[(GROUND_ROW - 1) * world.level.w + col];
    if (below === T.TOP && above === T.EMPTY) return col;
  }
  return from + 2;
}

export async function mountPixelGame(root: HTMLElement, locale: Locale): Promise<void> {
  const copy = COPY[locale];
  const canvas = find<HTMLCanvasElement>(root, '[data-canvas]');
  const frameBox = find<HTMLElement>(root, '[data-frame]');
  const stage = find<HTMLElement>(root, '[data-stage]');
  const live = find<HTMLElement>(root, '[data-live]');
  const toastEl = find<HTMLElement>(root, '[data-toast]');
  const touchEl = find<HTMLElement>(root, '[data-touch]');
  const hudBits = find<HTMLElement>(root, '[data-hud="bits"]');
  const hudZone = find<HTMLElement>(root, '[data-hud="zone"]');
  const soundButton = find<HTMLButtonElement>(root, '[data-act="sound"]');
  const pauseButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-act="pause"]'));
  const bar = find<HTMLElement>(root, '[data-bar]');
  const saveStatus = find<HTMLElement>(root, '[data-save-status]');
  const panelBody = find<HTMLElement>(root, '[data-panel-body]');
  const overlays: Record<OverlayName, HTMLElement> = {
    start: find(root, '[data-overlay="start"]'), pause: find(root, '[data-overlay="pause"]'),
    panel: find(root, '[data-overlay="panel"]'), finish: find(root, '[data-overlay="finish"]'),
  };
  const tray = new Map<BadgeZone, HTMLElement>(BADGES.map(zone => [zone, find<HTMLElement>(root, `[data-badge="${zone}"]`)]));
  const cards = new Map<BadgeZone, HTMLElement>(BADGES.map(zone => [zone, find<HTMLElement>(root, `[data-zone-card="${zone}"]`)]));

  const [atlasJson, atlasImage] = await Promise.all([
    fetch(root.dataset.atlasJson ?? '').then(response => {
      if (!response.ok) throw new Error('Pixel Oliver: no se pudo cargar el atlas');
      return response.json() as Promise<{ frames: Record<string, Frame> }>;
    }),
    loadImage(root.dataset.atlasImage ?? ''),
  ]);

  const level = buildLevel();
  const bitsTotal = totalBits(level);
  const offscreen = document.createElement('canvas');
  offscreen.width = VIEW_W; offscreen.height = VIEW_H;
  const off = offscreen.getContext('2d', { alpha: false });
  const view = canvas.getContext('2d', { alpha: false });
  if (!off || !view) throw new Error('Pixel Oliver: el navegador no ofrece canvas 2D');

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Short landscape screens (phones on their side) scroll the page scoreboard away, so the screen draws its own.
  const compact = matchMedia('(max-height: 520px) and (pointer: coarse)');
  const makeRenderer = () => createRenderer(off, { atlas: atlasImage, frames: atlasJson.frames }, level, {
    reducedMotion: motion.matches, gateLabels: copy.gate, bitsTotal, hud: compact.matches,
  });
  let renderer = makeRenderer();
  const input = createInput();
  const audio = createAudio();
  let progress = loadProgress();
  let world = createWorld(level);
  let state: State = 'idle';
  let raf = 0, last = 0, acc = 0, toastTimer = 0;

  // ---------------------------------------------------------------- drawing and sizing

  // src/page/render.ts carries an inline copy of this arithmetic that runs before the first paint; keep the two in step.
  const fit = () => {
    const ratio = window.devicePixelRatio || 1;
    const bezel = getComputedStyle(canvas.parentElement as HTMLElement);
    const padding = parseFloat(bezel.paddingLeft) + parseFloat(bezel.paddingRight);
    const availableWidth = Math.max(160, frameBox.clientWidth - padding);
    const reserve = window.innerHeight < 520 ? 70 : 280;
    const availableHeight = Math.max(160, window.innerHeight - reserve);
    const css = Math.min(availableWidth / VIEW_W, availableHeight / VIEW_H);
    const device = css * ratio;
    // Whole-number scales keep every pixel the same size; allow a fractional one only when it would waste over a fifth of the space.
    let scale = Math.floor(device);
    if (scale < 1 || (device - scale) / scale > 0.2) scale = device;
    const width = Math.round(VIEW_W * scale), height = Math.round(VIEW_H * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    canvas.style.width = `${width / ratio}px`;
    canvas.style.height = `${height / ratio}px`;
    root.style.setProperty('--pg-w', `${width / ratio + padding}px`);
  };
  /** Bring the whole play area (scoreboard to controls) into view when it is partly off screen, so nothing needed to play is hidden. */
  const reveal = () => {
    const top = bar.getBoundingClientRect().top;
    const frameRect = frameBox.getBoundingClientRect();
    const touchRect = touchEl.getBoundingClientRect();
    const bottom = Math.max(frameRect.bottom, touchRect.height > 0 ? touchRect.bottom : 0);
    const room = window.innerHeight;
    if (top >= 0 && bottom <= room) return;
    const fits = bottom - top <= room - 16;
    window.scrollBy({ top: (fits ? top : frameRect.top) - 8, behavior: motion.matches ? 'auto' : 'smooth' });
  };
  const draw = () => {
    renderer.draw(world);
    view.imageSmoothingEnabled = false;
    view.drawImage(offscreen, 0, 0, VIEW_W, VIEW_H, 0, 0, canvas.width, canvas.height);
  };

  // ---------------------------------------------------------------- small UI helpers

  const say = (text: string) => { live.textContent = ''; window.setTimeout(() => { live.textContent = text; }, 30); };
  const toast = (text: string) => {
    toastEl.textContent = text; toastEl.dataset.show = 'true';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastEl.dataset.show = 'false'; }, 1700);
  };
  const badgeCount = () => world.badgesTaken.reduce((n, v) => n + v, 0);
  const hud = () => {
    const bits = `${world.bits} / ${bitsTotal}`;
    if (hudBits.textContent !== bits) hudBits.textContent = bits;
    const zone = copy.zones[world.zone];
    if (hudZone.textContent !== zone) hudZone.textContent = zone;
    level.badges.forEach((badge, i) => {
      const item = tray.get(badge.zone);
      if (!item) return;
      const got = world.badgesTaken[i] === 1;
      if (item.dataset.got !== String(got)) {
        item.dataset.got = String(got);
        const status = item.querySelector('[data-badge-status]');
        if (status) status.textContent = got ? copy.state.got : copy.state.pending;
      }
    });
  };
  const cardsFromProgress = () => {
    for (const zone of BADGES) {
      const card = cards.get(zone);
      if (!card) continue;
      card.dataset.got = String(progress.badges[zone]);
      const label = card.querySelector('[data-card-state]');
      if (label) label.textContent = progress.badges[zone] ? copy.state.got : copy.state.pending;
    }
  };
  const showOverlay = (name: OverlayName | null) => {
    (Object.keys(overlays) as OverlayName[]).forEach(key => { overlays[key].hidden = key !== name; });
    const open = name !== null;
    canvas.inert = open;
    touchEl.inert = open;
    if (!open) return;
    overlays[name].querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  };

  // ---------------------------------------------------------------- state machine

  const stopLoop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  const startLoop = () => { if (raf) return; last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); };
  const setState = (next: State) => {
    state = next;
    root.dataset.state = next;
    pauseButtons.forEach(button => { button.disabled = next !== 'playing'; });
    if (next === 'playing') { showOverlay(null); canvas.focus({ preventScroll: true }); startLoop(); }
    else {
      stopLoop(); input.clear(); draw();
      showOverlay(next === 'idle' ? 'start' : next === 'paused' ? 'pause' : next === 'panel' ? 'panel' : 'finish');
    }
  };
  const pause = () => { if (state !== 'playing') return; setState('paused'); say(copy.live.paused); };
  const resume = () => { if (state !== 'paused') return; setState('playing'); say(copy.live.resumed); };
  const begin = (announce: string) => {
    world = createWorld(level); input.clear(); hud(); setState('playing'); say(announce); reveal();
  };

  const finish = () => {
    const seconds = world.frame / 60;
    progress.finished = true;
    progress.bestBits = Math.max(progress.bestBits, world.bits);
    progress.bestSeconds = progress.bestSeconds === null ? seconds : Math.min(progress.bestSeconds, seconds);
    const saved = saveProgress(progress);
    saveStatus.textContent = saved ? copy.save.ok : copy.save.blocked;
    find(root, '[data-final="bits"]').textContent = `${world.bits} / ${bitsTotal}`;
    find(root, '[data-final="badges"]').textContent = `${badgeCount()} / 4`;
    find(root, '[data-final="time"]').textContent = formatTime(seconds);
    find(root, '[data-final="best"]').textContent = progress.bestSeconds === null ? '—' : formatTime(progress.bestSeconds);
    setState('finished');
    say(copy.live.finished(world.bits, bitsTotal, badgeCount(), formatTime(seconds)));
  };

  const openPanel = (zone: BadgeZone) => {
    const template = root.querySelector<HTMLTemplateElement>(`template[data-panel="${zone}"]`);
    if (template) panelBody.replaceChildren(template.content.cloneNode(true));
    progress.badges[zone] = true;
    saveStatus.textContent = saveProgress(progress) ? copy.save.ok : copy.save.blocked;
    cardsFromProgress();
    setState('panel');
    say(copy.live.badge(copy.zones[zone]));
  };

  const handle = (event: GameEvent) => {
    switch (event.type) {
      case 'jump': audio.play('jump'); break;
      case 'land': if (event.hard) audio.play('land'); break;
      case 'coin': audio.play('coin'); break;
      case 'stomp': audio.play('stomp'); break;
      case 'block': audio.play('block'); break;
      case 'hurt': audio.play('hurt'); break;
      case 'badge': audio.play('badge'); openPanel(event.zone); break;
      case 'checkpoint': audio.play('checkpoint'); toast(copy.toast.checkpoint); say(copy.live.checkpoint); break;
      case 'respawn':
        toast(event.reason === 'fall' ? copy.toast.fall : copy.toast.hit);
        say(event.reason === 'fall' ? copy.live.fall : copy.live.hit); break;
      case 'goal': audio.play('goal'); break;
      case 'finish': audio.play('finish'); finish(); break;
      case 'zone': toast(copy.zones[event.zone]); say(copy.live.zone(copy.zones[event.zone])); break;
    }
  };

  const tick = () => {
    step(world, input.read());
    for (const event of world.events.splice(0)) { handle(event); if (state !== 'playing') return; }
    if (input.padPause()) pause();
  };
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    acc += Math.min(100, now - last); last = now;
    let steps = 0;
    while (acc >= STEP_MS && steps < 4 && state === 'playing') { tick(); acc -= STEP_MS; steps++; }
    if (steps === 4) acc = 0;
    hud();
    draw();
  }

  const goTo = (zone: ZoneId) => {
    if (state === 'idle' || state === 'finished') { world = createWorld(level); input.clear(); }
    const p = world.player;
    p.x = zoneStartColumn(world, zone) * TILE + (TILE - PLAYER.w) / 2; p.y = GROUND_ROW * TILE - PLAYER.h;
    p.vx = 0; p.vy = 0; p.state = 'idle'; p.hurt = 0; p.hidden = false;
    world.cutscene = null; world.finished = false; world.flagY = 0;
    world.respawn = { x: p.x, y: p.y };
    snapCamera(world); hud();
    if (state !== 'playing') setState('playing');
    toast(copy.zones[zone]); reveal();
  };

  const setSound = (value: boolean, announce = false) => {
    audio.setEnabled(value);
    soundButton.setAttribute('aria-pressed', String(value));
    if (announce) { toast(value ? copy.sound.on : copy.sound.off); say(value ? copy.sound.on : copy.sound.off); }
  };

  // ---------------------------------------------------------------- events

  root.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLElement>('[data-act],[data-goto]');
    if (!target || !root.contains(target)) return;
    const zone = target.dataset.goto as ZoneId | undefined;
    if (zone) { goTo(zone); return; }
    switch (target.dataset.act) {
      case 'start': begin(copy.live.started); break;
      case 'again': begin(copy.live.restarted); break;
      case 'restart': begin(copy.live.restarted); break;
      case 'resume': resume(); break;
      case 'pause': pause(); break;
      case 'panel-close': setState('playing'); break;
      case 'sound': setSound(!audio.enabled, true); break;
      case 'reset':
        progress = emptyProgress(); clearProgress(); cardsFromProgress();
        saveStatus.textContent = copy.save.cleared; say(copy.save.cleared); break;
    }
  });

  stage.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (state === 'playing') {
      if (event.code === 'KeyP' || event.code === 'Escape') { event.preventDefault(); pause(); return; }
      if (event.code === 'KeyM') { event.preventDefault(); setSound(!audio.enabled, true); return; }
      if (GAME_KEYS.has(event.code)) { event.preventDefault(); input.keydown(event.code); }
    } else if (state === 'paused' && (event.code === 'KeyP' || event.code === 'Escape')) {
      event.preventDefault(); resume();
    }
  });
  stage.addEventListener('keyup', event => { input.keyup(event.code); });
  stage.addEventListener('focusout', event => {
    const next = event.relatedTarget as Node | null;
    input.clear();
    if (state === 'playing' && (!next || !stage.contains(next))) pause();
  });

  touchEl.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button => {
    const key = button.dataset.key as TouchKey;
    const release = () => { button.dataset.down = 'false'; input.press(key, false); };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      try { button.setPointerCapture(event.pointerId); } catch { /* not every browser captures synthetic pointers */ }
      button.dataset.down = 'true'; input.press(key, true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, release);
    button.addEventListener('contextmenu', event => event.preventDefault());
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { if (entries.some(entry => !entry.isIntersecting)) pause(); }, { threshold: 0 }).observe(frameBox);
  }
  new ResizeObserver(() => { fit(); draw(); }).observe(frameBox);
  addEventListener('resize', () => { fit(); draw(); });
  motion.addEventListener('change', () => { renderer = makeRenderer(); draw(); });
  compact.addEventListener('change', () => { renderer.setHud(compact.matches); draw(); });

  // ---------------------------------------------------------------- first frame

  canvas.setAttribute('aria-label', copy.canvasLabel);
  setSound(false);
  cardsFromProgress();
  saveStatus.textContent = copy.save.ok;
  fit(); hud(); draw();
  showOverlay('start');
  root.dataset.state = 'idle';
  root.dataset.ready = 'true';
  root.querySelectorAll<HTMLButtonElement>('button[disabled]').forEach(button => { button.disabled = pauseButtons.includes(button); });

  // A read-only window onto the game for the automated tests; the page never needs it.
  if (new URLSearchParams(location.search).has('pixel-test')) {
    (window as unknown as { __pixelOliver: unknown }).__pixelOliver = {
      get world() { return world; }, get state() { return state; }, level, goTo,
    };
  }
}
