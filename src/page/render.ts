/**
 * Marcado de la página de Pixel Oliver en español e inglés.
 *
 * La página funciona sin JavaScript (las cuatro zonas son HTML plano debajo de la pantalla) y el juego se carga solo
 * cuando se acerca a la ventana. Los textos del juego viven en src/game/i18n.ts; los de cada zona, en ./zones.ts.
 * Este módulo se ejecuta en Node, dentro del complemento de Vite (vite.config.ts), y devuelve el HTML que sustituye al
 * marcador <!--pixel-oliver--> de index.html y en/index.html. Así los dos idiomas comparten una sola plantilla
 * y el HTML ya llega completo al navegador, sin renderizar nada en el cliente.
 *
 * Las clases y los atributos data-* son el contrato con src/game/controller.ts: si cambia uno, cambia el otro.
 */
import atlas from '../../public/assets/atlas.json';
import { COPY } from '../game/i18n.ts';
import type { Locale } from '../game/i18n.ts';
import { icon } from './icons.ts';
import { OFFERS, ZONE_ORDER } from './zones.ts';

const SITE = 'https://oliverascencio.com';
const REPOSITORY = 'https://github.com/javacachava/pixel-oliver';

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

type Frames = Record<string, { x: number; y: number; w: number; h: number }>;
const frames = atlas.frames as Frames;
const [atlasW, atlasH] = atlas.meta.size;

/** Variables CSS que .pg-ico usa para recortar un sprite del atlas (véase pixel-game.css). */
function sprite(name: string, scale: number): string {
  const frame = frames[name];
  if (!frame) throw new Error(`Pixel Oliver: el atlas no tiene el sprite ${name}`);
  return `--x:${frame.x};--y:${frame.y};--w:${frame.w};--h:${frame.h};--aw:${atlasW};--ah:${atlasH};--s:${scale}`;
}

