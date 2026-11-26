type Tone = OscillatorType;

export type DeskAudio = {
  unlock: () => void;
  setMuted: (muted: boolean) => void;
  arm: () => void;
  key: () => void;
  miss: () => void;
  strike: () => void;
  tick: (urgent: boolean) => void;
  steady: () => void;
  safe: () => void;
  defuse: () => void;
  boom: () => void;
};

export function createDeskAudio(): DeskAudio {
  let ctx: AudioContext | null = null;
  let muted = false;

  const context = () => {
    if (typeof window === "undefined") return null;
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  };

  const tone = (
    freq: number,
    dur: number,
    type: Tone,
    gain: number,
    slide?: number,
  ) => {
    if (muted) return;
    const c = context();
    if (!c) return;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, slide), c.currentTime + dur);
    }
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  };

  const noise = (dur: number, gain: number) => {
    if (muted) return;
    const c = context();
    if (!c) return;
    const length = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const fade = Math.pow(1 - i / length, 1.6);
      data[i] = (Math.random() * 2 - 1) * fade;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(80, c.currentTime + dur);
    const amp = c.createGain();
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(c.destination);
    src.start();
  };

  return {
    unlock: () => {
      context();
    },
    setMuted: (next) => {
      muted = next;
    },
    arm: () => tone(196, 0.09, "square", 0.035, 520),
    key: () => tone(740, 0.028, "square", 0.02),
    miss: () => tone(96, 0.14, "sawtooth", 0.045, 42),
    strike: () => {
      tone(180, 0.22, "square", 0.06, 55);
      tone(90, 0.36, "sawtooth", 0.05);
    },
    tick: (urgent) => tone(urgent ? 1480 : 980, 0.03, "square", urgent ? 0.04 : 0.022),
    steady: () => tone(880, 0.07, "sine", 0.04),
    safe: () => {
      tone(523, 0.1, "triangle", 0.045);
      window.setTimeout(() => tone(784, 0.14, "triangle", 0.04), 80);
    },
    defuse: () => {
      [523, 659, 784, 1046].forEach((freq, i) => {
        window.setTimeout(() => tone(freq, 0.18, "triangle", 0.045), i * 90);
      });
    },
    boom: () => {
      noise(0.7, 0.35);
      tone(70, 0.45, "sine", 0.12, 28);
    },
  };
}
