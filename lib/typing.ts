export type LieCheck = { at: number; ch: string };

export type TypingEvent =
  | { type: "noop" }
  | { type: "accept"; typed: string; added: number }
  | { type: "delete"; typed: string }
  | { type: "reject"; wordingFault: boolean };

export function reconcile(
  typed: string,
  raw: string,
  target: string,
  lie?: LieCheck,
): TypingEvent {
  const next = raw.replace(/\r?\n/g, "");
  if (next === typed) return { type: "noop" };

  if (
    next.length < typed.length &&
    typed.startsWith(next) &&
    target.startsWith(next)
  ) {
    return { type: "delete", typed: next };
  }

  if (
    next.length > typed.length &&
    next.startsWith(typed) &&
    target.startsWith(next)
  ) {
    return { type: "accept", typed: next, added: next.length - typed.length };
  }

  const attempted = next[typed.length] ?? "";
  const expected = target[typed.length] ?? "";
  const wordingFault =
    !!lie && typed.length === lie.at && attempted === lie.ch && attempted !== expected;

  return { type: "reject", wordingFault };
}
