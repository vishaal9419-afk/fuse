"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { useFuseGame } from "@/components/use-fuse-game";
import { ruleLine, type ModuleSpec } from "@/lib/modules";
import { dateKey, formatDeskDate, serialOf } from "@/lib/rng";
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
    <main className="mx-auto flex w-full max-w-3xl flex-col px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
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
            seed={state.seed}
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
    <div>
      <div className="flex items-start justify-between gap-4">
        <p className="text-xs font-medium tracking-[0.22em] text-[#ffb000]">ORDNANCE DESK</p>
        <MuteButton muted={muted} onMute={onMute} />
      </div>
      <h1 className="mt-3 font-serif text-7xl leading-none italic tracking-tight text-[#f3ead7] sm:text-8xl">
        Fuse
      </h1>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#d9d0c3] text-balance">
        A typing test with a detonator. Your speed only stands when the wording is right.
        Misses compromise the number. Silence heats the fuse.
      </p>

      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          ["01", "Type the wording exactly."],
          ["02", "Backspace fixes the line. It does not fix your speed."],
          ["03", "Stop answering and the fuse treats that as a choice."],
        ].map(([n, copy]) => (
          <li key={n} className="rounded-2xl border border-white/10 bg-white/3 px-4 py-3">
            <span className="font-mono text-xs text-[#ffb000]">{n}</span>
            <p className="mt-1 text-sm leading-snug text-[#f3ead7]">{copy}</p>
          </li>
        ))}
      </ol>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <ModeCard
          kicker="Six modules"
          title="Gauntlet"
          copy="Three strikes on the whole device. Clear every module and the charge goes quiet."
          stat={records.gauntletTrue > 0 ? `${Math.round(records.gauntletTrue)} best true` : "No defuse yet"}
          tone="amber"
          onClick={() => onStart("gauntlet")}
        />
        <ModeCard
          kicker="Until it wins"
          title="Overtime"
          copy="The fuse shrinks every wave. A clean line buys you the next one. It always ends."
          stat={records.overtimeWaves > 0 ? `${records.overtimeWaves} best waves` : "No record yet"}
          tone="danger"
          onClick={() => onStart("overtime")}
        />
      </div>

      <button
        type="button"
        onClick={() => onStart("daily")}
        className="mt-3 flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#f3ead7] px-5 py-4 text-left text-[#16130f] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb000] focus-visible:ring-offset-2 focus-visible:ring-offset-[#100e0c]"
      >
        <span>
          <span className="block text-xs font-medium tracking-[0.18em] text-[#8a5a12]">
            DAILY CHARGE{today ? ` · ${formatDeskDate(new Date(`${today}T12:00:00`))}` : ""}
          </span>
          <span className="mt-1 block font-serif text-3xl italic leading-none">Same bomb for everyone today.</span>
        </span>
        <span className="font-mono text-sm">{dailyBest}</span>
      </button>

      <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#9a9084]">
        True speed is raw speed times wording squared. A perfect line leaves the number
        alone. The fuse does not pause when you look away. Esc scraps the run.
      </p>
    </div>
  );
}

