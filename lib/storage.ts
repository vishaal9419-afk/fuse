import { useSyncExternalStore } from "react";
import { dateKey } from "./rng";

export type Records = {
  gauntletTrue: number;
  gauntletWording: number;
  overtimeWaves: number;
  dailyKey: string;
  dailyTrue: number;
  defuses: number;
  detonations: number;
};

export const EMPTY_RECORDS: Records = {
  gauntletTrue: 0,
  gauntletWording: 0,
  overtimeWaves: 0,
  dailyKey: "",
  dailyTrue: 0,
  defuses: 0,
  detonations: 0,
};

const KEY = "fuse.records.v1";
const MUTE_KEY = "fuse.muted.v1";

export function loadRecords(): Records {
  if (typeof window === "undefined") return EMPTY_RECORDS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_RECORDS;
    const parsed = JSON.parse(raw) as Partial<Records>;
    return { ...EMPTY_RECORDS, ...parsed };
  } catch {
    return EMPTY_RECORDS;
  }
}

export function storeRecords(records: Records) {
  window.localStorage.setItem(KEY, JSON.stringify(records));
}

export function loadMuted() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function storeMuted(muted: boolean) {
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

const recordListeners = new Set<() => void>();
let recordsSnapshot: Records = EMPTY_RECORDS;
let recordsHydrated = false;

function emitRecords() {
  recordListeners.forEach((listener) => listener());
}

export function readRecords() {
  if (!recordsHydrated && typeof window !== "undefined") {
    recordsSnapshot = loadRecords();
    recordsHydrated = true;
  }
  return recordsSnapshot;
}

export function writeRecords(next: Records) {
  recordsSnapshot = next;
  recordsHydrated = true;
  try {
    storeRecords(next);
  } catch {
    /* storage can be blocked */
  }
  emitRecords();
}

function subscribeRecords(listener: () => void) {
  recordListeners.add(listener);
  return () => recordListeners.delete(listener);
}

export function useRecords() {
  return useSyncExternalStore(subscribeRecords, readRecords, () => EMPTY_RECORDS);
}

const muteListeners = new Set<() => void>();
let mutedSnapshot = false;
let mutedHydrated = false;

function emitMuted() {
  muteListeners.forEach((listener) => listener());
}

export function readMuted() {
  if (!mutedHydrated && typeof window !== "undefined") {
    mutedSnapshot = loadMuted();
    mutedHydrated = true;
  }
  return mutedSnapshot;
}

export function writeMuted(muted: boolean) {
  mutedSnapshot = muted;
  mutedHydrated = true;
  try {
    storeMuted(muted);
  } catch {
    /* storage can be blocked */
  }
  emitMuted();
}

function subscribeMuted(listener: () => void) {
  muteListeners.add(listener);
  return () => muteListeners.delete(listener);
}

export function useMuted() {
  return useSyncExternalStore(subscribeMuted, readMuted, () => false);
}

let todaySnapshot = "";

function readToday() {
  if (!todaySnapshot && typeof window !== "undefined") todaySnapshot = dateKey();
  return todaySnapshot;
}

function subscribeToday() {
  return () => {};
}

export function useDeskDate() {
  return useSyncExternalStore(subscribeToday, readToday, () => "");
}

export function mergeRecord(
  records: Records,
  run: {
    mode: "gauntlet" | "overtime" | "daily";
    defused: boolean;
    trueWpm: number;
    accuracy: number;
    wavesCleared: number;
    today: string;
  },
): Records {
  const next = { ...records };
  if (run.defused) next.defuses += 1;
  else next.detonations += 1;

  if (run.mode === "overtime") {
    next.overtimeWaves = Math.max(next.overtimeWaves, run.wavesCleared);
  }

  if ((run.mode === "gauntlet" || run.mode === "daily") && run.defused) {
    if (run.trueWpm > next.gauntletTrue) {
      next.gauntletTrue = run.trueWpm;
      next.gauntletWording = run.accuracy;
    }
  }

  if (run.mode === "daily" && run.defused) {
    const today = run.today || dateKey();
    if (next.dailyKey !== today || run.trueWpm > next.dailyTrue) {
      next.dailyKey = today;
      next.dailyTrue = run.trueWpm;
    }
  }

  return next;
}
