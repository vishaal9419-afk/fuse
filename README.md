# Fuse

Live site: [vishaal9419-afk.github.io/fuse](https://vishaal9419-afk.github.io/fuse/)

A typing test with a detonator. You type the line you are given. The fuse is already burning. Your speed only stands when the wording is right.

Misses do not get typed, but they stay on the record. True speed is raw speed times wording squared, so a sloppy fast run is slower than it looks. Leave the line unanswered and the fuse heats up until it runs away from you. Three strikes, or an empty fuse, and the device detonates.

## Play

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:4317](http://127.0.0.1:4317).

- **Gauntlet** is six modules and three strikes. Clear them all and the charge goes quiet.
- **Overtime** keeps dealing modules. The fuse gets meaner every wave. It ends when you do.
- **Daily charge** is the same bomb for everyone on your local date. Clear it clean.

Esc scraps a run. Backspace fixes a letter and does not refund the miss. The desk remembers your best true speed, your longest overtime, and whether you already cleared today. Sound is generated in the browser. Nothing leaves the machine.

## The modules

1. **Clearance** — type the glass.
2. **Live wire** — misses eat the fuse.
3. **Blackout** — read the line, then type it from nothing.
4. **Source** — one word on the glass is a lie. Type the word stamped on the plate. Typing the lie is a strike.
5. **Polarity** — the glass is reversed. Type the true wording.
6. **Absolute** — the long line. Silence makes the fuse sprint.

Every line has a source plate (`FM-7 §4`, `ABS-2`, and the rest). The debrief lists the wording you owed and where it came from.

## Checks

```bash
npm test
npm run lint
```
