import { chromium, firefox, webkit } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';

// Pixel Oliver (páginas / y /en/): la plataforma en Canvas, con src/page/render.ts, src/game/controller.ts y
// src/styles/pixel-game.css. El motor se prueba aparte en tests/engine.mjs; este script maneja la página como lo hace una
// persona (teclas reales, botones táctiles, desplazamiento, recargas) y comprueba diseño, accesibilidad y la versión sin JavaScript.
// `?pixel-test` expone una ventana de solo lectura al juego (world, state, level, goTo) que la página nunca necesita.
// Se ejecuta contra la compilación servida: `npm run build && npm run preview` y, en otra terminal, `npm run test:browser`.
// Variables: PIXEL_ORIGIN (por defecto http://127.0.0.1:4341), CHROMIUM_PATH, SKIP_FIREFOX, SKIP_WEBKIT.
const base = process.env.PIXEL_ORIGIN || 'http://127.0.0.1:4341';
const executablePath = process.env.CHROMIUM_PATH || undefined;
const chrome = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
const gecko = process.env.SKIP_FIREFOX ? null : await firefox.launch({ headless: true });
// WebKit usa el que instala Playwright. En algunas máquinas Linux no arranca por faltar bibliotecas del sistema
// (por ejemplo libmanette): allí se ejecuta con SKIP_WEBKIT=1 y la prueba queda cubierta en la integración continua.
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(SNAP|GTK_|GDK_|GIO_|LD_)/.test(key)));
const safari = process.env.SKIP_WEBKIT ? null : await webkit.launch({ env: cleanEnv });

const SITE = 'https://oliverascencio.com';
const ZONE_LINKS = { es: `${SITE}/contact/?service=`, en: `${SITE}/en/contact/?service=` };
const SLUGS = ['web', 'software', 'ai-automation', 'support-security'];

