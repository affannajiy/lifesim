# Design

How this project is put together, and how to add content to it without touching
the engine.

---

## 1. Layers

```
src/engine/    Pure TypeScript. No React, no DOM, no localStorage, no Math.random.
               Runs headlessly in a test. This is the game.
src/content/   Data only: events, jobs, ribbons, names. Imports types, not logic.
src/store/     Zustand. The one place the engine meets the browser.
src/ui/        React components. Presentational wherever possible.
```

The dependency arrow points one way: `ui → store → engine ← content`. The engine
never imports from `store` or `ui`, and never imports a specific piece of
content — it is *handed* the content bundle as an argument.

Two rules keep this honest, and both are load-bearing rather than stylistic:

1. **The engine never names a content id.** If engine code ever contains
   `'first-day-of-school'`, the event system has failed and content has stopped
   being data.
2. **The engine is deterministic.** Same seed plus same choices gives the same
   life, every time. This is what makes a bug reproducible from a save file.

### Where prose lives

Content owns **authored** prose: events, job titles, ribbon text. The engine
owns **systemic** prose — the birth line, the death line, the four relationship
interactions, the retirement and debt lines. These are fixed sentences belonging
to a mechanism rather than authored variety, and moving them into content would
mean inventing a content type per mechanism.

Both sides follow the same rule: **one whole sentence with parameters, never a
sentence built out of fragments.** `` `${name}, your ${relation}, died at ${age}.` ``
is a template a translator can work with. Concatenating `"Your "` + relation +
`" died"` is not.

---

## 2. Determinism

Reproducibility is a design constraint, not a feature. Four rules follow from
it, and breaking any one silently breaks replay.

| Rule | Why |
| --- | --- |
| No `Math.random()` in `engine` or `content` | It cannot be seeded, so a life cannot be replayed. |
| No `Date.now()`, no `crypto.randomUUID()` for ids | Both change between runs. Ids come from `GameState.nextEntityId`. |
| A conditional branch must not skip a draw | `rng.chance(0)` still consumes one number. A skipped draw shifts every later roll. |
| The engine has no clock | The birth year is passed into `newGame`. The store reads the calendar; the engine never does. |

Creating the first seed is the one genuinely non-deterministic act in the game.
It happens at the edge, in `src/store/seed.ts`, never inside the engine.

### The generator

`src/engine/rng.ts` implements mulberry32. It was chosen over xorshift128 for a
single practical reason: its whole state is one 32-bit integer, so it survives
`JSON.stringify` with no encoding of its own. `GameState` therefore carries two
numbers, `seed` (never changes, shown in the interface) and `rngState` (advances
as the life runs).

The engine creates an `RNG` from `state.rngState` at the start of a tick and
writes `rng.state()` back at the end. A save taken mid-life resumes on exactly
the roll it left off at, which is covered by a test.

`normalizeSeed` exists because a save file is untrusted input: a `rngState` that
comes back as `NaN`, a float, or negative becomes a usable 32-bit state instead
of a generator that emits `NaN` forever.

---

## 3. The event schema

An event is a plain object in a file under `src/content/events/`. Adding one
means adding an object to an array. Nothing else in the project changes.

```ts
type GameEvent = {
  id: string                                   // unique, stable, kebab-case
  weight: number                               // relative likelihood, > 0
  minAge?: number                              // inclusive
  maxAge?: number                              // inclusive
  once?: boolean                               // at most once per life
  condition?: (state: GameState) => boolean    // extra eligibility test
  text: (state: GameState) => string           // what the player reads
  choices?: readonly Choice[]                  // present = blocking modal
  outcome?: (state, rng) => EventOutcome       // required when choices is absent
}

type Choice = {
  label: string
  available?: (state: GameState) => boolean    // hides the option
  effect: (state, rng) => EventOutcome         // pure
}
```

An event with `choices` blocks the year behind a modal. An event without them is
informational: it resolves immediately through `outcome`.

### Outcomes are data

`effect` and `outcome` never touch state. They return an `EventOutcome`
describing what should change, and exactly one engine function applies it:

```ts
type EventOutcome = {
  text: string                    // the result line; empty means no second line
  tone: 'positive' | 'negative' | 'neutral'
  statDeltas?: { health?, happiness?, smarts?, looks? }   // points, may be negative
  moneyDelta?: number
  relationshipOps?: RelationshipOp[]
  job?: JobOp
  education?: EducationStage
  milestone?: boolean             // shows on the death summary
  death?: string                  // cause, ends the life this tick
}
```

