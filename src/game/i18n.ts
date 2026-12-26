import type { BadgeZone, ZoneId } from './engine/level.ts';

export type Locale = 'es' | 'en';

export interface Copy {
  zones: Record<ZoneId, string>;
  gate: Record<BadgeZone, string>;
  hud: { bits: string; badges: string; zone: string };
  sound: { on: string; off: string };
  state: { pending: string; got: string };
  save: { ok: string; blocked: string; cleared: string };
  canvasLabel: string;
  toast: { checkpoint: string; fall: string; hit: string };
  live: {
    started: string; paused: string; resumed: string; restarted: string; checkpoint: string; fall: string; hit: string;
    zone: (zone: string) => string; badge: (zone: string) => string; finished: (bits: number, total: number, badges: number, time: string) => string;
  };
}

export const COPY: Record<Locale, Copy> = {
  es: {
    zones: { intro: 'Inicio', web: 'Web', soft: 'Software', ai: 'Inteligencia artificial', sec: 'Seguridad', finish: 'Meta' },
    gate: { web: 'WEB', soft: 'SOFTWARE', ai: 'IA', sec: 'SEGURIDAD' },
    hud: { bits: 'Bits', badges: 'Insignias', zone: 'Zona' },
    sound: { on: 'Sonido activado', off: 'Sonido apagado' },
    state: { pending: 'pendiente', got: 'conseguida' },
    save: { ok: 'El progreso se guarda solo en este navegador.', blocked: 'Este navegador no permite guardar el progreso.', cleared: 'Progreso borrado de este navegador.' },
    canvasLabel: 'Juego de plataformas de Pixel Oliver. Flechas o teclas A y D para moverse, espacio para saltar, Shift para correr, P para pausar.',
    toast: { checkpoint: 'Punto guardado', fall: 'Cuidado con el vacío', hit: 'Otra vez' },
    live: {
      started: 'Juego iniciado.', paused: 'Juego en pausa.', resumed: 'Juego reanudado.', restarted: 'Nivel reiniciado.',
      checkpoint: 'Punto guardado.', fall: 'Cayó al vacío. Vuelve al último punto guardado.', hit: 'Fue alcanzado. Vuelve al último punto guardado.',
      zone: zone => `Zona ${zone}.`,
      badge: zone => `Insignia de ${zone} conseguida.`,
      finished: (bits, total, badges, time) => `Nivel completo. ${bits} de ${total} bits, ${badges} de 4 insignias, en ${time}.`,
    },
  },
  en: {
    zones: { intro: 'Start', web: 'Web', soft: 'Software', ai: 'Artificial intelligence', sec: 'Security', finish: 'Finish' },
    gate: { web: 'WEB', soft: 'SOFTWARE', ai: 'AI', sec: 'SECURITY' },
    hud: { bits: 'Bits', badges: 'Badges', zone: 'Zone' },
    sound: { on: 'Sound on', off: 'Sound off' },
    state: { pending: 'pending', got: 'collected' },
    save: { ok: 'Progress is saved only in this browser.', blocked: 'This browser does not allow saving progress.', cleared: 'Progress cleared from this browser.' },
    canvasLabel: 'Pixel Oliver platform game. Arrow keys or A and D to move, space to jump, Shift to run, P to pause.',
    toast: { checkpoint: 'Checkpoint saved', fall: 'Mind the gap', hit: 'Try again' },
    live: {
      started: 'Game started.', paused: 'Game paused.', resumed: 'Game resumed.', restarted: 'Level restarted.',
      checkpoint: 'Checkpoint saved.', fall: 'Fell into the gap. Back at the last checkpoint.', hit: 'Was hit. Back at the last checkpoint.',
      zone: zone => `Zone ${zone}.`,
      badge: zone => `${zone} badge collected.`,
      finished: (bits, total, badges, time) => `Level complete. ${bits} of ${total} bits, ${badges} of 4 badges, in ${time}.`,
    },
  },
};

export const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
