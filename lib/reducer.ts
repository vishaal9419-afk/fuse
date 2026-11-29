import { buildOvertimeModule, type ModuleSpec } from "./modules";
import { mulberry32 } from "./rng";

export type Mode = "gauntlet" | "overtime" | "daily";
export type Phase = "bench" | "memorize" | "live" | "safe" | "detonated" | "defused";
export type Cause = "fuse" | "strikes";

export type LogItem = {
  uid: string;
  title: string;
  source: string;
  target: string;
  errors: number;
  cleared: boolean;
};

export type GameState = {
  phase: Phase;
  mode: Mode;
  seed: number;
  modules: ModuleSpec[];
  index: number;
  typed: string;
  moduleErrors: number;
  strikes: number;
  correctChars: number;
  errors: number;
  cause: Cause | null;
  hot: boolean;
  nearMisses: number;
  lastNear: boolean;
  banner: string | null;
  log: LogItem[];
  combo: number;
};

export type Action =
  | { type: "start"; mode: Mode; seed: number; modules: ModuleSpec[] }
  | { type: "go-live" }
  | { type: "accept"; typed: string; added: number; steady: boolean; near: boolean }
  | { type: "delete"; typed: string }
  | { type: "error"; wordingFault: boolean; fatalFuse: boolean; hot: boolean }
  | { type: "detonate"; hot: boolean }
  | { type: "advance" }
  | { type: "clear-banner" }
  | { type: "scrap" };

export const BENCH: GameState = {
  phase: "bench",
  mode: "gauntlet",
  seed: 1,
  modules: [],
  index: 0,
  typed: "",
  moduleErrors: 0,
  strikes: 0,
  correctChars: 0,
  errors: 0,
  cause: null,
  hot: false,
  nearMisses: 0,
  lastNear: false,
  banner: null,
  log: [],
  combo: 0,
};

function current(state: GameState) {
  return state.modules[state.index];
}

function failLog(state: GameState, errors = state.moduleErrors): LogItem[] {
  const mod = current(state);
  if (!mod) return state.log;
  if (state.log.some((item) => item.uid === mod.uid)) return state.log;
  return [
    ...state.log,
    {
      uid: mod.uid,
      title: mod.title,
      source: mod.source,
      target: mod.target,
      errors,
      cleared: false,
    },
  ];
}

function openingPhase(modules: ModuleSpec[]): Phase {
  return modules[0]?.memorizeMs ? "memorize" : "live";
}

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "start":
      return {
        ...BENCH,
        phase: openingPhase(action.modules),
        mode: action.mode,
        seed: action.seed,
        modules: action.modules,
      };
    case "scrap":
      return { ...state, phase: "bench", banner: null };
    case "go-live":
      if (state.phase !== "memorize") return state;
      return { ...state, phase: "live", banner: null };
    case "clear-banner":
      if (state.phase === "safe" || state.phase === "defused" || state.phase === "detonated") {
        return state;
      }
      return { ...state, banner: null };
    case "delete": {
      if (state.phase !== "live") return state;
      const removed = state.typed.length - action.typed.length;
      return {
        ...state,
        typed: action.typed,
        correctChars: Math.max(0, state.correctChars - removed),
        combo: 0,
      };
    }
    case "accept": {
      if (state.phase !== "live") return state;
      const mod = current(state);
      if (!mod || action.added <= 0) return state;
      const typed = action.typed.slice(0, mod.target.length);
      const correctChars = state.correctChars + (typed.length - state.typed.length);
      const combo = action.steady ? 0 : state.combo + action.added;
      if (typed !== mod.target) {
        return {
          ...state,
          typed,
          correctChars,
          combo,
          banner: action.steady ? "Steady. +0.4s" : state.banner,
        };
      }
      const log = [
        ...state.log,
        {
          uid: mod.uid,
          title: mod.title,
          source: mod.source,
          target: mod.target,
          errors: state.moduleErrors,
          cleared: true,
        },
      ];
      const finished = state.mode !== "overtime" && state.index + 1 >= state.modules.length;
      return {
        ...state,
        typed,
        correctChars,
        combo,
        log,
        lastNear: action.near,
        nearMisses: state.nearMisses + (action.near ? 1 : 0),
        banner: finished ? null : action.near ? "That was close" : "Round clear",
        phase: finished ? "defused" : "safe",
      };
    }
    case "error": {
      if (state.phase !== "live") return state;
      const mod = current(state);
      if (!mod) return state;
      const moduleErrors = state.moduleErrors + 1;
      const errors = state.errors + 1;
      const strike =
        action.wordingFault || moduleErrors % mod.errorsPerStrike === 0;
      const strikes = Math.min(3, state.strikes + (strike ? 1 : 0));
      const fatal = action.fatalFuse || strikes >= 3;
      if (fatal) {
        return {
          ...state,
          moduleErrors,
          errors,
          strikes,
          combo: 0,
          hot: action.hot,
          cause: action.fatalFuse ? "fuse" : "strikes",
          phase: "detonated",
          banner: null,
          log: failLog({ ...state, moduleErrors }, moduleErrors),
        };
      }
      return {
        ...state,
        moduleErrors,
        errors,
        strikes,
        combo: 0,
        banner: strike
          ? action.wordingFault
            ? "That word is a lie"
            : `Strike ${strikes}`
          : state.banner,
      };
    }
    case "detonate": {
      if (state.phase === "detonated" || state.phase === "defused" || state.phase === "bench") {
        return state;
      }
      return {
        ...state,
        phase: "detonated",
        cause: "fuse",
        hot: action.hot,
        banner: null,
        log: failLog(state),
      };
    }
    case "advance": {
      if (state.phase !== "safe") return state;
      const index = state.index + 1;
      let modules = state.modules;
      if (state.mode === "overtime" && index >= modules.length) {
        const rng = mulberry32((state.seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
        modules = [...modules, buildOvertimeModule(index, rng)];
      }
      const mod = modules[index];
      if (!mod) return state;
      return {
        ...state,
        modules,
        index,
        typed: "",
        moduleErrors: 0,
        combo: 0,
        banner: null,
        phase: mod.memorizeMs > 0 ? "memorize" : "live",
      };
    }
    default:
      return state;
  }
}
