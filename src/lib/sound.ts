let context: AudioContext | undefined;
let voice: Promise<AudioBuffer | null> | undefined;
export function soundOn() {
  try {
    return localStorage.getItem("cpay-audio") !== "off";
  } catch {
    return true;
  }
}
export function prepareSound() {
  if (!soundOn()) return;
  try {
    const ctx = (context ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    voice ??= fetch("/cpay.wav?v=2")
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null);
  } catch {
    /* Works silently if Web Audio is unavailable. */
  }
}
export function play(kind: string) {
  const ctx = context;
  if (!ctx || !soundOn()) return;
  const payment = kind === "buy" || kind === "shop";
  if (payment) {
    // The payment recording already includes the chime.
    void voice?.then((buffer) => {
      if (!soundOn()) return;
      if (!buffer) return play("fallback");
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    });
    return;
  }
  const notes =
    kind === "fallback"
      ? [988, 1480]
      : kind === "victory"
        ? [523, 659, 784, 1047, 1318]
        : [660, 880];
  notes.forEach((frequency, i) => {
    const start = ctx.currentTime + i * 0.115;
    const source = ctx.createOscillator(),
      volume = ctx.createGain();
    source.frequency.value = frequency;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.085, start + 0.014);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    source.connect(volume).connect(ctx.destination);
    source.start(start);
    source.stop(start + 0.3);
  });
}

// The visual flip and the resolving chord use the same cue time.
export function fanfare(tier: "N" | "R" | "SSR", cue: number) {
  const ctx = context;
  if (!ctx || !soundOn() || ctx.state === "closed") return;
  const bus = ctx.createGain(),
    t0 = ctx.currentTime;
  bus.connect(ctx.destination);
  function note(
    hz: number,
    delay: number,
    length: number,
    peak: number,
    end = hz,
  ) {
    const start = t0 + delay,
      tone = bus.context.createOscillator(),
      gain = bus.context.createGain();
    tone.frequency.setValueAtTime(hz, start);
    tone.frequency.exponentialRampToValueAtTime(end, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(bus);
    tone.start(start);
    tone.stop(start + length + 0.02);
  }
  const count = tier === "N" ? 3 : tier === "R" ? 5 : 8;
  if (cue > 0) {
    note(144, 0, cue, 0.085, 410);
    [392, 494, 587, 740, 880, 987, 1175, 1480]
      .slice(0, count)
      .forEach((f, i) =>
        note(f, cue * 0.86 * (1 - (1 - i / count) ** 1.45), 0.36, 0.046),
      );
  }
  note(192, cue, 0.42, 0.135, 62);
  const chord =
    tier === "N"
      ? [587, 880]
      : tier === "R"
        ? [587, 740, 880, 1175]
        : [392, 587, 740, 880, 1175, 1480, 1760];
  chord.forEach((hz, i) => {
    note(hz, cue + i * 0.056, 0.86, 0.062);
    note(hz * 2.002, cue + i * 0.056, 0.42, 0.013);
  });
  if (tier === "SSR")
    [2349, 1760, 1480, 2349].forEach((hz, i) =>
      note(hz, cue + 0.54 + i * 0.084, 0.58, 0.032),
    );
  return () => {
    bus.gain.setTargetAtTime(0, bus.context.currentTime, 0.008);
    window.setTimeout(() => bus.disconnect(), 65);
  };
}