async function open(browser, path, { viewport = { width: 1440, height: 900 }, dpr = 1, touch = false, reduced = false, js = true, shift = false, origin = base, init = null } = {}) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch, javaScriptEnabled: js,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  const problems = [];
  const requests = [];
  page.on('request', (r) => requests.push({ method: r.method(), url: r.url() }));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(origin)) problems.push(`${r.status()} ${r.url()}`); });
  if (shift) {
    await page.addInitScript(() => {
      window.__shift = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
      document.addEventListener('DOMContentLoaded', () => {
        const c = document.querySelector('[data-canvas]');
        if (c) { const r = c.getBoundingClientRect(); window.__early = [r.width, r.height]; }
      });
    });
  }
  if (init) await page.addInitScript(init);
  await page.goto(origin + path, { waitUntil: 'load' });
  return { context, page, problems, requests };
}
const ready = (page) => page.waitForFunction(() => {
  const b = document.querySelector('[data-act=start]');
  return document.querySelector('[data-pixel-game]')?.dataset.islandState === 'ready' && b && !b.disabled;
}, null, { timeout: 20000 });
const snap = (page) => page.evaluate(() => {
  const o = window.__pixelOliver, w = o.world, p = w.player;
  return { x: p.x, y: p.y, vy: p.vy, onGround: p.onGround, bits: w.bits, zone: w.zone, state: o.state, scrollY: Math.round(window.scrollY), taken: Array.from(w.coinsTaken).reduce((n, v) => n + v, 0) };
});
const stateIs = (page, state) => page.waitForFunction((s) => window.__pixelOliver.state === s, state, { timeout: 15000 });
const hold = async (page, key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
const clean = (problems, label) => assert.deepEqual(problems, [], `${label}: console and network`);
// WCAG 2.2, criterio 2.5.8 (AA): todo control visible que no forma parte de una frase mide al menos 24 por 24 píxeles CSS.
// Se omiten los elementos ocultos o inertes (el lienzo y los controles táctiles quedan inertes mientras hay un diálogo abierto).
const targetsOf = async (page, label) => {
  const small = await page.evaluate(() => [...document.querySelectorAll('button, a[href]')]
    .filter((e) => { const s = getComputedStyle(e); return s.display !== 'inline' && s.visibility !== 'hidden' && e.getClientRects().length > 0 && !e.closest('[hidden], [inert]'); })
    .map((e) => { const r = e.getBoundingClientRect(); return { name: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((r) => r.w > 0 && r.h > 0 && (r.w < 24 || r.h < 24)));
  assert.deepEqual(small, [], `${label}: controls smaller than 24x24 CSS px`);
};
const axeOf = async (page, label) => {
  const result = await new AxeBuilder({ page }).analyze();
  assert.deepEqual(result.violations.map((v) => `${v.id}: ${v.help}`), [], `${label}: axe`);
  await targetsOf(page, label);
};

// ---------------------------------------------------------------------------------------------------- layout
// The screen is sized before the first paint (inline script) and again by the controller: the page must not jump,
// the screen must keep its 16:9 shape inside the frame, and nothing may overflow sideways.
const matrix = [
  [1920, 1080, 1, false], [1440, 900, 1, false], [1440, 900, 2, false], [1366, 650, 1, false], [1366, 768, 1, false],
  [1024, 768, 1, false], [768, 1024, 2, true], [390, 844, 3, true], [360, 800, 3, true], [320, 568, 2, true], [844, 390, 3, true],
];
for (const [locale, path] of [['es', '/'], ['en', '/en/']]) {
  for (const [width, height, dpr, touch] of matrix) {
    if (locale === 'en' && ![1440, 390].includes(width)) continue;
    const label = `${locale} ${width}x${height}@${dpr}`;
    const { context, page, problems } = await open(chrome, path, { viewport: { width, height }, dpr, touch, shift: true });
    await ready(page);
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const c = rect('[data-canvas]'), bezel = rect('[data-bezel]'), frame = rect('[data-frame]'), canvas = document.querySelector('[data-canvas]');
      return {
        shift: window.__shift, early: window.__early, canvas: [c.width, c.height], buffer: [canvas.width, canvas.height],
        inFrame: bezel.left >= frame.left - 0.5 && bezel.right <= frame.right + 0.5, docW: document.documentElement.scrollWidth, vw: innerWidth,
        dialogInside: (() => { const d = rect('[data-overlay=start] .pg-dialog'); return d.left >= bezel.left && d.right <= bezel.right && d.top >= bezel.top && d.bottom <= bezel.bottom; })(),
      };
    });
    assert.ok(m.shift < 0.02, `${label}: layout shift ${m.shift.toFixed(4)} while loading`);
    assert.ok(Math.abs(m.early[0] - m.canvas[0]) <= 1 && Math.abs(m.early[1] - m.canvas[1]) <= 1, `${label}: screen size at first paint ${m.early} equals the final ${m.canvas}`);
    assert.ok(Math.abs(m.canvas[0] / m.canvas[1] - 16 / 9) < 0.012, `${label}: screen keeps 16:9 (${m.canvas})`);
    assert.ok(m.buffer[0] >= 160 && m.buffer[0] / m.buffer[1] > 1.7, `${label}: drawing buffer ${m.buffer}`);
    assert.ok(m.inFrame, `${label}: screen inside its frame`);
    assert.ok(m.docW <= m.vw, `${label}: no sideways scroll (${m.docW} > ${m.vw})`);
    assert.ok(m.dialogInside, `${label}: start dialog inside the screen`);
    clean(problems, label);
    await context.close();
  }
}
console.log(`layout: ${matrix.length} screens in Spanish plus two in English: no layout shift, 16:9 kept, no overflow`);

// ---------------------------------------------------------------------------------------------------- page arriving in pieces
// On localhost the whole page is there before the first paint, which hides what a real network does: the browser paints as soon as
// the first piece of HTML has arrived, before the inline sizing script is parsed, and the screen would first show at its default
// size and then jump. This proxy sends the Pixel Oliver page in two pieces, cut just before that script and apart by STREAM_GAP ms,
// and the screen must still not jump (the hold in src/page/render.ts and pixel-game.css keeps it out of that first paint).
{
  const { createServer } = await import('node:http');
  const STREAM_GAP = 700;
  let split = 0, cutMissing = 0;
  const proxy = createServer(async (req, res) => {
    try {
      const upstream = await fetch(base + req.url, { headers: { 'accept-encoding': 'identity' } });
      const body = Buffer.from(await upstream.arrayBuffer());
      const type = upstream.headers.get('content-type') || 'application/octet-stream';
      res.writeHead(upstream.status, { 'content-type': type, 'cache-control': 'no-store' });
      if (upstream.status !== 200 || !type.includes('text/html') || !/^\/(en\/)?(\?.*)?$/.test(req.url)) return res.end(body);
      const html = body.toString('utf8');
      const at = html.indexOf("querySelector('[data-canvas]')");
      const cut = at > 0 ? html.lastIndexOf('<script', at) : -1;
      if (cut < 0) { cutMissing++; return res.end(body); }
      split++;
      res.write(html.slice(0, cut));
      setTimeout(() => res.end(html.slice(cut)), STREAM_GAP);
    } catch { res.writeHead(502); res.end('proxy error'); }
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${proxy.address().port}`;
  const streamed = [['es', '/', 1920, 1080, 1, false], ['es', '/', 1440, 900, 1, false], ['es', '/', 390, 844, 3, true], ['en', '/en/', 1440, 900, 1, false]];
  for (const [locale, path, width, height, dpr, touch] of streamed) {
    const label = `streamed ${locale} ${width}x${height}@${dpr}`;
    const { context, page } = await open(chrome, path, { viewport: { width, height }, dpr, touch, shift: true, origin });
    await ready(page);
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const nav = performance.getEntriesByType('navigation')[0];
      return { shift: window.__shift, fcp: fcp ? fcp.startTime : null, parsed: nav ? nav.domContentLoadedEventStart : null, sizing: document.querySelector('[data-pixel-game]').hasAttribute('data-sizing'), shown: getComputedStyle(document.querySelector('[data-stage]')).visibility };
    });
    assert.ok(m.fcp !== null && m.parsed !== null && m.fcp + 200 < m.parsed, `${label}: the first paint (${m.fcp}) must come before the rest of the page is parsed (${m.parsed}), or this check proves nothing`);
    assert.ok(m.shift < 0.02, `${label}: layout shift ${m.shift.toFixed(4)} when the page arrives in pieces`);
    assert.equal(m.sizing, false, `${label}: the hold on the screen is released`);
    assert.equal(m.shown, 'visible', `${label}: the screen is visible once the page has loaded`);
    await context.close();
  }
  proxy.closeAllConnections?.();
  await new Promise((resolve) => proxy.close(resolve));
  assert.equal(cutMissing, 0, 'the sizing script was not found in the page, so the proxy could not split it');
  assert.equal(split, streamed.length, 'every streamed load was split in two');
  console.log(`streamed: ${streamed.length} loads with the page cut in two pieces ${STREAM_GAP} ms apart: no layout shift, the hold is released`);
}

// ---------------------------------------------------------------------------------------------------- keyboard play
async function keyboardFlow(browser, name) {
  // Without ?pixel-test the page offers no way into the game's state.
  {
    const { context, page, problems } = await open(browser, '/');
    await ready(page);
    assert.equal(await page.evaluate(() => typeof window.__pixelOliver), 'undefined', `${name}: test hook hidden without ?pixel-test`);
    assert.equal(await page.locator('[data-act=pause]').first().isDisabled(), true, `${name}: Pause disabled before the game starts`);
    clean(problems, name);
    await context.close();
  }

  const { context, page, problems, requests } = await open(browser, '/?pixel-test');
  await ready(page);
  assert.equal(await page.evaluate(() => window.__pixelOliver.state), 'idle', `${name}: starts idle`);
  assert.equal(await page.locator('[data-overlay=start]').isVisible(), true, `${name}: start dialog shown`);

  // Start: focus lands on the screen so the arrow keys work straight away.
  await page.click('[data-act=start]');
  await stateIs(page, 'playing');
  assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-canvas')), true, `${name}: focus on the screen`);
  assert.equal(await page.locator('[data-act=pause]').first().isEnabled(), true, `${name}: Pause enabled while playing`);
  await page.waitForTimeout(700);

  // Move, run, jump; the page does not scroll under the player.
  const a = await snap(page);
  await hold(page, 'ArrowRight', 500);
  const b = await snap(page);
  assert.ok(b.x - a.x > 20, `${name}: ArrowRight moves the player (${a.x} to ${b.x})`);
  assert.equal(b.scrollY, a.scrollY, `${name}: arrows do not scroll the page`);
  await hold(page, 'ArrowLeft', 300);
  assert.ok((await snap(page)).x < b.x, `${name}: ArrowLeft moves back`);
  await page.waitForTimeout(300);
  const before = await snap(page);
  await page.keyboard.down('Space');
  await page.waitForTimeout(140);
  const air = await snap(page);
  await page.keyboard.up('Space');
  assert.ok(air.y < before.y - 6 && !air.onGround, `${name}: Space jumps (${before.y} to ${air.y})`);
  assert.equal(air.scrollY, before.scrollY, `${name}: Space does not scroll the page`);
  await page.waitForFunction(() => window.__pixelOliver.world.player.onGround, null, { timeout: 5000 });

  // A coin is collected and shown on the scoreboard.
  await page.evaluate(() => {
    const o = window.__pixelOliver, c = o.level.coins[0], p = o.world.player;
    p.x = c.x * 16; p.y = c.y * 16 - 4; p.vx = 0; p.vy = 0;
  });
  await page.waitForFunction(() => window.__pixelOliver.world.bits >= 1, null, { timeout: 4000 });
  assert.match(await page.locator('[data-hud=bits]').innerText(), /^[1-9]\d* \/ 113$/, `${name}: scoreboard counts the bit`);

  // Pause and resume, with focus handled both ways.
  await page.keyboard.press('KeyP');
  await stateIs(page, 'paused');
  assert.equal(await page.locator('[data-overlay=pause]').isVisible(), true, `${name}: pause dialog shown`);
  assert.equal(await page.evaluate(() => document.querySelector('[data-canvas]').inert), true, `${name}: screen inert while paused`);
  assert.equal(await page.evaluate(() => document.activeElement?.matches('[data-act=resume]')), true, `${name}: focus on Resume`);
  const frozen = await snap(page);
  await page.waitForTimeout(400);
  assert.equal((await snap(page)).x, frozen.x, `${name}: nothing moves while paused`);
  await page.click('[data-act=resume]');
  await stateIs(page, 'playing');
  assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-canvas')), true, `${name}: focus returns to the screen`);

  // Sound is a toggle that starts off.
  const sound = page.locator('.pg-tool[data-act=sound]');
  assert.equal(await sound.getAttribute('aria-pressed'), 'false', `${name}: sound starts off`);
  await page.keyboard.press('KeyM');
  assert.equal(await sound.getAttribute('aria-pressed'), 'true', `${name}: M turns sound on`);
  await page.keyboard.press('KeyM');
  assert.equal(await sound.getAttribute('aria-pressed'), 'false', `${name}: M turns it off`);

  // The game pauses by itself when it is scrolled out of sight or focus leaves it.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await stateIs(page, 'paused');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__pixelOliver.state), 'paused', `${name}: stays paused after scrolling back`);
  await page.click('[data-act=resume]');
  await stateIs(page, 'playing');
  await page.evaluate(() => document.querySelector('.pg-tool[data-act=sound]').focus());
  await stateIs(page, 'paused');
  await page.click('[data-act=resume]');
  await stateIs(page, 'playing');

  // A badge opens its panel; the panel offers the quote and the services page, and the card below records it.
  await page.evaluate(() => {
    const o = window.__pixelOliver, badge = o.level.badges.find((x) => x.zone === 'web'), p = o.world.player;
    o.goTo('web'); p.x = badge.x * 16; p.y = badge.y * 16 - 6; p.vx = 0; p.vy = 0;
  });
  await stateIs(page, 'panel');
  assert.equal(await page.locator('[data-overlay=panel]').isVisible(), true, `${name}: badge panel shown`);
  assert.equal(await page.locator('[data-overlay=panel] h2').count(), 1, `${name}: panel has one heading`);
  assert.equal(await page.locator('[data-overlay=panel] a[href="https://oliverascencio.com/contact/?service=web"]').count(), 1, `${name}: panel links to the web quote`);
  assert.equal(await page.locator('[data-overlay=panel] a[href="https://oliverascencio.com/services/"]').count(), 1, `${name}: panel links to Services`);
  assert.equal(await page.locator('[data-badge=web]').getAttribute('data-got'), 'true', `${name}: badge tray updated`);
  assert.equal(await page.locator('[data-zone-card=web]').getAttribute('data-got'), 'true', `${name}: zone card updated`);
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('pixel-oliver:v2')));
  assert.equal(stored.badges.web, true, `${name}: badge saved in this browser`);
  await page.click('[data-act=panel-close]');
  await stateIs(page, 'playing');

  // Reach the flag: the level ends, the result links to Contact, and the best time is kept.
  await page.evaluate(() => { const o = window.__pixelOliver; o.goTo('finish'); const p = o.world.player; p.x = 308 * 16; });
  await page.keyboard.down('ArrowRight');
  await stateIs(page, 'finished');
  await page.keyboard.up('ArrowRight');
  assert.equal(await page.locator('[data-overlay=finish]').isVisible(), true, `${name}: finish dialog shown`);
  assert.equal(await page.locator('[data-overlay=finish] a[href="https://oliverascencio.com/contact/"]').count(), 1, `${name}: finish dialog links to Contact`);
  assert.notEqual((await page.locator('[data-final=time]').innerText()).trim(), '—', `${name}: finish time shown`);
  const done = JSON.parse(await page.evaluate(() => localStorage.getItem('pixel-oliver:v2')));
  assert.equal(done.finished, true, `${name}: finish saved`);
  assert.ok(done.bestSeconds > 0, `${name}: best time saved`);
  await page.click('[data-act=again]');
  await stateIs(page, 'playing');
  assert.equal((await snap(page)).bits, 0, `${name}: Play again starts a clean run`);
  assert.equal(await page.evaluate(() => window.__pixelOliver.world.badgesTaken.every((v) => v === 0)), true, `${name}: badges of this run reset`);

  // Progress survives a reload and can be cleared.
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  assert.equal(await page.locator('[data-zone-card=web]').getAttribute('data-got'), 'true', `${name}: card remembers the badge after a reload`);
  await page.click('[data-act=reset]');
  assert.equal(await page.evaluate(() => localStorage.getItem('pixel-oliver:v2')), null, `${name}: Clear saved progress empties storage`);
  assert.equal(await page.locator('[data-zone-card=web]').getAttribute('data-got'), 'false', `${name}: card cleared`);

  // Nothing leaves the device: during the whole run (load, play, badge, finish, save, reload) the page only fetches its own files with GET.
  assert.ok(requests.length > 5, `${name}: the request log is recording (${requests.length})`);
  assert.deepEqual(requests.filter((r) => !r.url.startsWith(base)).map((r) => r.url), [], `${name}: no request leaves the page's own origin`);
  assert.deepEqual(requests.filter((r) => r.method !== 'GET').map((r) => `${r.method} ${r.url}`), [], `${name}: every request is a GET`);

  clean(problems, name);
  await context.close();
  console.log(`${name}: keyboard play ok (start, move, jump, coin, pause, sound, auto-pause, badge, finish, save, reset, no request leaves the origin)`);
}
await keyboardFlow(chrome, 'chromium');
if (gecko) await keyboardFlow(gecko, 'firefox');
if (safari) await keyboardFlow(safari, 'webkit');

// AudioContext.resume() puede rechazar. Firefox lo hace con InvalidStateError ("Navigated away from page") si la página se recarga
// mientras el contexto sigue pendiente, lo que pasa en una máquina sin dispositivo de audio (la integración continua). El sonido es
// opcional: ese rechazo no debe llegar a la consola como un error sin capturar. El contexto de prueba nace suspendido y rechaza siempre.
const rejectingAudio = () => {
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    get state() { return 'suspended'; }
    resume() { return Promise.reject(new DOMException('Navigated away from page', 'InvalidStateError')); }
  };
};
async function audioFlow(browser, name) {
  const { context, page, problems } = await open(browser, '/', { init: rejectingAudio });
  await ready(page);
  const sound = page.locator('.pg-tool[data-act=sound]');
  await sound.click();
  assert.equal(await sound.getAttribute('aria-pressed'), 'true', `${name}: sound turns on even if the audio context cannot resume`);
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  await page.waitForTimeout(300);
  clean(problems, `${name} (audio context that cannot resume)`);
  await context.close();
  console.log(`${name}: a rejected AudioContext.resume() is not an uncaught error`);
}
await audioFlow(chrome, 'chromium');
if (gecko) await audioFlow(gecko, 'firefox');
if (safari) await audioFlow(safari, 'webkit');

// ---------------------------------------------------------------------------------------------------- touch
{
  const { context, page, problems } = await open(chrome, '/?pixel-test', { viewport: { width: 390, height: 844 }, dpr: 3, touch: true });
  await ready(page);
  assert.equal(await page.locator('.pg-touch').isVisible(), true, 'touch: controls visible on a phone');
  assert.equal(await page.locator('.pg-rotate').isVisible(), true, 'touch: rotate hint visible in portrait');
  assert.equal(await page.locator('.pg-pad-pause').isVisible(), false, 'touch: in-screen pause hidden in portrait');
  assert.equal(await page.locator('.pg-keys-keyboard').first().isVisible(), false, 'touch: keyboard legend hidden');
  const sizes = await page.locator('.pg-touch button').evaluateAll((els) => els.map((e) => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
  assert.ok(sizes.length === 4 && sizes.every((s) => s >= 44), `touch: four controls, each at least 44px (${sizes})`);
  await page.tap('[data-act=start]');
  await stateIs(page, 'playing');
  await page.waitForTimeout(900);
  const press = (key, down) => page.locator(`[data-key=${key}]`).dispatchEvent(down ? 'pointerdown' : 'pointerup', { pointerId: 9, pointerType: 'touch', isPrimary: true });
  const a = await snap(page);
  await press('right', true);
  assert.equal(await page.locator('[data-key=right]').getAttribute('data-down'), 'true', 'touch: pressed state shown');
  await page.waitForTimeout(500);
  await press('right', false);
  const b = await snap(page);
  assert.ok(b.x - a.x > 20, `touch: right button moves the player (${a.x} to ${b.x})`);
  assert.equal(await page.locator('[data-key=right]').getAttribute('data-down'), 'false', 'touch: released state shown');
  await page.waitForTimeout(300);
  const rest = await snap(page);
  await page.waitForTimeout(300);
  assert.equal((await snap(page)).x, rest.x, 'touch: no stuck direction after release');
  const ground = await snap(page);
  await press('jump', true);
  await page.waitForTimeout(140);
  const air = await snap(page);
  await press('jump', false);
  assert.ok(air.y < ground.y - 6, `touch: jump button jumps (${ground.y} to ${air.y})`);
  clean(problems, 'touch portrait');
  await context.close();
}
{
  // A phone on its side: the controls move onto the screen, the scoreboard is drawn in it, and Pause sits in its corner.
  const { context, page, problems } = await open(chrome, '/?pixel-test', { viewport: { width: 844, height: 390 }, dpr: 3, touch: true });
  await ready(page);
  assert.equal(await page.locator('.pg-pad-pause').isVisible(), false, 'landscape: Pause pad hidden before the game starts');
  await page.tap('[data-act=start]');
  await stateIs(page, 'playing');
  await page.waitForTimeout(800);
  const box = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s).getBoundingClientRect(); return { l: e.left, r: e.right, t: e.top, b: e.bottom }; };
    return { bezel: r('[data-bezel]'), touch: r('.pg-touch'), pad: r('.pg-pad-pause'), goto: getComputedStyle(document.querySelector('.pg-goto')).display, rotate: getComputedStyle(document.querySelector('.pg-rotate')).display };
  });
  const within = (inner, outer) => inner.l >= outer.l - 0.5 && inner.r <= outer.r + 0.5 && inner.t >= outer.t - 0.5 && inner.b <= outer.b + 0.5;
  assert.ok(within(box.touch, box.bezel), `landscape: controls inside the screen (${JSON.stringify(box.touch)} in ${JSON.stringify(box.bezel)})`);
  assert.ok(within(box.pad, box.bezel), 'landscape: Pause pad inside the screen');
  assert.equal(box.goto, 'none', 'landscape: zone chips hidden');
  assert.equal(box.rotate, 'none', 'landscape: rotate hint hidden');
  assert.ok(box.bezel.b <= 390 + 1 && box.bezel.t >= -1, `landscape: the whole screen fits the viewport (${box.bezel.t}..${box.bezel.b})`);
  await page.tap('.pg-pad-pause');
  await stateIs(page, 'paused');
  await page.tap('[data-act=resume]');
  await stateIs(page, 'playing');
  clean(problems, 'touch landscape');
  await context.close();
  console.log('touch: portrait buttons, landscape controls on the screen, no stuck direction');
}
{
  // The smallest phones: the screen is only 268x151 at 320px wide, and its dialogs and buttons must still fit without inner scrolling.
  for (const [width, height] of [[320, 568], [360, 800]]) {
    const label = `small phone ${width}`;
    const { context, page, problems } = await open(chrome, '/?pixel-test', { viewport: { width, height }, dpr: 2, touch: true });
    await ready(page);
    const fits = (name, buttons) => page.evaluate(([overlay, list]) => {
      const screen = document.querySelector('[data-canvas]').getBoundingClientRect(), box = document.querySelector(`[data-overlay=${overlay}]`);
      const inside = (el) => { const r = el.getBoundingClientRect(); return r.left >= screen.left - 0.5 && r.right <= screen.right + 0.5 && r.top >= screen.top - 0.5 && r.bottom <= screen.bottom + 0.5; };
      return { dialog: inside(box.querySelector('.pg-dialog')), buttons: list.map((b) => inside(document.querySelector(`[data-overlay=${overlay}] [data-act=${b}]`))), scrolls: box.scrollHeight > box.clientHeight + 1 };
    }, [name, buttons]);
    let r = await fits('start', ['start']);
    assert.deepEqual(r, { dialog: true, buttons: [true], scrolls: false }, `${label}: start dialog fits the screen`);
    await page.tap('[data-act=start]');
    await stateIs(page, 'playing');
    await page.tap('.pg-tool[data-act=pause]');
    await stateIs(page, 'paused');
    r = await fits('pause', ['resume', 'restart']);
    assert.deepEqual(r, { dialog: true, buttons: [true, true], scrolls: false }, `${label}: pause dialog fits the screen`);
    clean(problems, label);
    await context.close();
  }
  console.log('small phones: start and pause dialogs fit a 268px-wide screen');
}

// ---------------------------------------------------------------------------------------------------- accessibility
for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
  const label = `axe ${width}`;
  const { context, page, problems } = await open(chrome, '/?pixel-test', { viewport: { width, height }, dpr: touch ? 3 : 1, touch });
  await ready(page);
  await axeOf(page, `${label} start`);
  await page.click('[data-act=start]');
  await stateIs(page, 'playing');
  await axeOf(page, `${label} playing`);
  await page.evaluate(() => { const o = window.__pixelOliver, b = o.level.badges.find((x) => x.zone === 'sec'), p = o.world.player; o.goTo('sec'); p.x = b.x * 16; p.y = b.y * 16 - 6; });
  await stateIs(page, 'panel');
  await axeOf(page, `${label} panel`);
  await page.click('[data-act=panel-close]');
  await page.evaluate(() => { const o = window.__pixelOliver; o.goTo('finish'); o.world.player.x = 308 * 16; });
  await page.keyboard.down('ArrowRight');
  await stateIs(page, 'finished');
  await page.keyboard.up('ArrowRight');
  await axeOf(page, `${label} finish`);
  clean(problems, label);
  await context.close();
}
{
  const { context, page, problems } = await open(chrome, '/en/?pixel-test');
  await ready(page);
  await axeOf(page, 'axe en start');
  clean(problems, 'axe en');
  await context.close();
}
console.log('accessibility: axe clean and every control at least 24x24 CSS px (WCAG 2.5.8) on start, playing, badge panel and finish at 1440 and 390, and on the English start');

