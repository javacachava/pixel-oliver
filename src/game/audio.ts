/** Small synthesised sound effects. Off by default; nothing is created until the player turns sound on. */
export type Sfx = 'jump' | 'land' | 'coin' | 'stomp' | 'hurt' | 'block' | 'badge' | 'checkpoint' | 'goal' | 'finish';

type AudioContextCtor = typeof AudioContext;

export function createAudio() {
  let context: AudioContext | null = null;
  let on = false;

  const ensure = (): AudioContext | null => {
    if (!context) {
      const Ctor: AudioContextCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
      if (!Ctor) return null;
      try { context = new Ctor(); } catch { return null; }
    }
    // resume() rechaza cuando la página se descarga con el contexto pendiente (Firefox: InvalidStateError, "Navigated away from page"),
    // por ejemplo al recargar sin dispositivo de audio. El sonido es opcional, así que el rechazo se descarta.
    if (context.state === 'suspended') context.resume().catch(() => undefined);
    return context;
  };

  const tone = (from: number, to: number, seconds: number, type: OscillatorType, volume: number, delay = 0) => {
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + seconds + 0.02);
  };

  const burst = (seconds: number, volume: number) => {
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination); source.start();
  };

  const effects: Record<Sfx, () => void> = {
    jump: () => tone(280, 600, 0.13, 'square', 0.035),
    land: () => tone(120, 60, 0.06, 'sine', 0.06),
    coin: () => { tone(988, 988, 0.06, 'square', 0.03); tone(1319, 1319, 0.2, 'square', 0.03, 0.06); },
    stomp: () => { tone(240, 70, 0.12, 'triangle', 0.08); burst(0.06, 0.04); },
    hurt: () => tone(420, 90, 0.35, 'sawtooth', 0.045),
    block: () => tone(160, 110, 0.09, 'triangle', 0.09),
    badge: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 'square', 0.035, i * 0.09)),
    checkpoint: () => { tone(660, 660, 0.09, 'triangle', 0.07); tone(880, 880, 0.18, 'triangle', 0.07, 0.09); },
    goal: () => tone(900, 200, 0.7, 'triangle', 0.06),
    finish: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.035, i * 0.11)),
  };

  return {
    get enabled() { return on; },
    setEnabled(value: boolean) { on = value; if (value) ensure(); },
    play(name: Sfx) { if (on) effects[name](); },
  };
}

export type Audio = ReturnType<typeof createAudio>;
