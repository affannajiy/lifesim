# Life Simulator

A browser life simulation. You are born as somebody you did not choose, you
press **Age**, and a life happens one year at a time until it ends. Then you
read what the whole thing added up to.

Built as a portfolio project, so the architecture is part of the point: the
simulation is pure TypeScript that runs headlessly in a test, the content is
data rather than code, and the same seed always produces the same life.

---

## Running it

```bash
npm install
```

```bash
npm run dev
```

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server. |
| `npm run build` | Typecheck, then a production build into `dist/`. |
| `npm test` | Vitest, once. 203 tests. |
| `npm run test:watch` | Vitest, watching. |
| `npm run typecheck` | TypeScript only. |

---

## Deploying

It is a static bundle with no backend, so GitHub Pages is enough. Push to
`main` and [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
typechecks, tests, builds, and publishes `dist/`. Turn it on once in
**Settings → Pages → Source → GitHub Actions**.

Pages serves a project site from `/<repo>/`, so `vite.config.ts` sets
`base: '/lifesim/'` for builds only. Rename that if the repository is renamed.

---

## What is in it

- **Four stats** — health, happiness, smarts, looks — that drift with age.
  Health recovers towards what is normal for your years, but only above a floor;
  below that, a bad run of luck is genuinely dangerous.
- **96 events** across childhood, school, work, family, and old age. Some are a
  line in the log, some stop the year and ask you a question.
- **People.** Two parents and up to two siblings to start with, friends who
  arrive and drift, and everyone ageing and dying on the same mortality curve
  you are on. Four things you can do with one person a year.
- **Money and work.** A short job ladder gated on age, smarts, and schooling.
  Cost of living that grows with you, a pension at 65, and debt that is allowed
  to happen and costs something every year it lasts.
- **An ending.** Death from an empty health bar, from the annual roll, or from
  an event — then a summary with the moments that mattered and one to three
  ribbons earned by rules over the finished life.
- **Saves.** Auto-saved every action, exportable to a file, importable by picker
  or drag-and-drop, and versioned.

Deliberately out of scope for v1: crime, assets, marriage and children, legacy
mode, multiple countries. The seams are clean, but the code is not written.

---

## Stack

Vite, React 19, TypeScript in strict mode, Tailwind v4, Zustand, Vitest. No
backend, no game library, no `any`.

TypeScript runs stricter than `strict` alone: `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `noImplicitReturns`, and
no unused locals or parameters.

---

## How it is organised

```
src/engine/    The simulation. Pure, deterministic, no React and no browser.
src/content/   Events, jobs, ribbons, names. Data only.
src/store/     Zustand — the one place the engine meets the browser.
src/ui/        React components.
```

Three constraints shape everything else.

**The engine never names a piece of content.** It filters events by age and
condition, then picks by weight. Adding an event to the game means adding an
object to an array in `src/content/events/` — no engine change, no registration
step, no switch statement.

**The engine is deterministic.** Every random draw comes from a seeded generator
whose state lives in the save file, so a seed plus a list of choices reproduces
a life exactly. `Math.random()`, `Date.now()`, and `crypto.randomUUID()` are all
banned inside the engine; the seed is created at the edge and the calendar is
passed in.

**A save file is untrusted input.** It is validated field by field against an
allowlist, with caps on every array, string, and number, and refused with a
plain-English reason rather than repaired.

[`DESIGN.md`](DESIGN.md) has the event schema, the outcome model, the balance
numbers and where they came from, and the reasoning behind each decision.

---

## Adding an event

```ts
// src/content/events/adulthood.ts
{
  id: 'evening-class',
  weight: 16,
  minAge: 22,
  maxAge: 60,
  text: () => 'The local college is running evening classes again this year.',
  choices: [
    {
      label: 'Sign up for one',
      effect: () => ({
        text: 'You went most weeks, and came out of it knowing something new.',
        tone: 'positive',
        statDeltas: { smarts: 5, happiness: 2 },
      }),
    },
    {
      label: 'Not this year',
      effect: () => ({
        text: 'You told yourself next year, in the way people do.',
        tone: 'neutral',
      }),
    },
  ],
}
```

That is the whole change. `effect` is pure — it reads state and the generator
and returns a description of what should happen; one engine function applies it.

---

## Design references

The three rulebooks in [`rulebooks/`](rulebooks/) were the reference for the
architecture, the input handling, and the interface. Where a decision came from
one of them, `DESIGN.md` says which and why.