// ---------------------------------------------------------------------------------------------------- both languages and the four zones
for (const [locale, path] of [['es', '/'], ['en', '/en/']]) {
  const { context, page, problems } = await open(chrome, path);
  await ready(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale, `${locale}: lang`);
  assert.equal(await page.locator('h1').count(), 1, `${locale}: one h1`);
  // Los iconos de insignia salen del atlas por CSS. El servidor de vista previa responde index.html (200) a las rutas que no existen,
  // así que no basta con mirar el estado HTTP: la respuesta tiene que ser una imagen.
  const iconUrl = await page.evaluate(() => getComputedStyle(document.querySelector('.pg-ico')).backgroundImage.match(/url\("?(.*?)"?\)/)[1]);
  const icon = await page.request.get(iconUrl);
  assert.match(icon.headers()['content-type'] ?? '', /^image\/png/, `${locale}: badge sprites load as an image (${iconUrl})`);
  assert.match(await page.locator('h1').innerText(), locale === 'es' ? /El trabajo,\s+en un nivel\./ : /The work,\s+in one level\./, `${locale}: heading`);
  const hrefs = await page.locator('[data-zone-card] a[href*="/contact/?service="]').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  assert.deepEqual(hrefs, SLUGS.map((s) => ZONE_LINKS[locale] + s), `${locale}: each zone card links to its quote`);
  assert.equal(await page.locator('[data-zone-card]').count(), 4, `${locale}: four zone cards`);
  assert.equal(await page.locator('template[data-panel]').count(), 4, `${locale}: four badge panels`);
  const chips = await page.locator('.pg-chip').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  assert.equal(chips.length, 6, `${locale}: six zone chips (${chips})`);
  clean(problems, locale);
  await context.close();
}