Deltas, not absolute values. Two outcomes in the same year then compose without
one overwriting the other, and an outcome can be asserted on directly in a test
without building a whole `GameState` to diff.

Ops that need an id the content cannot know are expressed as intent: a
relationship is added as `{ kind: 'add', relationship: { name, type, gender,
age, closeness } }`, and the engine assigns the id from `nextEntityId`.

### How lines reach the log

- **Informational event:** `event.text(state)` is written as a neutral line.
  Then, if `outcome.text` is non-empty, it is written as a second, toned line.
  Simple events leave `outcome.text` empty and get one line; branching events
  write the branch into `outcome.text` and get two, which is how a branch reads
  as a branch.
- **Choice event:** nothing is logged when the modal opens. On resolution, the
  question is written first, then the chosen outcome's line.

### Selection, in order

1. `yearEventCount(rng)` — one draw: one event, or two 45% of the time.
2. `selectEvents` filters by age, `once`, `recentEventIds`, `condition`, and
   whether a choice event still has a selectable option; then draws by weight,
   without replacement.
3. Informational events resolve in order, each re-checked against the state as
   it is *now*.
4. Any choice event is parked last, and nothing fires after it.

Steps 3 and 4 both exist because of bugs found by playing lives headlessly. The
first year's event can invalidate the second — an event needing a living friend
must not fire in the year the last one died — and an informational event firing
*after* a modal was written could pull the ground out from under the question.

### Writing an event

- **Grounded.** Ordinary life texture — a bad exam, a parent falling ill, a
  promotion, a friendship that quietly fades. No absurdism, no shock content.
- **Proportionate.** A missed bus does not cost 30 happiness.
- **Second person, past tense.** "You failed the exam." The log is a history.
- **One whole sentence.** Never build a line by concatenating fragments.
- **Every choice is a real trade.** If one option is strictly better, it is not
  a choice.
- **Hide what cannot be afforded.** Use `available`, not an option that
  punishes the player for choosing it.
- **Weights:** 40+ is a near-certainty at its age, 20 is common, 12 is rare.
  `everyday.ts` sits at 5–7 and is the floor of the pool.

### Why `everyday.ts` exists

Pressing Age must always produce a visible answer, so the eligible pool must
never be empty — not at three years old, not at ninety-eight. Those events carry
no age bounds and are never `once`, so there is always something to draw.

---

## 4. State shape

`GameState` carries the five fields the brief names — `character`,
`currentYear`, `log`, `rngState`, `saveVersion` — plus eight the implementation
needs. Each addition earns its place:

| Field | Why it exists |
| --- | --- |
| `seed` | `rngState` advances, so the original seed would be lost. Shown in the interface so a life can be re-run. |
| `firedEventIds` | Backs `once`. Also lets content ask whether an earlier event happened. |
| `recentEventIds` | A two-year window that keeps the same event from firing back to back. |
| `peakMoney` | The summary reports the high-water mark, unrecoverable from a final balance. |
| `yearsWorked`, `yearsInDebt` | Same reason. Counting them afterwards would mean parsing prose. |
| `interactedThisYear` | One interaction per person per year. Without it the best play is to press "spend time" until every bar reads 100. |
| `pendingChoice` | An unresolved modal must survive a reload, so it lives in state, not in a component. |
| `nextEntityId` | Deterministic ids. See §2. |

Everything is `readonly`, and every transition returns a new object. A save is a
snapshot.

---

## 5. The year tick

```
advanceYear(state, content)
  guard      dead, or a choice still open  ->  return unchanged
  ageUp      age + 1, year + 1, clear this year's interactions
  drift      the background change (§6)
  people     everyone else ages; deaths are logged and cost happiness
  finances   income, cost of living, retirement, debt
  events     informational first, then one parked choice (§3)
  finalize   the mortality roll, unless a choice is pending
  announce   the closing line, if the life ended anywhere above
```

The tick refuses rather than throws when called at the wrong time. The interface
already prevents it, and an exception in a game loop costs a playthrough.

`resolveChoice` re-enters at `finalize`, so a year interrupted by a modal ends
exactly where it would have.

**Death has one narration site.** A life can end in four places — the mortality
roll, an event, a choice, or a year the character could not afford. The first
version let two of them end it in silence, so every path now finishes at
`announceDeathIfNeeded`.

