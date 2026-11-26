import {
  instructionFor,
  KIND_TITLE,
  PLATES,
  poolFor,
  type Kind,
  type PlateLine,
} from "./catalog";
import { mulberry32, pick, type Rng } from "./rng";

export type Plate = {
  before: string;
  lie: string;
  truth: string;
  after: string;
};

export type ModuleSpec = {
  uid: string;
  kind: Kind;
  title: string;
  kicker: string;
  instruction: string;
  target: string;
  source: string;
  glass: string;
  plate?: Plate;
  fuseMs: number;
  errorCutMs: number;
  errorsPerStrike: number;
  memorizeMs: number;
  stallDelayMs: number;
  stallMaxRate: number;
  wordingStrike: boolean;
};

const BASE: Record<
  Kind,
  {
    fuse: number;
    cut: number;
    per: number;
    stallDelay: number;
    stallMax: number;
    memorize: number;
  }
> = {
  clearance: { fuse: 34000, cut: 0, per: 4, stallDelay: 1700, stallMax: 2.15, memorize: 0 },
  livewire: { fuse: 28000, cut: 1800, per: 3, stallDelay: 1450, stallMax: 2.55, memorize: 0 },
  blackout: { fuse: 21000, cut: 900, per: 3, stallDelay: 1550, stallMax: 2.35, memorize: 2800 },
  source: { fuse: 30000, cut: 1200, per: 3, stallDelay: 1450, stallMax: 2.4, memorize: 0 },
  polarity: { fuse: 30000, cut: 1000, per: 3, stallDelay: 1500, stallMax: 2.4, memorize: 0 },
  absolute: { fuse: 44000, cut: 1400, per: 2, stallDelay: 1000, stallMax: 3.35, memorize: 0 },
};

const CYCLE: Kind[] = [
  "clearance",
  "livewire",
  "source",
  "polarity",
  "blackout",
  "livewire",
  "source",
  "absolute",
];

export function reverseWord(word: string) {
  const chars = [...word];
  const letters = chars.filter((c) => /\p{L}/u.test(c));
  let i = letters.length;
  return chars.map((c) => (/\p{L}/u.test(c) ? letters[--i]! : c)).join("");
}

export function reverseGlass(text: string) {
  return text.split(" ").map(reverseWord).join(" ");
}

export function ruleLine(mod: ModuleSpec) {
  const parts = [
    mod.errorCutMs > 0 ? `MISS −${(mod.errorCutMs / 1000).toFixed(1)}s` : "MISS SPARES THE FUSE",
    mod.errorsPerStrike <= 1 ? "EVERY MISS STRIKES" : `STRIKE EVERY ${mod.errorsPerStrike}`,
  ];
  if (mod.wordingStrike) parts.push("A LIE STRIKES NOW");
  parts.push("SILENCE HEATS THE FUSE");
  return parts.join("  ·  ");
}

function floorFuse(kind: Kind, target: string, fuseMs: number) {
  const charsPerSecond = kind === "blackout" ? 4.6 : kind === "absolute" ? 3.3 : 3.7;
  const reading = kind === "polarity" || kind === "source" ? 3500 : 1200;
  const needed = Math.ceil((target.length / charsPerSecond) * 1000) + reading;
  return Math.max(fuseMs, Math.min(needed, 56000));
}

function scaled(kind: Kind, wave: number) {
  const base = BASE[kind];
  const pressure = Math.min(Math.max(wave, 0), 14);
  return {
    fuseMs: Math.max(8000, Math.round(base.fuse * Math.pow(0.93, pressure))),
    errorCutMs: Math.round(base.cut * (1 + pressure * 0.06)),
    errorsPerStrike: Math.max(1, base.per - Math.floor(pressure / 4)),
    stallDelayMs: Math.max(680, base.stallDelay - pressure * 40),
    stallMaxRate: Math.min(4.2, base.stallMax + pressure * 0.08),
    memorizeMs: base.memorize,
  };
}

