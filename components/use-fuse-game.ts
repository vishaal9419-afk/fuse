"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createDeskAudio, type DeskAudio } from "@/lib/audio";
import { createRun, type ModuleSpec } from "@/lib/modules";
import { dailySeed } from "@/lib/rng";
import {
  BENCH,
  gameReducer,
  type GameState,
  type Mode,
} from "@/lib/reducer";
import { reconcile } from "@/lib/typing";
import { readMuted, useMuted, writeMuted } from "@/lib/storage";

export type Snap = {
  fuseMs: number;
  elapsedMs: number;
  stallRate: number;
};

export type Shock = "idle" | "miss" | "strike" | "boom";

const STEADY_AT = 24;
const STEADY_REFUND_MS = 400;
let lastCue = "";

export function useFuseGame() {
  const [state, dispatch] = useReducer(gameReducer, BENCH);
  const [snap, setSnap] = useState<Snap>({ fuseMs: 0, elapsedMs: 0, stallRate: 1 });
  const [shock, setShock] = useState<Shock>("idle");
  const muted = useMuted();
  const [runId, setRunId] = useState(0);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const fuseRef = useRef(0);
  const elapsedRef = useRef(0);
  const clockOn = useRef(false);
  const lastInputRef = useRef(0);
  const comboRef = useRef(0);
  const endedRef = useRef(false);
  const audioRef = useRef<DeskAudio | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shockTimer = useRef(0);

  const audio = useCallback(() => {
    if (!audioRef.current) audioRef.current = createDeskAudio();
    audioRef.current.setMuted(muted);
    return audioRef.current;
  }, [muted]);

  const publish = useCallback((stallRate: number) => {
    setSnap({
      fuseMs: Math.max(0, fuseRef.current),
      elapsedMs: elapsedRef.current,
      stallRate,
    });
  }, []);

  const jolt = useCallback((next: Shock) => {
    setShock(next);
    window.clearTimeout(shockTimer.current);
    if (next === "idle" || next === "boom") return;
    shockTimer.current = window.setTimeout(() => setShock("idle"), next === "strike" ? 460 : 180);
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const toggleMute = useCallback(() => {
    writeMuted(!readMuted());
  }, []);

  const start = useCallback(
    (mode: Mode) => {
      const seed = mode === "daily" ? dailySeed() : (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
      const modules = createRun(mode, seed);
      endedRef.current = false;
      clockOn.current = false;
      elapsedRef.current = 0;
      comboRef.current = 0;
      fuseRef.current = modules[0]?.fuseMs ?? 0;
      lastInputRef.current = performance.now();
      publish(1);
      setRunId((value) => value + 1);
      audio().unlock();
      audio().arm();
      dispatch({ type: "start", mode, seed, modules });
    },
    [audio, publish],
  );

  const scrap = useCallback(() => {
    endedRef.current = true;
    dispatch({ type: "scrap" });
  }, []);

  const uid = state.phase === "live" ? state.modules[state.index]?.uid : null;

  useEffect(() => {
    if (state.phase !== "live" || !uid) return;
    const spec = state.modules[state.index];
    if (!spec) return;
    endedRef.current = false;
    fuseRef.current = spec.fuseMs;
    lastInputRef.current = performance.now();
    let last = performance.now();
    let lastSec = -1;
    let carry = 0;
    let frame = 0;

    const loop = (now: number) => {
      if (endedRef.current) return;
      const dt = Math.min(64, now - last);
      last = now;
      const idle = now - lastInputRef.current;
      let rate = 1;
      if (idle > spec.stallDelayMs) {
        const t = (idle - spec.stallDelayMs) / 1800;
        rate = Math.min(spec.stallMaxRate, 1 + t * (spec.stallMaxRate - 1));
      }
      fuseRef.current -= dt * rate;
      if (clockOn.current) elapsedRef.current += dt;

      if (fuseRef.current <= 10_000) {
        const sec = Math.ceil(Math.max(0, fuseRef.current) / 1000);
          if (sec !== lastSec && sec > 0 && sec <= 10) {
            lastSec = sec;
            audioRef.current?.tick(sec <= 5);
          }
      } else {
        lastSec = -1;
      }

      if (fuseRef.current <= 0) {
        fuseRef.current = 0;
        endedRef.current = true;
        publish(rate);
        setShock("boom");
        dispatch({ type: "detonate", hot: rate > 1.2 });
        return;
      }

      carry += dt;
      if (carry > 48) {
        carry = 0;
        publish(rate);
      }
      frame = requestAnimationFrame(loop);
    };

    publish(1);
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [publish, state.index, state.modules, state.phase, uid]);

  useEffect(() => {
    if (state.phase !== "memorize") return;
    const spec = state.modules[state.index];
    if (!spec) return;
    fuseRef.current = spec.fuseMs;
    publish(1);
    const timer = window.setTimeout(() => dispatch({ type: "go-live" }), spec.memorizeMs);
    return () => window.clearTimeout(timer);
  }, [publish, state.index, state.modules, state.phase]);

  useEffect(() => {
    if (state.phase !== "safe") return;
    const timer = window.setTimeout(() => dispatch({ type: "advance" }), 860);
    return () => window.clearTimeout(timer);
  }, [state.index, state.phase]);

  useEffect(() => {
    if (!state.banner || state.phase !== "live") return;
    const timer = window.setTimeout(() => dispatch({ type: "clear-banner" }), 900);
    return () => window.clearTimeout(timer);
  }, [state.banner, state.phase]);

  useEffect(() => {
    if (state.phase !== "live") return;
    const input = inputRef.current;
    input?.focus();
  }, [state.phase, state.index]);

  useEffect(() => {
    if (state.phase !== "detonated" && state.phase !== "defused") return;
    const key = `${runId}:${state.phase}`;
    if (lastCue === key) return;
    lastCue = key;
    const desk = audio();
    if (state.phase === "detonated") desk.boom();
    else desk.defuse();
  }, [audio, runId, state.phase]);

  const onValue = useCallback(
    (raw: string) => {
      const current = stateRef.current;
      if (current.phase !== "live" || endedRef.current) return;
      const mod: ModuleSpec | undefined = current.modules[current.index];
      if (!mod) return;
      const plate = mod.plate;
      const lie =
        plate && plate.lie[0] !== plate.truth[0]
          ? { at: plate.before.length, ch: plate.lie[0]! }
          : undefined;
      const event = reconcile(current.typed, raw, mod.target, lie);

      if (event.type === "noop") return;

      if (event.type === "delete") {
        comboRef.current = 0;
        const removed = current.typed.length - event.typed.length;
        stateRef.current = {
          ...current,
          typed: event.typed,
          correctChars: Math.max(0, current.correctChars - removed),
          combo: 0,
        };
        dispatch({ type: "delete", typed: event.typed });
        return;
      }

      if (event.type === "accept") {
        clockOn.current = true;
        lastInputRef.current = performance.now();
        let steady = false;
        const nextCombo = comboRef.current + event.added;
        if (nextCombo >= STEADY_AT && fuseRef.current > 3000) {
          fuseRef.current += STEADY_REFUND_MS;
          comboRef.current = 0;
          steady = true;
          audio().steady();
        } else {
          comboRef.current = nextCombo;
        }
        const done = event.typed === mod.target;
        const near = done && fuseRef.current < 1600;
        const finished =
          done && current.mode !== "overtime" && current.index + 1 >= current.modules.length;
        if (done) {
          endedRef.current = true;
          if (!finished) audio().safe();
        } else if (!steady) {
          audio().key();
        }
        stateRef.current = {
          ...current,
          typed: event.typed,
          correctChars: current.correctChars + (event.typed.length - current.typed.length),
          combo: steady ? 0 : current.combo + event.added,
          phase: done ? (finished ? "defused" : "safe") : current.phase,
        };
        publish(1);
        dispatch({
          type: "accept",
          typed: event.typed,
          added: event.added,
          steady,
          near,
        });
        return;
      }

      clockOn.current = true;
      lastInputRef.current = performance.now();
      comboRef.current = 0;
      const cut = mod.errorCutMs + (event.wordingFault ? 700 : 0);
      fuseRef.current = Math.max(0, fuseRef.current - cut);
      const fatalFuse = fuseRef.current <= 0;
      const moduleErrors = current.moduleErrors + 1;
      const strike = event.wordingFault || moduleErrors % mod.errorsPerStrike === 0;
      const strikes = Math.min(3, current.strikes + (strike ? 1 : 0));
      const fatal = fatalFuse || strikes >= 3;
      if (fatal) endedRef.current = true;
      stateRef.current = {
        ...current,
        moduleErrors,
        errors: current.errors + 1,
        strikes,
        combo: 0,
        phase: fatal ? "detonated" : "live",
        cause: fatal ? (fatalFuse ? "fuse" : "strikes") : current.cause,
      };
      if (strike || fatal) {
        audio().strike();
        jolt(fatal ? "boom" : "strike");
      } else {
        audio().miss();
        jolt("miss");
      }
      publish(1);
      dispatch({
        type: "error",
        wordingFault: event.wordingFault,
        fatalFuse,
        hot: false,
      });
    },
    [audio, jolt, publish],
  );

  return {
    state,
    snap,
    shock,
    muted,
    inputRef,
    runId,
    start,
    scrap,
    toggleMute,
    onValue,
  };
}

export type { GameState };