// ---------------------------------------------------------------------------------------------------- without JavaScript
for (const [locale, path] of [['es', '/'], ['en', '/en/']]) {
  const { context, page } = await open(chrome, path, { viewport: { width: 390, height: 844 }, js: false });
  assert.equal(await page.locator('.pg-stage').isVisible(), false, `${locale} no JS: the game stage is not drawn`);
  assert.equal(await page.locator('.pg-bar').isVisible(), false, `${locale} no JS: scoreboard hidden`);
  assert.equal(await page.locator('.pg-nojs').isVisible(), true, `${locale} no JS: explains that the game needs JavaScript`);
  assert.equal(await page.locator('[data-zone-card]').count(), 4, `${locale} no JS: four zone cards stay in the page`);
  for (const card of await page.locator('[data-zone-card]').all()) assert.equal(await card.isVisible(), true, `${locale} no JS: zone card visible`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${locale} no JS: no sideways scroll`);
  await context.close();
}
console.log('languages: Spanish and English headings, quote links, no-JavaScript fallback');

// ---------------------------------------------------------------------------------------------------- reduced motion
{
  const { context, page, problems } = await open(chrome, '/?pixel-test', { reduced: true });
  await ready(page);
  await page.click('[data-act=start]');
  await stateIs(page, 'playing');
  await page.waitForTimeout(500);
  const a = await snap(page);
  await hold(page, 'ArrowRight', 400);
  assert.ok((await snap(page)).x - a.x > 15, 'reduced motion: the game still plays');
  clean(problems, 'reduced motion');
  await context.close();
  console.log('reduced motion: the page and the game still work');
}

await chrome.close();
if (gecko) await gecko.close();
if (safari) await safari.close();
console.log('Pixel Oliver page: all checks passed');
