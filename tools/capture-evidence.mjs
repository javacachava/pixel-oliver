// Genera evidence/nivel-1440.png: la página real, en un estado de juego real, a 1440 px de ancho.
//
// El estado no es una partida humana. Lo alcanza el bot de planificación (tests/lib/bot.mjs, que solo usa el motor) tras
// 1700 pasos de simulación, es decir, 28 segundos de juego: zona de seguridad, tres insignias y 71 de 113 bits. Ese estado
// se copia al mundo vivo de la página mediante el gancho de solo lectura `?pixel-test`, y el juego lo dibuja con su
// propio renderizador. Sirve para ver el resultado sin jugar el nivel entero.
//
// Uso: con la compilación servida (`npm run build && npm run preview`), `node tools/capture-evidence.mjs`.
// Variables: PIXEL_ORIGIN (por defecto http://127.0.0.1:4341) y CHROMIUM_PATH.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { buildLevel } from '../src/game/engine/index.ts';
import { runBot } from '../tests/lib/bot.mjs';

const origin = process.env.PIXEL_ORIGIN || 'http://127.0.0.1:4341';
const FRAMES = 1700;

const { world } = runBot(buildLevel(), { allowRun: true, maxFrames: FRAMES });
const snapshot = {
  player: world.player,
  enemies: world.enemies,
  tiles: Array.from(world.tiles),
  coinsTaken: Array.from(world.coinsTaken),
  badgesTaken: Array.from(world.badgesTaken),
  checkpoint: world.checkpoint,
  respawn: world.respawn,
  camX: world.camX,
  frame: world.frame,
  bits: world.bits,
  stomps: world.stomps,
  falls: world.falls,
  hits: world.hits,
  zone: world.zone,
  flagY: world.flagY,
  finished: world.finished,
  cutscene: world.cutscene,
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const page = await context.newPage();
await page.goto(`${origin}/?pixel-test`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const start = document.querySelector('[data-act=start]');
  return document.querySelector('[data-pixel-game]')?.dataset.islandState === 'ready' && start && !start.disabled;
}, null, { timeout: 20000 });
await page.click('[data-act=start]');
await page.waitForFunction(() => window.__pixelOliver.state === 'playing');
await page.evaluate((state) => {
  const live = window.__pixelOliver.world;
  Object.assign(live, state, {
    tiles: Uint8Array.from(state.tiles),
    coinsTaken: Uint8Array.from(state.coinsTaken),
    badgesTaken: Uint8Array.from(state.badgesTaken),
  });
}, snapshot);
await page.waitForTimeout(250);
mkdirSync(new URL('../evidence/', import.meta.url), { recursive: true });
await page.screenshot({ path: new URL('../evidence/nivel-1440.png', import.meta.url).pathname });
const summary = await page.evaluate(() => {
  const w = window.__pixelOliver.world;
  return { zone: w.zone, bits: w.bits, badges: Array.from(w.badgesTaken).reduce((n, v) => n + v, 0) };
});
console.log('evidence/nivel-1440.png', JSON.stringify(summary));
await browser.close();