function pickLine(
  rng: Rng,
  kind: Kind,
  fuseMs: number,
  used: Set<string>,
) {
  const pool = poolFor(kind);
  const budget = Math.max(24, (fuseMs / 1000) * 4.3);
  const fresh = pool.filter((line) => !used.has(line.text));
  const bag = fresh.length > 0 ? fresh : pool;
  const fit = bag.filter((line) => line.text.length <= budget);
  const choice = pick(rng, fit.length > 0 ? fit : [...bag].sort((a, b) => a.text.length - b.text.length).slice(0, 2));
  used.add(choice.text);
  return choice;
}

function pickPlate(rng: Rng, fuseMs: number, used: Set<string>): PlateLine {
  const budget = Math.max(24, (fuseMs / 1000) * 4.3);
  const fresh = PLATES.filter((plate) => !used.has(plate.before + plate.truth + plate.after));
  const bag = fresh.length > 0 ? fresh : PLATES;
  const withLen = bag.map((plate) => ({
    plate,
    text: plate.before + plate.truth + plate.after,
  }));
  const fit = withLen.filter((item) => item.text.length <= budget);
  const choice = pick(rng, fit.length > 0 ? fit : withLen.slice(0, 2));
  used.add(choice.text);
  return choice.plate;
}

export function overtimeKind(wave: number): Kind {
  if (wave > 0 && wave % 6 === 5) return "absolute";
  return CYCLE[wave % CYCLE.length]!;
}

export function buildModule(input: {
  kind: Kind;
  rng: Rng;
  wave: number;
  index: number;
  used: Set<string>;
  overtime: boolean;
}): ModuleSpec {
  const tune = scaled(input.kind, input.wave);
  const kicker = input.overtime
    ? `Wave ${String(input.index + 1).padStart(2, "0")}`
    : `Module ${String(input.index + 1).padStart(2, "0")}`;

  if (input.kind === "source") {
    const plate = pickPlate(input.rng, tune.fuseMs, input.used);
    const target = plate.before + plate.truth + plate.after;
    return {
      uid: `source-${input.index}-${plate.source}`,
      kind: "source",
      title: KIND_TITLE.source,
      kicker,
      instruction: instructionFor("source", input.overtime),
      target,
      source: plate.source,
      glass: target,
      plate: {
        before: plate.before,
        lie: plate.lie,
        truth: plate.truth,
        after: plate.after,
      },
      ...tune,
      fuseMs: floorFuse("source", target, tune.fuseMs),
      wordingStrike: true,
    };
  }

  const line = pickLine(input.rng, input.kind, tune.fuseMs, input.used);
  return {
    uid: `${input.kind}-${input.index}-${line.source}`,
    kind: input.kind,
    title: KIND_TITLE[input.kind],
    kicker,
    instruction: instructionFor(input.kind, input.overtime),
    target: line.text,
    source: line.source,
    glass: input.kind === "polarity" ? reverseGlass(line.text) : line.text,
    ...tune,
    fuseMs: floorFuse(input.kind, line.text, tune.fuseMs),
    wordingStrike: false,
  };
}

export function buildGauntlet(rng: Rng) {
  const kinds: Kind[] = [
    "clearance",
    "livewire",
    "blackout",
    "source",
    "polarity",
    "absolute",
  ];
  const used = new Set<string>();
  return kinds.map((kind, index) =>
    buildModule({ kind, rng, wave: 0, index, used, overtime: false }),
  );
}

export function buildOvertimeModule(index: number, rng: Rng) {
  const used = new Set<string>();
  return buildModule({
    kind: overtimeKind(index),
    rng,
    wave: index,
    index,
    used,
    overtime: true,
  });
}

export function createRun(mode: "gauntlet" | "overtime" | "daily", seed: number) {
  if (mode === "overtime") {
    return [buildOvertimeModule(0, mulberry32(seed))];
  }
  return buildGauntlet(mulberry32(seed));
}