function ModeCard({
  kicker,
  title,
  copy,
  stat,
  tone,
  onClick,
}: {
  kicker: string;
  title: string;
  copy: string;
  stat: string;
  tone: "amber" | "danger";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-44 flex-col items-start rounded-2xl border px-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb000] focus-visible:ring-offset-2 focus-visible:ring-offset-[#100e0c]",
        tone === "amber"
          ? "border-[#ffb000]/40 bg-[#ffb000]/8 hover:bg-[#ffb000]/14"
          : "border-[#ff3b2f]/45 bg-[#ff3b2f]/8 hover:bg-[#ff3b2f]/14",
      )}
    >
      <span className="text-xs font-medium tracking-[0.18em] text-[#d9d0c3]">{kicker.toUpperCase()}</span>
      <span className="mt-2 font-serif text-4xl italic leading-none">{title}</span>
      <span className="mt-3 text-sm leading-relaxed text-[#d9d0c3]">{copy}</span>
      <span className="mt-auto pt-4 font-mono text-xs tracking-wide text-[#f3ead7]">{stat}</span>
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
  seed,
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
  seed: number;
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
  const ended = phase === "defused" || phase === "detonated";

  return (
    <section
      className={cn(
        "device relative rounded-[28px] p-3 sm:p-4",
        shock === "miss" && "shake",
        shock === "strike" && "strike-shake",
        phase === "detonated" && "opacity-90",
      )}
      onMouseDown={(event) => {
        if (phase !== "live") return;
        const target = event.target as HTMLElement;
        if (target.closest("button")) return;
        event.preventDefault();
        inputRef.current?.focus();
      }}
    >
      {shock === "boom" && <div className="wash pointer-events-none absolute inset-0 z-20 rounded-[28px]" />}
      <div className="mb-3 flex items-center justify-between gap-3 px-2 pt-1">
        <div>
          <p className="font-serif text-2xl italic leading-none">Fuse</p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#b7ad9f]">
            {serialOf(seed)} · {mode.toUpperCase()}
            {mode === "overtime" ? "" : ` · ${index + 1}/${total}`}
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
          <p className={cn("pb-1 text-xs font-medium tracking-[0.16em]", hot ? "text-[#ff7a18]" : "text-[#9a9084]")}>
            {hot ? "UNANSWERED" : phase === "memorize" ? "MEMORIZE" : critical ? "CRITICAL" : "FUSE"}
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
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#ffb000]">
              {module.kicker.toUpperCase()} · {module.title.toUpperCase()}
            </p>
            <p className="mt-1 text-sm text-[#d9d0c3]">{module.instruction}</p>
          </div>
          <p className="shrink-0 font-mono text-[10px] tracking-[0.14em] text-[#9a9084]">{module.source}</p>
        </div>

        {phase === "memorize" && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="mem-bar" style={{ animationDuration: `${module.memorizeMs}ms` }} />
          </div>
        )}

        <div className="mt-4 min-h-24">
          <Glass module={module} typed={typed} hidden={phase === "live" && module.kind === "blackout"} />
        </div>

        <div className="relative mt-4">
          <Lane target={module.target} typed={typed} guided={guided} />
          {phase === "live" && (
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
        <p className="mt-3 font-mono text-[10px] leading-relaxed tracking-[0.12em] text-[#9a9084]">
          {ruleLine(module)}
          {module.errorsPerStrike > 1 ? `  ·  ${moduleErrors}/${module.errorsPerStrike}` : ""}
        </p>
        {banner && phase !== "detonated" && phase !== "defused" && (
          <p className="mt-3 text-sm font-medium tracking-[0.14em] text-[#ffb000]" aria-live="polite">
            {banner}
          </p>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 px-1 sm:grid-cols-4">
        <Meter
          label={compromised ? "COMPROMISED" : haveScore ? "CLEAN" : "TRUE"}
          value={haveScore ? formatWpm(score.trueWpm) : "—"}
          hint={compromised ? `−${Math.round(score.compromisedBy)} from raw` : "wording holds"}
          hot={compromised}
        />
        <Meter label="RAW" value={haveScore ? formatWpm(score.rawWpm) : "—"} hint="before wording" />
        <Meter
          label="WORDING"
          value={correctChars + errors > 0 ? formatPct(score.accuracy) : "—"}
          hint={errors > 0 ? `${errors} miss${errors === 1 ? "" : "es"}` : "exact"}
        />
        <Meter
          label="HEAT"
          value={hot ? "HOT" : "COOL"}
          hint={ended ? "run closed" : "silence burns"}
          hot={hot}
        />
      </div>

      {compromised && (
        <div className="pointer-events-none absolute top-16 right-6 hidden sm:block">
          <span className="stamp">COMPROMISED</span>
        </div>
      )}

      <div className="mt-2 flex justify-end px-1 pb-1">
        <Button variant="ghost" size="default" onClick={onScrap}>
          Scrap run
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
        <p className="text-xs tracking-[0.2em] text-[#ffb000]">GLASS DARK</p>
        <p className="mt-2 font-mono text-2xl text-[#f3ead7]">{module.target.length} characters. From memory.</p>
      </div>
    );
  }

  if (module.kind === "polarity") {
    return (
      <div>
        <p className="text-xs tracking-[0.2em] text-[#ffb000]">REVERSED GLASS</p>
        <p className="mt-2 font-mono text-[1.45rem] leading-snug whitespace-pre-wrap text-[#f3ead7] sm:text-[1.7rem]">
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
        <p className="font-mono text-[1.35rem] leading-relaxed whitespace-pre-wrap text-[#f3ead7] sm:text-[1.65rem]">
          {[...shown].map((ch, i) => {
            const lie = i >= lieAt && i < lieAt + plate.lie.length;
            return (
              <span key={i} className={cn(lie && "text-[#ff5a45] line-through decoration-2")}>
                {ch}
              </span>
            );
          })}
        </p>
        <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-[#d6ff4a]/40 bg-[#d6ff4a]/10 px-3 py-2">
          <span className="font-mono text-[10px] tracking-[0.16em] text-[#d6ff4a]">SOURCE {plate && module.source}</span>
          <strong className="font-mono text-lg text-[#f3ead7]">{plate.truth}</strong>
        </div>
      </div>
    );
  }

  return (
    <p className="font-mono text-[1.35rem] leading-relaxed whitespace-pre-wrap sm:text-[1.7rem]">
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
      <p className={cn("font-mono text-[10px] tracking-[0.14em]", hot ? "text-[#ff7a18]" : "text-[#9a9084]")}>
        {label}
      </p>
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
      <p className="text-xs font-medium tracking-[0.2em] text-[#ffb000]">
        {safe ? "CHARGE QUIET" : "DEVICE LOST"}
      </p>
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

      <h3 className="mt-8 text-xs font-medium tracking-[0.18em] text-[#9a9084]">SOURCES</h3>
      <p className="mt-1 text-sm text-[#b7ad9f]">The wording you owed, and the plate it came from.</p>
      <ul className="mt-3 divide-y divide-white/8 border-y border-white/8">
        {log.map((item) => (
          <li key={item.uid} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#ffb000]">
                {item.source} · {item.title.toUpperCase()}
              </span>
              <span className={cn("text-xs", item.cleared ? "text-[#d6ff4a]" : "text-[#ff5a45]")}>
                {item.cleared ? "CLEAR" : "FAILED"}
              </span>
            </div>
            <p className="mt-1 font-mono text-sm leading-relaxed text-[#f3ead7]">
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
          {copied ? "Slip copied" : "Copy slip"}
        </Button>
        <Button onClick={onBench} variant="ghost" size="lg">
          Back to the desk
        </Button>
      </div>
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] tracking-[0.14em] text-[#9a9084]">{k.toUpperCase()}</dt>
      <dd className="font-mono text-2xl tabular-nums">{v}</dd>
    </div>
  );
}

function MuteButton({ muted, onMute }: { muted: boolean; onMute: () => void }) {
  return (
    <Button variant="line" size="icon" onClick={onMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"}>
      {muted ? "Off" : "Snd"}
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
