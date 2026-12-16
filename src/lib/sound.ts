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
      : kind === "draw" || kind === "fuse"
        ? [392, 523, 659, 784, 1047]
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
