"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { useFuseGame } from "@/components/use-fuse-game";
import { type ModuleSpec } from "@/lib/modules";
import { dateKey, formatDeskDate } from "@/lib/rng";
import type { LogItem, Mode } from "@/lib/reducer";
import { formatPct, formatWpm, rankFor, scoreRun } from "@/lib/scoring";
import { mergeRecord, readRecords, useDeskDate, useRecords, writeRecords } from "@/lib/storage";
import { cn } from "@/lib/utils";

let lastSave = "";

export function FuseApp() {
  const game = useFuseGame();
  const { state, snap } = game;
  const records = useRecords();
  const today = useDeskDate();
  const [copied, setCopied] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.phase !== "defused" && state.phase !== "detonated") return;
    const key = `${game.runId}:${state.phase}`;
    if (lastSave === key) return;
    lastSave = key;
    const score = scoreRun(state.correctChars, state.errors, snap.elapsedMs);
    writeRecords(
      mergeRecord(readRecords(), {
        mode: state.mode,
        defused: state.phase === "defused",
        trueWpm: score.trueWpm,
        accuracy: score.accuracy,
        wavesCleared: state.log.filter((item) => item.cleared).length,
        today: today || dateKey(),
      }),
    );
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [
    game.runId,
    snap.elapsedMs,
    state.correctChars,
    state.errors,
    state.log,
    state.mode,
    state.phase,
    today,
  ]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && state.phase !== "bench") {
        event.preventDefault();
        game.scrap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, state.phase]);

  const score = scoreRun(state.correctChars, state.errors, snap.elapsedMs);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-5 pb-16">
      {state.phase === "bench" ? (
        <Bench
          records={records}
          today={today}
          muted={game.muted}
          onMute={game.toggleMute}
          onStart={game.start}
        />
      ) : (
        <>
          <Device
            mode={state.mode}
            module={state.modules[state.index]}
            index={state.index}
            total={state.modules.length}
            phase={state.phase}
            typed={state.typed}
            strikes={state.strikes}
            moduleErrors={state.moduleErrors}
            banner={state.banner}
            fuseMs={snap.fuseMs}
            stallRate={snap.stallRate}
            score={score}
            elapsedMs={snap.elapsedMs}
            errors={state.errors}
            correctChars={state.correctChars}
            shock={game.shock}
            muted={game.muted}
            inputRef={game.inputRef}
            onMute={game.toggleMute}
            onScrap={game.scrap}
            onValue={game.onValue}
          />
          {(state.phase === "defused" || state.phase === "detonated") && (
            <div ref={endRef}>
              <Debrief
                phase={state.phase === "defused" ? "defused" : "detonated"}
                mode={state.mode}
                cause={state.cause}
                hot={state.hot}
                typed={state.typed}
                strikes={state.strikes}
                nearMisses={state.nearMisses}
                log={state.log}
                score={score}
                copied={copied}
                onCopy={async () => {
                  const text = slip({
                    phase: state.phase === "defused" ? "defused" : "detonated",
                    mode: state.mode,
                    cause: state.cause,
                    hot: state.hot,
                    strikes: state.strikes,
                    waves: state.log.filter((item) => item.cleared).length,
                    score,
                  });
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                onAgain={() => {
                  setCopied(false);
                  game.start(state.mode);
                }}
                onOvertime={() => {
                  setCopied(false);
                  game.start("overtime");
                }}
                onBench={() => {
                  setCopied(false);
                  game.scrap();
                }}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}

function Bench({
  records,
  today,
  muted,
  onMute,
  onStart,
}: {
  records: ReturnType<typeof useRecords>;
  today: string;
  muted: boolean;
  onMute: () => void;
  onStart: (mode: Mode) => void;
}) {
  const dailyBest =
    today && records.dailyKey === today && records.dailyTrue > 0
      ? `${Math.round(records.dailyTrue)} true`
      : "—";

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mark />
          <p className="text-base font-medium text-[#f3ead7]">Fuse</p>
        </div>
        <MuteButton muted={muted} onMute={onMute} />
      </div>

      <div className="mt-8 flex flex-col items-center text-center">
        <div className="fuse-ring grid size-48 place-items-center rounded-full">
          <div>
            <p className="font-mono text-6xl leading-none tabular-nums text-[#f3ead7]">34</p>
            <p className="mt-1 text-[11px] font-semibold tracking-[0.22em] text-[#ffb000]">ARMED</p>
          </div>
        </div>
        <h1 className="mt-7 font-serif text-4xl leading-none italic text-[#f3ead7]">Type before it blows.</h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#cfc6b8]">
          The sentence has to be exact. A miss cuts your score. Stop typing and the fuse runs.
        </p>
      </div>

      <div className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/4">
        <ModeRow
          title="Gauntlet"
          copy="Six rounds. Three strikes."
          stat={records.gauntletTrue > 0 ? `${Math.round(records.gauntletTrue)} best` : "New"}
          onClick={() => onStart("gauntlet")}
        />
        <ModeRow
          title="Overtime"
          copy="The fuse gets shorter every line."
          stat={records.overtimeWaves > 0 ? `${records.overtimeWaves} waves` : "New"}
          onClick={() => onStart("overtime")}
        />
        <ModeRow
          title="Daily"
          copy={today ? formatDeskDate(new Date(`${today}T12:00:00`)) : "Same bomb for everyone today."}
          stat={dailyBest === "—" ? "New" : dailyBest}
          last
          onClick={() => onStart("daily")}
        />
      </div>
    </div>
  );
}

function ModeRow({
  title,
  copy,
  stat,
  last = false,
  onClick,
}: {
  title: string;
  copy: string;
  stat: string;
  last?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-white/6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ffb000]",
        !last && "border-b border-white/8",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-medium text-[#f3ead7]">{title}</span>
        <span className="mt-0.5 block text-sm text-[#b7ad9f]">{copy}</span>
      </span>
      <span className="text-sm text-[#ffb000]">{stat}</span>
      <span aria-hidden className="text-lg text-[#6d6458]">
        ›
      </span>
    </button>
  );
}

function Device({
  mode,
  module,
  index,
  total,
  phase,
  typed,
  strikes,
  moduleErrors,
  banner,
  fuseMs,
  stallRate,
  score,
  elapsedMs,
  errors,
  correctChars,
  shock,
  muted,
  inputRef,
  onMute,
  onScrap,
  onValue,
}: {
  mode: Mode;
  module: ModuleSpec | undefined;
  index: number;
  total: number;
  phase: string;
  typed: string;
  strikes: number;
  moduleErrors: number;
  banner: string | null;
  fuseMs: number;
  stallRate: number;
  score: ReturnType<typeof scoreRun>;
  elapsedMs: number;
  errors: number;
  correctChars: number;
  shock: string;
  muted: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onMute: () => void;
  onScrap: () => void;
  onValue: (value: string) => void;
}) {
  if (!module) return null;
  const ratio = Math.max(0, Math.min(1, fuseMs / module.fuseMs));
  const critical = phase === "live" && fuseMs < 5000;
  const hot = phase === "live" && stallRate > 1.15;
  const haveScore = correctChars + errors > 0 && elapsedMs > 400;
  const compromised = haveScore && score.compromisedBy >= 1;
  const guided = module.kind === "clearance" || module.kind === "livewire" || module.kind === "absolute";

  return (
    <section
      className={cn(
        "device relative flex flex-col rounded-[28px] p-3 sm:p-4",
        phase !== "defused" && phase !== "detonated" && "flex-1",
        shock === "miss" && "shake",
        shock === "strike" && "strike-shake",
        phase === "detonated" && "opacity-90",
      )}
      onMouseDown={(event) => {
        if (phase !== "live" && phase !== "memorize" && phase !== "safe") return;
        const target = event.target as HTMLElement;
        if (target.closest("button")) return;
        event.preventDefault();
        inputRef.current?.focus();
      }}
    >
      {shock === "boom" && <div className="wash pointer-events-none absolute inset-0 z-20 rounded-[28px]" />}
      <div className="mb-3 flex items-center justify-between gap-3 px-2 pt-1">
        <div>
          <p className="text-base font-medium leading-none">
            {mode === "gauntlet" ? "Gauntlet" : mode === "overtime" ? "Overtime" : "Daily"}
          </p>
          <p className="mt-1 text-xs text-[#b7ad9f]">
            {mode === "overtime" ? `Wave ${index + 1}` : `Round ${index + 1} of ${total}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" aria-label={`${strikes} of 3 strikes`}>
            {[0, 1, 2].map((lamp) => (
              <span key={lamp} className={cn("lamp", lamp < strikes && "lamp-on")} />
            ))}
          </div>
          <MuteButton muted={muted} onMute={onMute} />
        </div>
      </div>

      <div className="rounded-2xl bg-black/35 px-3 py-3">
        <div className="flex items-end justify-between gap-3">
          <p className={cn("font-mono text-5xl leading-none tabular-nums", critical ? "text-[#ff3b2f]" : "text-[#f3ead7]")}>
            {formatFuse(fuseMs)}
          </p>
          <p className={cn("pb-1 text-xs font-medium", hot ? "text-[#ff7a18]" : "text-[#9a9084]")}>
            {hot ? "Unanswered" : phase === "memorize" ? "Memorize" : critical ? "Critical" : "Fuse"}
          </p>
        </div>
        <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-black/50">
          <div
            className={cn("h-full rounded-full", critical ? "bg-[#ff3b2f]" : "bg-[#ffb000]")}
            style={{ width: `${ratio * 100}%` }}
          />
          <span
            className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_#ffb000]"
            style={{ left: `calc(${ratio * 100}% - 6px)` }}
          />
        </div>
      </div>

      <div className="screen mt-3 rounded-2xl px-4 py-4 sm:px-5">
        <div>
          <p className="text-sm font-medium text-[#ffb000]">{module.title}</p>
          <p className="mt-1 text-sm leading-snug text-[#d9d0c3]">{module.instruction}</p>
        </div>

        {phase === "memorize" && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="mem-bar" style={{ animationDuration: `${module.memorizeMs}ms` }} />
          </div>
        )}

        <div className="relative mt-4 min-h-24">
          <Glass module={module} typed={typed} hidden={phase === "live" && module.kind === "blackout"} />
          {!guided && (
            <div className="mt-4">
              <Lane target={module.target} typed={typed} guided={false} />
            </div>
          )}
          {/* Stays mounted between rounds so the phone keyboard does not close. */}
          {(phase === "live" || phase === "memorize" || phase === "safe") && (
            <input
              ref={inputRef}
              value={typed}
              aria-label={module.instruction}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => onValue(event.target.value)}
              onPaste={(event) => event.preventDefault()}
              onDrop={(event) => event.preventDefault()}
              className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
              style={{ fontSize: 16 }}
            />
          )}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-[#d6ff4a]"
            style={{ width: `${(typed.length / module.target.length) * 100}%` }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[#9a9084]">
          {module.errorCutMs > 0
            ? `A wrong letter cuts ${(module.errorCutMs / 1000).toFixed(1)} seconds.`
            : "A wrong letter stays on your score."}
          {module.wordingStrike ? " The crossed-out word is a lie." : ""}
          {moduleErrors > 0 ? ` ${moduleErrors} miss${moduleErrors === 1 ? "" : "es"} this round.` : ""}
        </p>
        {banner && phase !== "detonated" && phase !== "defused" && (
          <p className="mt-3 text-sm font-medium text-[#ffb000]" aria-live="polite">
            {banner}
          </p>
        )}
      </div>

      {haveScore ? (
        <div className="mt-3 grid grid-cols-3 gap-2 px-1">
          <Meter
            label={compromised ? "Cut" : "Speed"}
            value={formatWpm(score.trueWpm)}
            hint={compromised ? `${Math.round(score.compromisedBy)} below raw` : "exact line"}
            hot={compromised}
          />
          <Meter label="Raw" value={formatWpm(score.rawWpm)} hint="before misses" />
          <Meter
            label="Exact"
            value={formatPct(score.accuracy)}
            hint={errors > 0 ? `${errors} miss${errors === 1 ? "" : "es"}` : "clean"}
          />
        </div>
      ) : typed.length === 0 ? (
        <p className="mt-3 px-2 text-sm text-[#b7ad9f]">
          {hot ? "The fuse is heating up. Keep typing." : "Tap the sentence and start typing."}
        </p>
      ) : null}

      {compromised && (
        <div className="pointer-events-none absolute top-16 right-6 hidden sm:block">
          <span className="stamp">COMPROMISED</span>
        </div>
      )}

      <div className="mt-auto flex justify-end px-1 pt-3 pb-1">
        <Button variant="ghost" size="default" onClick={onScrap}>
          Quit
        </Button>
      </div>
    </section>
  );
}

function Glass({
  module,
  typed,
  hidden,
}: {
  module: ModuleSpec;
  typed: string;
  hidden: boolean;
}) {
  if (hidden) {
    return (
      <div>
        <p className="text-sm font-medium text-[#ffb000]">Glass is dark</p>
        <p className="mt-2 text-2xl text-[#f3ead7]">{module.target.length} characters. From memory.</p>
      </div>
    );
  }

  if (module.kind === "polarity") {
    return (
      <div>
        <p className="text-sm font-medium text-[#ffb000]">Read it forward</p>
        <p className="mt-2 font-serif text-[1.65rem] leading-snug whitespace-pre-wrap text-[#f3ead7]">
          {module.glass}
        </p>
      </div>
    );
  }

  if (module.plate) {
    const plate = module.plate;
    const shown = plate.before + plate.lie + plate.after;
    const lieAt = plate.before.length;
    return (
      <div>
        <p className="font-serif text-[1.55rem] leading-relaxed whitespace-pre-wrap text-[#f3ead7]">
          {[...shown].map((ch, i) => {
            const lie = i >= lieAt && i < lieAt + plate.lie.length;
            return (
              <span key={i} className={cn(lie && "text-[#ff5a45] line-through decoration-2")}>
                {ch}
              </span>
            );
          })}
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d6ff4a] px-3 py-1.5 text-[#16190a]">
          <span className="text-xs font-medium">Type</span>
          <strong className="text-base">{plate.truth}</strong>
        </div>
      </div>
    );
  }

  return (
    <p className="font-serif text-[1.65rem] leading-relaxed whitespace-pre-wrap">
      {[...module.target].map((ch, i) => {
        const mark = i < typed.length ? "done" : i === typed.length ? "next" : "wait";
        return (
          <span
            key={i}
            className={cn(
              mark === "done" && "text-white",
              mark === "wait" && "text-[#b7ad9f]",
              mark === "next" && "rounded-sm bg-[#ffb000] text-[#1a1204]",
            )}
          >
            {ch}
          </span>
        );
      })}
    </p>
  );
}

function Lane({
  target,
  typed,
  guided,
}: {
  target: string;
  typed: string;
  guided: boolean;
}) {
  if (guided) {
    return (
      <p className="min-h-10 font-mono text-xl whitespace-pre-wrap text-[#f3ead7]">
        <span>{typed}</span>
        <span className="caret-block" aria-hidden />
      </p>
    );
  }
  return (
    <p className="min-h-10 font-mono text-xl tracking-wide whitespace-pre-wrap text-[#f3ead7]">
      {[...target].map((ch, i) => {
        if (i < typed.length) return <span key={i}>{typed[i]}</span>;
        if (i === typed.length) {
          return (
            <span key={i} className="caret-block">
              {ch === " " ? " " : "\u00a0"}
            </span>
          );
        }
        return (
          <span key={i} className="text-[#3c342c]">
            {ch === " " ? " " : "·"}
          </span>
        );
      })}
    </p>
  );
}

function Meter({
  label,
  value,
  hint,
  hot = false,
}: {
  label: string;
  value: string;
  hint: string;
  hot?: boolean;
}) {
  return (
    <div className="rounded-xl bg-black/25 px-3 py-2">
      <p className={cn("text-xs", hot ? "text-[#ff7a18]" : "text-[#9a9084]")}>{label}</p>
      <p className={cn("mt-1 font-mono text-2xl tabular-nums", hot ? "text-[#ff7a18]" : "text-[#f3ead7]")}>{value}</p>
      <p className="text-[11px] text-[#9a9084]">{hint}</p>
    </div>
  );
}

function Debrief({
  phase,
  mode,
  cause,
  hot,
  typed,
  strikes,
  nearMisses,
  log,
  score,
  copied,
  onCopy,
  onAgain,
  onOvertime,
  onBench,
}: {
  phase: "defused" | "detonated";
  mode: Mode;
  cause: "fuse" | "strikes" | null;
  hot: boolean;
  typed: string;
  strikes: number;
  nearMisses: number;
  log: LogItem[];
  score: ReturnType<typeof scoreRun>;
  copied: boolean;
  onCopy: () => void;
  onAgain: () => void;
  onOvertime: () => void;
  onBench: () => void;
}) {
  const safe = phase === "defused";
  const waves = log.filter((item) => item.cleared).length;
  const rank = rankFor({
    mode,
    defused: safe,
    trueWpm: score.trueWpm,
    wavesCleared: waves,
  });
  const cold = score.rawWpm === 0 && score.accuracy === 1;

  return (
    <section className="mt-6 rounded-[28px] border border-white/10 bg-[#181410] px-5 py-6 sm:px-7">
      <p className="text-sm font-medium text-[#ffb000]">{safe ? "Defused" : "Detonated"}</p>
      <h2 className="mt-2 font-serif text-5xl italic leading-none sm:text-6xl">
        {safe ? "Device safe." : "Detonated."}
      </h2>
      <p className="mt-3 max-w-xl text-[#d9d0c3]">
        {safe
          ? score.compromisedBy >= 1
            ? `You made it. The wording still compromised the speed by ${Math.round(score.compromisedBy)}.`
            : "Clean hands. The speed stands."
          : causeCopy(cause, hot)}
      </p>
      <p className="mt-4 font-serif text-3xl italic text-[#ffb000]">{rank}</p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat k="True" v={cold ? "—" : formatWpm(score.trueWpm)} />
        <Stat k="Raw" v={cold ? "—" : formatWpm(score.rawWpm)} />
        <Stat k="Wording" v={cold ? "—" : formatPct(score.accuracy)} />
        <Stat k={mode === "overtime" ? "Waves" : "Strikes"} v={mode === "overtime" ? String(waves) : `${strikes}/3`} />
      </dl>
      {nearMisses > 0 && (
        <p className="mt-3 text-sm text-[#d9d0c3]">
          {nearMisses} module{nearMisses === 1 ? "" : "s"} finished with the fuse under two seconds.
        </p>
      )}

      <h3 className="mt-8 text-sm font-medium text-[#f3ead7]">Lines</h3>
      <ul className="mt-3 divide-y divide-white/8 border-y border-white/8">
        {log.map((item) => (
          <li key={item.uid} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-[#ffb000]">{item.title}</span>
              <span className={cn("text-xs", item.cleared ? "text-[#d6ff4a]" : "text-[#ff5a45]")}>
                {item.cleared ? "CLEAR" : "FAILED"}
              </span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[#f3ead7]">
              {item.cleared ? (
                item.target
              ) : (
                <>
                  <span>{typed}</span>
                  <span className="text-[#6d6458]">{item.target.slice(typed.length)}</span>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button onClick={onAgain} size="lg">
          Run it back
        </Button>
        {safe && mode !== "overtime" && (
          <Button onClick={onOvertime} variant="danger" size="lg">
            Keep going
          </Button>
        )}
        <Button onClick={onCopy} variant="line" size="lg">
          {copied ? "Copied" : "Copy result"}
        </Button>
        <Button onClick={onBench} variant="ghost" size="lg">
          Home
        </Button>
      </div>
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-[#9a9084]">{k}</dt>
      <dd className="font-mono text-2xl tabular-nums">{v}</dd>
    </div>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <circle cx="16" cy="20" r="7" fill="#ffb000" />
      <path d="M16 13c1.2-3 4-4 7-7" fill="none" stroke="#ffb000" strokeWidth="2" strokeLinecap="round" />
      <circle cx="23.5" cy="5.5" r="1.4" fill="#ff3b2f" />
    </svg>
  );
}

function MuteButton({ muted, onMute }: { muted: boolean; onMute: () => void }) {
  return (
    <Button variant="line" size="icon" onClick={onMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"}>
      {muted ? (
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M4 10v4h3l4 3V7L7 10H4z" />
          <path d="M16 9l5 6M21 9l-5 6" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M4 10v4h3l4 3V7L7 10H4z" />
          <path d="M16 9.5a3.5 3.5 0 010 5" strokeLinecap="round" />
          <path d="M18.5 7a6.5 6.5 0 010 10" strokeLinecap="round" />
        </svg>
      )}
    </Button>
  );
}

function formatFuse(ms: number) {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds >= 10) return String(Math.ceil(seconds));
  return seconds.toFixed(1);
}

function causeCopy(cause: "fuse" | "strikes" | null, hot: boolean) {
  if (cause === "strikes") return "Three strikes. The wording gave out.";
  if (hot) return "Unanswered. The fuse ran hot while the line waited.";
  return "The fuse won.";
}

function slip(input: {
  phase: "defused" | "detonated";
  mode: Mode;
  cause: "fuse" | "strikes" | null;
  hot: boolean;
  strikes: number;
  waves: number;
  score: ReturnType<typeof scoreRun>;
}) {
  const headline = input.phase === "defused" ? "DEVICE SAFE" : "DETONATED";
  const cold = input.score.rawWpm === 0 && input.score.accuracy === 1;
  const note =
    input.phase === "defused"
      ? input.score.compromisedBy >= 1
        ? `Wording compromised the speed by ${Math.round(input.score.compromisedBy)}.`
        : "The speed stands."
      : causeCopy(input.cause, input.hot);
  return [
    `FUSE · ${headline}`,
    input.mode.toUpperCase(),
    `TRUE ${cold ? "—" : formatWpm(input.score.trueWpm)}   RAW ${cold ? "—" : formatWpm(input.score.rawWpm)}   WORDING ${cold ? "—" : formatPct(input.score.accuracy)}`,
    note,
    input.mode === "overtime"
      ? `${input.waves} waves · ${input.strikes} strikes`
      : `${input.waves} modules · ${input.strikes} strikes`,
  ].join("\n");
}