---

## 6. Stats, health, and mortality

Health, happiness, smarts, and looks are integers on a closed 0–100 scale.

**Drift** is the background weather of a life: an age-banded roll per stat, four
draws in a fixed order regardless of age, because a year that spent a different
number of rolls would desynchronise every later year.

**Happiness** reverts towards a baseline of 55. Without it a single good or bad
year would pin the stat at an extreme for the rest of the life.

**Health** reverts too, but only upward, and only above a floor:

- `healthCeiling(age)` is 100 until 25, then falls 0.9 a year to a floor of 20.
- Above the ceiling, nothing pulls a character down; being fitter than your
  years is an achievement the simulation must not take back.
- Below it, 12% of the gap comes back each year — the body works on an injury.
- Below 25, recovery stops. A body that far gone does not bounce back, and the
  health bar becomes a genuine warning.

**Mortality** is calibrated so that a character at the age-typical health line
faces roughly real annual mortality: about 6% at eighty, 17% at ninety, 40% at a
hundred. Health then multiplies that, measured *against the ceiling* rather than
absolutely — an eighty-year-old in ordinary shape for eighty is not treated as a
frail thirty-year-old.

Both of these are the result of measurement, not guesswork. The first version
multiplied an age curve by an absolute health score and used a much steeper
drift; playing four hundred lives headlessly showed a median lifespan of 59 and
a maximum of 74, which made every piece of content past seventy unreachable. The
numbers above give a median in the mid-seventies and a long tail into the
nineties.

---

## 7. Relationships

A life starts with two parents and up to two older siblings, generated from the
name pool the engine is handed. Friends and later siblings arrive through
content.

Every living person ages a year and rolls once against the same mortality curve,
in list order, so the draw sequence depends only on who is alive. A death costs
happiness in proportion to closeness: a distant parent is still a loss, an
inseparable one is a much larger one.

Four interactions — spend time, say something kind, have it out with them, buy
them something — each a real trade rather than a free win. **One per person per
year**, enforced in state. Interactions produce an `EventOutcome` and go through
the same applier as everything else.

---

## 8. Money and jobs

- Nothing costs anything before 18, or while at university.
- Cost of living is a base of 9,000 plus 120 a year over 18, dropping a fifth at
  retirement.
- Income is a salary, or a flat pension from 65, or nothing.
- Retirement is automatic at 65.
- **Debt is allowed to happen and allowed to persist.** It costs happiness and
  health every year it lasts, but it is only *said* on the year it starts and
  every fifth year after: thirty identical lines is not reporting, it is noise,
  and the balance is on screen in red the whole time.

A job's requirements are the entire progression system: age, smarts, and an
education floor. Jobs that are closed stay on the list with the reason written
next to them, because a locked row that says "needs a degree" teaches the ladder
in four words and a hidden one teaches nothing.

`Job` (held) is a snapshot of `JobDefinition` (content). The title and salary are
copied into the save so a life made in one version still renders in the next,
even after a job is renamed or removed.

---

## 9. Saves, and the fact that a save file is untrusted input

Auto-save to `localStorage` after every action, export to a file, import from a
picker or a drop. `src/engine/save.ts` is the only way in, and its posture is:

- **Deny by default.** A field is accepted because it matched a rule. Unknown
  fields are dropped, so a save cannot smuggle state into the engine.
- **Reject, do not repair.** A malformed save produces a message the player can
  act on, not a half-rebuilt life that fails three years later. The one
  exception is `rngState`, where every 32-bit value is a legitimate state and
  normalising is the correct reading rather than a guess.
- **Bound everything.** File size, array lengths, string lengths, numeric
  ranges. A file claiming five million log entries fails on a size check, not in
  the renderer.
- **Plain words.** The message names the field and never carries a stack trace,
  an internal path, or an error code.

`JSON.parse` is the only deserialiser, and its result is never merged with
`Object.assign` — every field is copied out explicitly, which is also what keeps
a `__proto__` key in the file inert.

`migrateSave` checks `saveVersion` before reading anything: a newer format is
refused with an explanation, and older formats would be upgraded step by step at
the marked point. Version 1 is the first, so there is nothing to upgrade yet.

`localStorage` is wrapped everywhere. It throws outright in a locked-down
profile and again when the quota is full; a failed auto-save is reported and
play continues in memory.

---

## 10. Ribbons

Data, exactly like events, in `src/content/ribbons.ts`:

