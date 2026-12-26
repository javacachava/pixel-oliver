import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { renderPage } from './src/page/render.ts';

/**
 * Sustituye el marcador <!--pixel-oliver--> de cada página por su marcado completo (src/page/render.ts).
 * Corre antes de que Vite procese el HTML, así que sirve igual en desarrollo y en la compilación, y el HTML llega
 * completo al navegador: la lista de zonas y los enlaces existen aunque JavaScript no cargue.
 */
function pixelOliverPages(): Plugin {
  return {
    name: 'pixel-oliver-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const locale = context.path.startsWith('/en') ? 'en' : 'es';
        if (!html.includes('<!--pixel-oliver-->')) throw new Error(`Pixel Oliver: ${context.path} no tiene el marcador <!--pixel-oliver-->`);
        return html.replace('<!--pixel-oliver-->', () => renderPage(locale));
      },
    },
  };
}

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // Rutas relativas: la compilación se sirve igual desde la raíz de un dominio que desde un subdirectorio (por ejemplo, GitHub Pages).
  base: './',
  plugins: [pixelOliverPages()],
  build: {
    target: 'es2022',
    rollupOptions: { input: { es: page('./index.html'), en: page('./en/index.html') } },
  },
});
