import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGauntlet, reverseGlass } from "./modules";
import { mulberry32 } from "./rng";
import { BENCH, gameReducer } from "./reducer";
import { scoreRun } from "./scoring";
import { reconcile } from "./typing";

test("clean wording leaves speed intact", () => {
  const score = scoreRun(50, 0, 10_000);
  assert.ok(Math.abs(score.rawWpm - 60) < 0.001);
  assert.ok(Math.abs(score.trueWpm - 60) < 0.001);
  assert.equal(score.accuracy, 1);
  assert.equal(score.compromisedBy, 0);
});

test("misses compromise true speed by accuracy squared", () => {
  const score = scoreRun(40, 10, 10_000);
  assert.ok(Math.abs(score.rawWpm - 48) < 0.001);
  assert.ok(Math.abs(score.accuracy - 0.8) < 0.001);
  assert.ok(Math.abs(score.trueWpm - 30.72) < 0.001);
  assert.ok(score.compromisedBy > 17);
});

test("reject a lie and accept only the true prefix", () => {
  const target = "Cut the amber lead.";
  assert.deepEqual(reconcile("Cut the ", "Cut the c", target, { at: 8, ch: "c" }), {
    type: "reject",
    wordingFault: true,
  });
  assert.deepEqual(reconcile("Cut the ", "Cut the a", target, { at: 8, ch: "c" }), {
    type: "accept",
    typed: "Cut the a",
    added: 1,
  });
  assert.deepEqual(reconcile("Cut the a", "Cut the ", target), {
    type: "delete",
    typed: "Cut the ",
  });
  assert.deepEqual(reconcile("Cut", "Cut", target), { type: "noop" });
});

test("gauntlet modules keep the source contract", () => {
  for (let seed = 1; seed <= 24; seed++) {
    const modules = buildGauntlet(mulberry32(seed));
    assert.equal(modules.length, 6);
    assert.deepEqual(
      modules.map((mod) => mod.kind),
      ["clearance", "livewire", "blackout", "source", "polarity", "absolute"],
    );
    for (const mod of modules) {
      assert.ok(mod.target.length > 8);
      assert.ok(mod.source.length > 0);
      assert.ok(mod.fuseMs > 5000);
      if (mod.plate) {
        assert.equal(mod.target, mod.plate.before + mod.plate.truth + mod.plate.after);
        assert.notEqual(mod.plate.lie[0], mod.plate.truth[0]);
        assert.equal(mod.wordingStrike, true);
      }
      if (mod.kind === "polarity") {
        assert.equal(mod.glass, reverseGlass(mod.target));
        assert.notEqual(mod.glass, mod.target);
      }
      if (mod.kind === "blackout") {
        assert.ok(mod.memorizeMs > 0);
        assert.ok(mod.target.length < 48);
      }
    }
  }
});

test("three strike rhythm and a full defuse", () => {
  const modules = buildGauntlet(mulberry32(1));
  let state = gameReducer(BENCH, {
    type: "start",
    mode: "gauntlet",
    seed: 1,
    modules,
  });
  assert.equal(state.phase, "live");
  for (let i = 0; i < 3; i++) {
    state = gameReducer(state, {
      type: "error",
      wordingFault: false,
      fatalFuse: false,
      hot: false,
    });
  }
  assert.equal(state.strikes, 0);
  state = gameReducer(state, {
    type: "error",
    wordingFault: false,
    fatalFuse: false,
    hot: false,
  });
  assert.equal(state.strikes, 1);
  assert.equal(state.phase, "live");

  state = gameReducer(BENCH, {
    type: "start",
    mode: "gauntlet",
    seed: 1,
    modules,
  });
  for (let i = 0; i < modules.length; i++) {
    if (state.phase === "memorize") state = gameReducer(state, { type: "go-live" });
    const mod = state.modules[state.index]!;
    state = gameReducer(state, {
      type: "accept",
      typed: mod.target,
      added: mod.target.length,
      steady: false,
      near: false,
    });
    if (i < modules.length - 1) {
      assert.equal(state.phase, "safe");
      state = gameReducer(state, { type: "advance" });
    }
  }
  assert.equal(state.phase, "defused");
  assert.equal(state.log.filter((item) => item.cleared).length, 6);
});

test("a lie is an instant strike and the fuse can finish the job", () => {
  const modules = buildGauntlet(mulberry32(2));
  const index = modules.findIndex((mod) => mod.kind === "source");
  let state = gameReducer(BENCH, {
    type: "start",
    mode: "gauntlet",
    seed: 2,
    modules,
  });
  state = { ...state, phase: "live", index, typed: modules[index]!.plate!.before };
  state = gameReducer(state, {
    type: "error",
    wordingFault: true,
    fatalFuse: false,
    hot: false,
  });
  assert.equal(state.strikes, 1);
  assert.equal(state.banner, "THAT WORD IS A LIE");

  state = gameReducer(state, {
    type: "error",
    wordingFault: false,
    fatalFuse: true,
    hot: true,
  });
  assert.equal(state.phase, "detonated");
  assert.equal(state.cause, "fuse");
  assert.equal(state.hot, true);
  assert.equal(state.log.at(-1)?.cleared, false);
});
