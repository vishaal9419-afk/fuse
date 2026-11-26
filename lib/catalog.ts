export type Kind =
  | "clearance"
  | "livewire"
  | "blackout"
  | "source"
  | "polarity"
  | "absolute";

export type CitedLine = {
  text: string;
  source: string;
};

export type PlateLine = {
  before: string;
  lie: string;
  truth: string;
  after: string;
  source: string;
};

export const KIND_TITLE: Record<Kind, string> = {
  clearance: "Clearance",
  livewire: "Live wire",
  blackout: "Blackout",
  source: "Source",
  polarity: "Polarity",
  absolute: "Absolute",
};

export function instructionFor(kind: Kind, overtime: boolean) {
  switch (kind) {
    case "clearance":
      return "Type the glass. Exact wording.";
    case "livewire":
      return "Wrong letters burn the fuse. Your speed will show it.";
    case "blackout":
      return "Memorize the line. Then type it from nothing.";
    case "source":
      return "The struck word is a lie. Type the stamped source.";
    case "polarity":
      return "The glass is reversed. Type the true wording.";
    case "absolute":
      return overtime
        ? "Long line. Silence makes the fuse sprint."
        : "Last check. Hesitate and the fuse sprints.";
  }
}

export const CLEARANCE: CitedLine[] = [
  { text: "Confirm the glass before you trust your hands.", source: "FM-7 §1" },
  { text: "Type the line exactly as the plate reads.", source: "FM-7 §2" },
  { text: "Steady hands. The wording has to be right.", source: "FLD-04" },
  { text: "Nothing counts until the sentence is true.", source: "FLD-11" },
  { text: "Read twice if you must, then commit cleanly.", source: "FM-2 §3" },
  { text: "The instrument believes only exact letters.", source: "SRC-01" },
];

export const LIVEWIRE: CitedLine[] = [
  { text: "Every wrong letter eats a piece of the fuse.", source: "FM-9 §2" },
  { text: "Speed is theater when the wording breaks.", source: "FLD-19" },
  { text: "A clean line keeps your true speed intact.", source: "FM-9 §4" },
  { text: "Misses do not slow the clock. They steal it.", source: "SRC-22" },
  { text: "Do not bargain with a single wrong glyph.", source: "FM-9 §6" },
  { text: "The wire remembers every letter you miss.", source: "FLD-27" },
];

export const BLACKOUT: CitedLine[] = [
  { text: "Amber wire, then count to three.", source: "MEM-3" },
  { text: "Left hand still. Right hand true.", source: "MEM-4" },
  { text: "Blue tape. Second rivet. Cut.", source: "MEM-6" },
  { text: "Read it once. Type it blind.", source: "MEM-8" },
  { text: "The glass lies after it fades.", source: "MEM-9" },
  { text: "Hold the sentence, then release.", source: "MEM-12" },
  { text: "Gold lead. Inner screw. Done.", source: "MEM-14" },
];

export const POLARITY: CitedLine[] = [
  { text: "Reverse the glass, not the truth.", source: "POL-2" },
  { text: "Type the sentence the way it is spoken.", source: "POL-4" },
  { text: "Polarity flips letters, never meaning.", source: "POL-5" },
  { text: "Forward wording. Backward glass.", source: "POL-7" },
  { text: "What you owe the device is the true line.", source: "POL-8" },
  { text: "Say it straight even when the glass will not.", source: "POL-11" },
];

export const ABSOLUTE: CitedLine[] = [
  {
    text: "This is the absolute risk: speed does not count unless the wording holds all the way through.",
    source: "ABS-1",
  },
  {
    text: "If you stop answering, the fuse treats your silence as a decision and runs.",
    source: "ABS-2",
  },
  {
    text: "You are the last check on the desk. Finish the line with every letter in its place.",
    source: "ABS-4",
  },
  {
    text: "The bomb does not grade effort. It grades whether the sentence is the right one.",
    source: "ABS-6",
  },
  {
    text: "Keep typing when the ticks get close. Clean wording is the only coolant you have.",
    source: "ABS-7",
  },
  {
    text: "A fast wrong line is still wrong. Finish this one as if the room depends on it.",
    source: "ABS-9",
  },
];

export const PLATES: PlateLine[] = [
  {
    before: "Cut the ",
    lie: "crimson",
    truth: "amber",
    after: " lead and step back.",
    source: "FM-7 §4",
  },
  {
    before: "Trust the ",
    lie: "second",
    truth: "third",
    after: " rivet from the left.",
    source: "FM-7 §9",
  },
  {
    before: "The live wire is ",
    lie: "blue",
    truth: "gold",
    after: ".",
    source: "SRC-12",
  },
  {
    before: "Disarm on ",
    lie: "three",
    truth: "four",
    after: ", not a moment sooner.",
    source: "FM-2 §1",
  },
  {
    before: "Peel the ",
    lie: "red",
    truth: "grey",
    after: " tape before you type.",
    source: "PLATE C",
  },
  {
    before: "The safe word is ",
    lie: "hurry",
    truth: "exact",
    after: ".",
    source: "SRC-3",
  },
  {
    before: "Stand on the ",
    lie: "left",
    truth: "right",
    after: " mark and finish the line.",
    source: "FM-4 §6",
  },
  {
    before: "Clip the ",
    lie: "outer",
    truth: "inner",
    after: " strand only.",
    source: "SRC-18",
  },
  {
    before: "The charge sits in the ",
    lie: "drawer",
    truth: "housing",
    after: ".",
    source: "FM-8 §2",
  },
  {
    before: "Count ",
    lie: "down",
    truth: "up",
    after: " from the bottom screw.",
    source: "PLATE A",
  },
];

export function poolFor(kind: Kind): CitedLine[] {
  switch (kind) {
    case "clearance":
      return CLEARANCE;
    case "livewire":
      return LIVEWIRE;
    case "blackout":
      return BLACKOUT;
    case "polarity":
      return POLARITY;
    case "absolute":
      return ABSOLUTE;
    case "source":
      return [];
  }
}
