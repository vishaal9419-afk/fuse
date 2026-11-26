export type Score = {
  rawWpm: number;
  trueWpm: number;
  accuracy: number;
  compromisedBy: number;
};

/**
 * True speed is raw speed scaled by wording squared.
 * A clean line leaves speed intact. Misses compromise it.
 * 25 correct and 0 misses in 10s → 30 WPM either way.
 * 20 correct and 5 misses in 10s → raw 24, true 15.36.
 */
export function scoreRun(
  correctChars: number,
  errors: number,
  elapsedMs: number,
): Score {
  const minutes = Math.max(0, elapsedMs) / 60_000;
  const rawWpm = minutes > 0 ? correctChars / 5 / minutes : 0;
  const denom = correctChars + errors;
  const accuracy = denom === 0 ? 1 : correctChars / denom;
  const trueWpm = rawWpm * accuracy * accuracy;
  return {
    rawWpm,
    trueWpm,
    accuracy,
    compromisedBy: Math.max(0, rawWpm - trueWpm),
  };
}

export function formatWpm(wpm: number) {
  if (!Number.isFinite(wpm) || wpm <= 0) return "—";
  return String(Math.round(wpm));
}

export function formatPct(accuracy: number) {
  if (accuracy >= 1) return "100%";
  const rounded = Math.round(accuracy * 100);
  if (rounded >= 100) return `${(accuracy * 100).toFixed(1)}%`;
  return `${rounded}%`;
}

export function rankFor(input: {
  mode: "gauntlet" | "overtime" | "daily";
  defused: boolean;
  trueWpm: number;
  wavesCleared: number;
}) {
  if (input.mode === "overtime") {
    if (input.wavesCleared >= 12) return "Absolute";
    if (input.wavesCleared >= 8) return "Ghost";
    if (input.wavesCleared >= 5) return "Specialist";
    if (input.wavesCleared >= 3) return "Tech";
    return "Recruit";
  }
  if (!input.defused) {
    if (input.wavesCleared <= 1) return "Unarmed";
    if (input.wavesCleared <= 3) return "Scorched";
    return "Close";
  }
  if (input.trueWpm >= 110) return "Absolute";
  if (input.trueWpm >= 90) return "Ghost";
  if (input.trueWpm >= 70) return "Specialist";
  if (input.trueWpm >= 50) return "Tech";
  if (input.trueWpm >= 30) return "Steady";
  return "Shaky";
}
