# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

This is a browser life simulation in the shape of BitLife. The player presses
Age, lives one year, and repeats this until the character dies. The game then
shows a summary of the life. This is a portfolio project, so the architecture is
part of the deliverable.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server on port 5173. |
| `npm run build` | Runs `tsc --noEmit`, then `vite build`. A type error fails the build. |
| `npm test` | Runs Vitest one time. |
| `npm run test:watch` | Runs Vitest in watch mode. |
| `npm run typecheck` | Runs TypeScript only. |

To run one file:

```bash
npx vitest run src/engine/death.test.ts
```

To run one test:

```bash
npx vitest run -t "never falls as age rises"
```

Vitest collects `src/**/*.test.ts(x)`. The default environment is `node`,
because the engine is pure TypeScript and needs no DOM. A UI test must ask for
jsdom with a `// @vitest-environment jsdom` comment at the top of the file.

## Rulebooks

The [`rulebooks/`](rulebooks/) folder holds three portable reference files:
Engineering, Security, and UI-UX. The README in that folder has a routing table.
Read the correct rulebook before you write the code that it governs, not after.
A new screen or flow reads UI-UX first. Any change to untrusted input reads
Security first. A refactor reads Engineering first. When a decision comes from a
rule, `DESIGN.md` names that rule.

## Architecture

The code has four layers. Imports go one way only. The engine imports nothing
from the other three.

```
src/engine/    The simulation. Pure, deterministic, no React and no browser API.
src/content/   Events, jobs, ribbons, names. Data only.
src/store/     Zustand. The one place where the engine meets the browser.
src/ui/        React. Presentational where possible.
```

Three rules hold this design together. If you break one, that is a correctness
bug, not a question of style.

**1. The engine never names a piece of content.** No engine file contains an
event id, a job id, or a ribbon id. The engine filters events by age window and
by `condition`, then picks by weight. To add an event, add one object to an
array in `src/content/events/`. There is no registration step, no switch
statement, and no engine change.

**2. The engine is deterministic.** Every random draw comes from the seeded
mulberry32 generator in `rng.ts`. Its state is one 32-bit integer, and the save
file holds it. As a result, the same seed and the same choices reproduce a life
exactly. `engine/` and `content/` must never call `Math.random()`, `Date.now()`,
or `crypto.randomUUID()`. Ids come from the `nextEntityId` counter in state, and
`newGame` receives the calendar year as an argument. `rng.chance(p)` always uses
exactly one draw, also at p=0 and p=1, so a branch cannot move the stream for
everything after it.

**3. A save file is untrusted input.** `engine/save.ts` reads each field against
an allowlist and puts a cap on every array, string, and number. It rejects bad
input with a plain-words reason. It does not repair the input. Never use
`Object.assign` on parsed JSON. `migrateSave()` refuses a newer `saveVersion`
instead of a guess.

### The year tick

`advanceYear(state, content)` in `engine/game.ts` is the whole loop: drift, then
relationship aging, then finances, then events, then finalize, then mortality,
then the death line. Two parts of that order are necessary, and both come from
bug fixes.

- `runEvents` resolves every informational event first. It calls `isEligible`
  again before each one, because an earlier event this year can make a later one
  invalid. It then holds at most one choice event, last. Nothing fires after the
  code holds a choice. `recentEventIds` changes at the very end, so these
  re-checks read the list from last year.
- One function writes the death line. `applyMortality` only changes state.
  `announceDeathIfNeeded` writes the line, and `advanceYear`, both
  `resolveChoice` paths, and `interact` call it.

`EventOutcome` is a declarative patch of deltas and operations. It never mutates
state. Exactly one function, `applyOutcome`, applies it.

### Balance numbers

A run of 400 headless lives set the mortality curve, the drift bands, and the
health-recovery floor in `death.ts` and `stats.ts`. These numbers are measured,
not guessed. The median age at death is 74 and the 90th percentile is 87.
`DESIGN.md` section 6 records the measurements. If you change one of these
constants, measure again, because several tests encode the resulting
distribution.

### Styling

The project uses Tailwind v4 through `@tailwindcss/vite`, with no config file.
Two blocks in `src/index.css` name every color: `:root` and the
`prefers-color-scheme: dark` override. `@theme inline` then exposes each color
as a utility. A new theme is one edit in those two blocks. Do not write a hex
value in a component.

Use `--accent` for fills and borders only, because it measures 2.8:1 on white.
Text that needs the accent color takes `--accent-text`. Text on top of an accent
fill takes `--ink-inverse`.

The panels and the choice prompt use the native `<dialog>` element and
`showModal()`. A `<dialog>` must never carry a plain `display` utility. The
browser closes a dialog with `dialog:not([open]){display:none}`, which is one
class and loses to a later Tailwind utility. The result is that every panel
renders at the same time. Use `hidden open:flex`.

## Constraints from the original brief

The project has no backend and no external game library. Do not write `any` or
`@ts-ignore`. TypeScript runs stricter than `strict`: `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, and no unused locals or
parameters.

Keep the tone of the content grounded and realistic. Write the texture of an
ordinary life. Do not write absurd humor or shock content, and keep every
consequence proportionate.

Version 1 does not include crime, assets, marriage and children, legacy mode, and
multiple countries. The seams for these are clean, but the code does not exist.

## Deployment

GitHub Pages serves the static bundle. `.github/workflows/deploy.yml` runs the
typecheck, runs the tests, builds, and publishes `dist/`. `vite.config.ts` sets
`base: '/lifesim/'` for the build only. Change that value if you rename the
repository.

## The documents are part of the deliverable

`README.md` and `DESIGN.md` are reviewed work here. `DESIGN.md` holds the event
schema, the outcome model, the balance numbers with their source, and a table of
decisions. Update both documents when the behavior changes.