export function renderPage(locale: Locale): string {
  const en = locale === 'en';
  const t = (es: string, english: string): string => escapeHtml(en ? english : es);
  const copy = COPY[locale];
  const site = `${SITE}${en ? '/en' : ''}`;
  const up = en ? '../' : '';
  const offers = OFFERS[locale];
  const zones = ZONE_ORDER.map(zone => ({ ...zone, offer: offers[zone.slug]! }));
  const jumpTo = (['intro', 'web', 'soft', 'ai', 'sec', 'finish'] as const).map(id => ({ id, label: copy.zones[id] }));

  const h1 = en
    ? 'The work,<br class="pg-br"/> <em>in one level.</em>'
    : 'El trabajo,<br class="pg-br"/> <em>en un nivel.</em>';

  const header = `
<header class="site-bar">
  <a class="site-brand" href="${SITE}/">Oliver Ascencio</a>
  <nav class="site-lang" aria-label="${t('Idioma', 'Language')}">
    <a href="${en ? '../' : './'}" hreflang="es" lang="es"${en ? '' : ' aria-current="page"'}>ES</a>
    <a href="${en ? './' : 'en/'}" hreflang="en" lang="en"${en ? ' aria-current="page"' : ''}>EN</a>
  </nav>
</header>`;

  const trayItems = zones.map(zone => `
          <li data-badge="${zone.id}" data-got="false">
            <span class="pg-ico" style="${sprite(`badge_${zone.id}`, 2)}" aria-hidden="true"></span>
            <span class="pg-sr">${escapeHtml(copy.zones[zone.id])}: <span data-badge-status>${escapeHtml(copy.state.pending)}</span></span>
          </li>`).join('');

  const goto = jumpTo.map(zone => `<button type="button" class="pg-chip" data-goto="${zone.id}" disabled>${escapeHtml(zone.label)}</button>`).join('\n        ');

  const cards = zones.map(zone => `
      <li class="pg-card" data-zone-card="${zone.id}" data-got="false" style="--zc:${zone.color}">
        <span class="pg-ico" style="${sprite(`badge_${zone.id}`, 3)}" aria-hidden="true"></span>
        <p class="pg-card-k">${t('Zona', 'Zone')} ${escapeHtml(copy.zones[zone.id])}<span class="pg-card-state" data-card-state hidden>${escapeHtml(copy.state.pending)}</span></p>
        <h3>${escapeHtml(zone.offer.title)}</h3>
        <p>${escapeHtml(zone.offer.description)}</p>
        <p class="pg-card-d"><strong>${t('Entregables:', 'Deliverables:')}</strong> ${escapeHtml(zone.offer.delivery)}</p>
        <a class="pg-card-link" href="${site}/contact/?service=${zone.slug}">${t('Solicitar cotización', 'Request a quote')}</a>
      </li>`).join('');

  const panels = zones.map(zone => `
<template data-panel="${zone.id}">
  <p class="pg-kicker">${t('Insignia', 'Badge')} · ${escapeHtml(copy.zones[zone.id])}</p>
  <h2>${escapeHtml(zone.offer.title)}</h2>
  <p>${escapeHtml(zone.offer.description)}</p>
  <p><strong>${t('Entregables:', 'Deliverables:')}</strong> ${escapeHtml(zone.offer.delivery)}</p>
  <p class="pg-panel-links"><a href="${site}/contact/?service=${zone.slug}">${t('Solicitar cotización', 'Request a quote')}</a><a href="${site}/services/">${t('Ver servicios', 'See services')}</a></p>
</template>`).join('');

  const game = `
<div class="pg" data-pixel-game data-locale="${locale}" data-atlas-image="${up}assets/atlas.png" data-atlas-json="${up}assets/atlas.json">
  <script>
    /* Retiene el marcador y la pantalla (pixel-game.css, .pg[data-sizing]) hasta que el script de tamaño, más abajo, fije su
       tamaño final. Una página que llega al navegador por partes puede pintarse antes de analizar ese script, y la pantalla
       aparecería con su tamaño por defecto y luego saltaría. El script de tamaño quita el atributo; la hoja de estilos y boot.ts también lo liberan. */
    (function () { var root = document.querySelector('[data-pixel-game]'); if (root) root.setAttribute('data-sizing', ''); })();
  </script>
  <div class="pg-top">
    <div class="pg-hero">
      <div>
        <span class="eyebrow">Pixel Oliver · ${t('juego de plataformas', 'platform game')}</span>
        <h1>${h1}</h1>
      </div>
      <p>${t(
        'Juego desarrollado por Oliver Ascencio, sin servidor. Recorra el nivel y reúna una insignia por cada servicio disponible para su negocio.',
        'A game developed by Oliver Ascencio, with no server. Cross the level and collect one badge for each service available for your business.',
      )}</p>
    </div>

    <a class="pg-skip" href="#zonas">${t('Saltar el juego y ver las zonas', 'Skip the game and read the zones')}</a>
    <p class="pg-status" data-island-status role="status">${t('Preparando el juego…', 'Getting the game ready…')}</p>

    <div class="pg-bar" data-bar>
      <div class="pg-hud" role="group" aria-label="${t('Marcador', 'Scoreboard')}">
        <span class="pg-stat"><span class="pg-stat-k">${escapeHtml(copy.hud.bits)}</span><output data-hud="bits" aria-live="off">0</output></span>
        <ul class="pg-tray" aria-label="${escapeHtml(copy.hud.badges)}">${trayItems}
        </ul>
        <span class="pg-stat pg-stat-zone"><span class="pg-stat-k">${escapeHtml(copy.hud.zone)}</span><output data-hud="zone" aria-live="off">${escapeHtml(copy.zones.intro)}</output></span>
      </div>
      <div class="pg-tools">
        <button type="button" class="pg-tool" data-act="pause" disabled>${icon('pause', 16)}<span>${t('Pausa', 'Pause')}</span></button>
        <button type="button" class="pg-tool" data-act="sound" aria-pressed="false" disabled>${icon('volume-x', 16, 'pg-ic-off')}${icon('volume-2', 16, 'pg-ic-on')}<span>${t('Sonido', 'Sound')}</span></button>
      </div>
    </div>

    <div class="pg-stage" data-stage>
      <div class="pg-frame" data-frame>
        <div class="pg-bezel" data-bezel>
          <canvas data-canvas width="640" height="360" tabindex="0" role="application" aria-label="${escapeHtml(copy.canvasLabel)}">
            ${t('Su navegador no puede mostrar el juego. Las cuatro zonas se encuentran en la lista inferior.', 'Your browser cannot display the game. The four zones are listed below.')}
          </canvas>
          <button type="button" class="pg-pad-pause" data-act="pause" disabled aria-label="${t('Pausa', 'Pause')}">${icon('pause', 22)}</button>

          <div class="pg-overlay pg-start" data-overlay="start" role="dialog" aria-modal="true" aria-labelledby="pg-start-title">
            <div class="pg-dialog">
              <h2 id="pg-start-title">Pixel Oliver</h2>
              <p class="pg-lede">${t('Un minuto de recorrido. Cada insignia explica un servicio.', 'About a minute to cross. Each badge explains a service.')}</p>
              <button type="button" class="pg-btn pg-btn-primary" data-act="start" data-autofocus disabled>${t('Jugar', 'Play')}</button>
              <p class="pg-keys pg-keys-keyboard"><kbd>←</kbd><kbd>→</kbd> ${t('mover', 'move')} · <kbd>${t('Espacio', 'Space')}</kbd> ${t('saltar', 'jump')} · <kbd>Shift</kbd> ${t('correr', 'run')}</p>
              <p class="pg-keys pg-keys-touch">${t('Utilice los botones inferiores para moverse y saltar.', 'Use the buttons below to move and jump.')}</p>
            </div>
          </div>

          <div class="pg-overlay" data-overlay="pause" role="dialog" aria-modal="true" aria-labelledby="pg-pause-title" hidden>
            <div class="pg-dialog">
              <h2 id="pg-pause-title">${t('Pausa', 'Paused')}</h2>
              <div class="pg-row">
                <button type="button" class="pg-btn pg-btn-primary" data-act="resume" data-autofocus>${t('Reanudar', 'Resume')}</button>
                <button type="button" class="pg-btn" data-act="restart">${t('Reiniciar', 'Restart')}</button>
              </div>
            </div>
          </div>

          <div class="pg-overlay pg-panel pg-sheet" data-overlay="panel" role="dialog" aria-modal="true" aria-label="${t('Insignia conseguida', 'Badge collected')}" hidden>
            <div class="pg-dialog pg-dialog-panel">
              <div class="pg-panel-body" data-panel-body></div>
              <button type="button" class="pg-btn pg-btn-primary" data-act="panel-close" data-autofocus>${t('Seguir jugando', 'Keep playing')}</button>
            </div>
          </div>

          <div class="pg-overlay pg-sheet" data-overlay="finish" role="dialog" aria-modal="true" aria-labelledby="pg-finish-title" hidden>
            <div class="pg-dialog">
              <h2 id="pg-finish-title">${t('Nivel completo', 'Level complete')}</h2>
              <dl class="pg-score">
                <div><dt>${escapeHtml(copy.hud.bits)}</dt><dd data-final="bits">—</dd></div>
                <div><dt>${escapeHtml(copy.hud.badges)}</dt><dd data-final="badges">—</dd></div>
                <div><dt>${t('Tiempo', 'Time')}</dt><dd data-final="time">—</dd></div>
                <div><dt>${t('Mejor', 'Best')}</dt><dd data-final="best">—</dd></div>
              </dl>
              <p>${t('Estos son los servicios disponibles para su negocio.', 'These are the services available for your business.')}</p>
              <div class="pg-row">
                <a class="pg-btn pg-btn-primary" href="${site}/contact/">${t('Contacto', 'Contact')}</a>
                <button type="button" class="pg-btn" data-act="again" data-autofocus>${t('Jugar otra vez', 'Play again')}</button>
              </div>
            </div>
          </div>

          <div class="pg-toast" data-toast data-show="false" aria-hidden="true"></div>
        </div>
      </div>
      <script>
        /* Fija el tamaño de la pantalla antes del primer pintado para que la página no salte al cargar el juego.
           Misma aritmética que fit() en src/game/controller.ts; tests/game.mjs comprueba que coinciden. */
        (function () {
          var root = document.querySelector('[data-pixel-game]');
          try {
            var canvas = root && root.querySelector('[data-canvas]');
            var frame = root && root.querySelector('[data-frame]');
            if (!canvas || !frame) return;
            var ratio = window.devicePixelRatio || 1;
            var bezel = getComputedStyle(canvas.parentElement);
            var padding = parseFloat(bezel.paddingLeft) + parseFloat(bezel.paddingRight);
            var availableWidth = Math.max(160, frame.clientWidth - padding);
            var availableHeight = Math.max(160, window.innerHeight - (window.innerHeight < 520 ? 70 : 280));
            var device = Math.min(availableWidth / 320, availableHeight / 180) * ratio;
            var scale = Math.floor(device);
            if (scale < 1 || (device - scale) / scale > 0.2) scale = device;
            var width = Math.round(320 * scale) / ratio;
            var height = Math.round(180 * scale) / ratio;
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            root.style.setProperty('--pg-w', (width + padding) + 'px');
          } finally {
            if (root) root.removeAttribute('data-sizing');
          }
        })();
      </script>

      <div class="pg-touch" data-touch role="group" aria-label="${t('Controles táctiles', 'Touch controls')}">
        <div class="pg-touch-group">
          <button type="button" data-key="left" aria-label="${t('Izquierda', 'Left')}">${icon('arrow-left', 28)}</button>
          <button type="button" data-key="right" aria-label="${t('Derecha', 'Right')}">${icon('arrow-right', 28)}</button>
        </div>
        <div class="pg-touch-group">
          <button type="button" data-key="run" aria-label="${t('Correr', 'Run')}">${icon('chevrons-right', 28)}</button>
          <button type="button" data-key="jump" class="pg-jump" aria-label="${t('Saltar', 'Jump')}">${icon('arrow-up', 28)}</button>
        </div>
      </div>

      <p class="pg-rotate">${icon('rotate-cw', 16)}${t('Se juega más grande con el teléfono en horizontal.', 'It plays bigger with the phone held sideways.')}</p>

      <div class="pg-goto" role="group" aria-label="${t('Ir a una zona', 'Go to a zone')}">
        <span class="pg-goto-k">${t('Ir a', 'Go to')}</span>
        ${goto}
      </div>
      <p class="pg-keys pg-help"><kbd>←</kbd><kbd>→</kbd> ${t('mover', 'move')} · <kbd>${t('Espacio', 'Space')}</kbd> ${t('saltar', 'jump')} · <kbd>Shift</kbd> ${t('correr', 'run')} · <kbd>P</kbd> ${t('pausa', 'pause')} · <kbd>M</kbd> ${t('sonido', 'sound')}</p>
    </div>

    <div class="pg-fallback" data-fallback hidden></div>
    <p class="pg-sr" role="status" aria-live="polite" data-live></p>
    <noscript><p class="pg-nojs">${t('El juego requiere JavaScript. Las cuatro zonas se encuentran en la lista inferior.', 'The game needs JavaScript. The four zones are in the list below.')}</p><style>.pg-bar,.pg-stage,.pg-status,.pg-skip{display:none!important}</style></noscript>
  </div>

  <section class="pg-zones" id="zonas" aria-labelledby="pg-zones-title">
    <div class="pg-zones-head">
      <div>
        <span class="eyebrow">${t('Las cuatro zonas', 'The four zones')}</span>
        <h2 id="pg-zones-title">${t('Lo que significa cada insignia', 'What each badge stands for')}</h2>
      </div>
      <div class="pg-save">
        <p data-save-status>${escapeHtml(copy.save.ok)}</p>
        <button type="button" class="pg-link" data-act="reset" disabled>${t('Borrar el progreso guardado', 'Clear saved progress')}</button>
      </div>
    </div>
    <ol class="pg-grid">${cards}
    </ol>
    <p class="pg-zones-foot"><a href="${site}/services/">${t('Ver todos los servicios', 'See all services')}</a> · <a href="${site}/work/">${t('Consultar los proyectos', 'See the projects you can open')}</a></p>
  </section>
${panels}
</div>`;

  const footer = `
<footer class="site-foot">
  <p>${t(
    'Copia independiente del juego publicado en oliverascencio.com. Todo se ejecuta en su navegador; el progreso no sale de este dispositivo.',
    'Standalone copy of the game published at oliverascencio.com. Everything runs in your browser; progress never leaves this device.',
  )}</p>
  <p><a href="${REPOSITORY}">${t('Código y documentación', 'Code and documentation')}</a> · <a href="${REPOSITORY}/blob/main/docs/LICENCIAS.md">${t('Tipografías e iconos', 'Fonts and icons')}</a></p>
</footer>`;

  return `${header}\n<main id="contenido">${game}\n</main>${footer}`;
}