```ts
type RibbonDefinition = {
  id: string
  title: string
  description: string                       // one sentence
  priority: number                          // higher wins when more than three qualify
  earned: (life: LifeSummary) => boolean
}
```

They are evaluated against a `LifeSummary` rather than a `GameState`, so a rule
is one readable line instead of a walk over the log. At most three are shown;
ties break on content order so the result is stable.

Two rules for writing one: **say something specific** — a ribbon earned at any
positive balance means nothing — and **do not only reward winning**. A life that
went badly should still be described, and described without contempt.
`ordinary-life` sits at the bottom with a rule that always matches, so no life
ends with nothing said about it.

---

## 11. Interface notes

- Three bands: who you are, what happened, what you can do. The only frequent
  action sits at the bottom, in a thumb's reach.
- Colour never carries meaning alone. Stat numbers are written out beside their
  labels; log tone is a coloured rule *and* a screen-reader-only prefix.
- One `Sheet` component behind People, Work, and This life, so all three open,
  close, trap focus, and answer Escape identically.
- Native `<dialog>` throughout. It brings the focus trap, the backdrop, the
  inert background, and Escape with it; a hand-rolled modal owes all four.
- Escape closes the choice modal on purpose. The decision does not go away — the
  year cannot end without it — so closing reveals a banner that reopens it. A
  modal with no exit is a trap; one you can step out of is a pause.
- Design tokens are two-layered: raw values in `:root`, semantic utilities via
  `@theme inline`. Dark mode redefines the raw values only, so no element needs
  a `dark:` variant.
- `prefers-reduced-motion` removes motion rather than shortening it.

---

## 12. Testing

Vitest, node environment. The engine is pure, so its tests need no mocks, no
fake timers, and no DOM.

| Area | Covered |
| --- | --- |
| RNG | Determinism, resume from a saved state, JSON round-trip, damaged seeds, uniformity, inclusive bounds, weighted proportions. |
| Stats | Clamping at both ends, rounding, `NaN`, drift direction per age band, fixed draw count, happiness reversion, health recovery. |
| Mortality | Monotonicity at the age-typical line, calibration against real mortality, health as a relative multiplier, the hard cap. |
| Events | Age windows, `once`, conditions, zero weight, unavailable choices, weighted distribution, no repeats within a year, mid-year invalidation, nothing firing after a modal. |
| Tick | Age and calendar, refusal when dead or blocked, replay from a serialised state, guaranteed termination, lifespan spread. |
| Relationships | Family generation, NPC ageing and death, bereavement scaling, all four interactions, the one-per-year rule. |
| Money | Cost of living by age and education, income and pension, job requirements, debt, retirement, the peak-money watermark. |
| Saves | Round trip, resume-and-continue equality, version refusal, damaged and hostile input, size and length caps, prototype pollution, no internal detail in messages. |
| Ribbons | Earning, priority, tie-breaking, and that every life gets at least one and at most three. |

Component tests are deliberately absent. The rules all live in the engine and
are tested there; adding a DOM environment to assert that a button renders would
buy coverage rather than confidence.

---

## 13. Decisions worth recording

| Decision | Alternative | Why |
| --- | --- | --- |
| Outcomes are declarative deltas | A deep partial merge of `GameState` | Deltas compose, are order-independent, and are directly assertable. A merge patch makes arrays ambiguous and lets content overwrite the world by accident. |
| mulberry32 | xorshift128 | One-integer state serialises with no encoding. |
| Ids from a state counter | `crypto.randomUUID()` | UUIDs would break replay. |
| Job title and salary copied into the save | Look-up by `definitionId` on read | A save from an older version still renders after a job is renamed or removed. |
| Health recovers towards an age ceiling | Pure downward drift | Measured: pure drift made health-zero the cause of nearly every death and capped lifespans at 74. |
| Health multiplier is relative to the ceiling | Absolute health bands | An absolute band punishes old age twice, since health falls with age by design. |
| One choice event per year, parked last | A queue of modals | Two modals in a year is worse than a dropped event, and anything firing after a modal can invalidate it. |
| Reject a bad save, do not repair it | Clamp and carry on | A repaired save fails later, somewhere less obvious. `rngState` is the one documented exception. |
| Engine owns systemic prose | All prose in content | A content type per mechanism costs more than it returns. The boundary is written down in §1 instead. |
| No component tests | Add jsdom and Testing Library | Every rule is in the engine and tested there. |
