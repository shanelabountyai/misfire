# Misfire Phase 0 and Phase 1 plan

For the build run. Read [`../../KICKOFF.md`](../../KICKOFF.md) first: it has the start instructions, the hard rules
and the gate commands. This file is the task list. Scope and expected values: [`PRD.md`](PRD.md). A row in
[`DECISIONS.md`](DECISIONS.md) beats this plan.

Nobody is there to ask. When this plan and the PRD disagree, the PRD wins. When the PRD is ambiguous, take the
stricter reading, add a `D-` row, add it to the PRD's "Decisions for Shane", and carry on. When an engine and a
worked example disagree, stop that engine, write both derivations in `NEXT.md`, and carry on with work that does
not depend on it.

## Phase 0: clone setup

One commit per step, naming its paths. Details and the exact commands are in `KICKOFF.md` section 3.

| Step | What | Paths |
|---|---|---|
| 0.1 | Clone saas-foundation at tag `v1.7.0` into a directory **outside** this repository; check the commit id | none in this repository |
| 0.2 | Copy the tree, leaving out `.git/`, `audit/`, `spikes/`, `CLONES.md`, `docs/audits/` and the template's `NEXT.md`; do not overwrite `CLAUDE.md`, `KICKOFF.md`, `NEXT.md` or `docs/misfire/`. The template's `README.md` replaces the one-line `README.md`. Commit as "saas-foundation v1.7.0 tree as copied" | the template's top-level paths, added by name |
| 0.3 | `npm ci` (record the result; a failing `postinstall` is expected in a cloud session) | none |
| 0.4 | `npm run new-project -- misfire 9700` | `package.json`, `playwright.config.ts`, `.github/workflows/ci.yml`, `README.md` |
| 0.5 | Remove `billing` by the template's recipe | the paths the recipe deletes and edits |
| 0.6 | Move the template's own documents to `docs/template/` | `BACKLOG.md`, `CHANGELOG.md`, `FOUNDATION_SPEC.md`, `IMPLEMENTATION_PLAN.md`, `OLD_DO_NOT_USE_FOUNDATION_SPEC.drizzle-draft.md`, `docs/v1.5.0-*.md`, `docs/v1.6.0-*.md`, and the template text of `README.md` as `docs/template/README.md` |
| 0.7 | `README.md`: title, the scope-honesty block from `KICKOFF.md` verbatim, a status line "Specified, not built: Phase 0 done", links to the PRD and `NEXT.md`, and a pointer to `docs/template/README.md` | `README.md` |
| 0.8 | `FOUNDATION_PATCHES.md` with the heading and one line saying no template-owned file is patched | `FOUNDATION_PATCHES.md` |
| 0.9 | Phase 0 gate (IMPLEMENTATION_PLAN "Phase 0" exit criteria); record every command and its printed result in `NEXT.md`; decision rows for anything that differed from this plan | `NEXT.md`, `docs/misfire/DECISIONS.md` |

If step 0.1 or 0.2 cannot be done (the tag is unreachable, or its commit is not the one `KICKOFF.md` names): do not
improvise a stack. Skip to Phase 1 **only** if a `package.json` with `vitest`, `tsx`, `typescript` and `zod` exists;
otherwise stop, record what happened, and notify.

## Phase 1: pure domain engines

Order of work: fixtures first, then the failing test, then the code. One commit per step, naming its files.

### Files to create

| Step | What | Files |
|---|---|---|
| 1.1 | Scripts in `package.json`: `test:misfire` (`vitest run tests/misfire`), `misfire:lint`, `misfire:eval`, `fixtures:check` (each `tsx scripts/misfire/<name>.ts`). Stubs that print `0 cases` / `0 files` and exit 0 | `package.json`, `scripts/misfire/lint.ts`, `scripts/misfire/eval.ts`, `scripts/misfire/fixtures-check.ts` |
| 1.2 | Illustrative configuration, exactly as PRD section 6 prints it | `config/misfire/taxonomy.json`, `severity-rules.json`, `teams.json`, `features.json`, `routing-rules.json`, `policy.json`, `reasons.json`, `assist-keywords.json` |
| 1.3 | **Golden fixtures, committed before any file exists under `src/lib/misfire/`** | `fixtures/golden/time.json`, `classify.json`, `routing.json`, `lifecycle.json`, `clocks.json`, `export.json`, `assist.json`, `fixtures/golden/MANIFEST.json`, `fixtures/README.md` |
| 1.4 | Canonical JSON | `src/lib/misfire/canonical.ts` |
| 1.5 | Time | `src/lib/misfire/time.ts` |
| 1.6 | Configuration schemas and loader | `src/lib/misfire/config.ts` |
| 1.7 | Severity floor | `src/lib/misfire/classify.ts` |
| 1.8 | Routing | `src/lib/misfire/routing.ts` |
| 1.9 | Regression case: validation, id, escaping, the Yardstick item | `src/lib/misfire/regression.ts` |
| 1.10 | Lifecycle replay | `src/lib/misfire/lifecycle.ts` |
| 1.11 | Clocks | `src/lib/misfire/clocks.ts` |
| 1.12 | Export | `src/lib/misfire/export.ts` |
| 1.13 | Assist | `src/lib/misfire/assist.ts` |
| 1.14 | Public surface | `src/lib/misfire/index.ts` |
| 1.15 | `misfire:eval` runs every golden case; `misfire:lint` and `fixtures:check` complete | `scripts/misfire/*.ts` |
| 1.16 | Tests, as listed below | `tests/misfire/*.test.ts`, `tests/misfire/invariants/mf-inv-*.test.ts`, `tests/misfire/helpers.ts` |
| 1.17 | Phase 1 gate; `PHASE2_PLAN.md`; `NEXT.md`; decision rows; pull request body. Stop | docs |

A CI step for the Phase 1 commands is added to the existing workflow only if the workflow file exists in the
repository after Phase 0 (D-26): four extra `run:` steps (`misfire:lint`, `fixtures:check`, `misfire:eval`,
`test:misfire`) before the step that creates the test database, with nothing removed or reordered.

### Each engine: inputs and outputs

Types are sketched in TypeScript. `Config` is the compiled result of `loadConfig`. All functions are pure; none
mutates an argument. Thrown errors are `MisfireError` with a `code` from: `BAD_TIME`, `NOT_AN_INTEGER`,
`CONFIG_INVALID`, `LOG_INVALID`, `NOW_BEFORE_EVENT`, `INPUT_INVALID`. These are thrown, never recorded as an
event's result code.

| Module | Function | Input | Output |
|---|---|---|---|
| `canonical.ts` | `canonicalJson(value)` | any JSON value | a string: object keys sorted by UTF-16 code unit, no whitespace, arrays in order; throws `INPUT_INVALID` for `undefined`, a function, a non-finite number |
| `time.ts` | `toMinutes(t)` | a time string | integer minutes since `1970-01-01T00:00Z`; throws `BAD_TIME` |
| | `fromMinutes(n)` | a non-negative integer | a time string |
| | `minutesBetween(a, b)` | two time strings | integer (may be negative) |
| | `addMinutes(t, n)` | a time string, an integer `n ≥ 0` | a time string; throws `NOT_AN_INTEGER` for a non-integer or negative `n` |
| `config.ts` | `loadConfig(docs)` | `{ taxonomy, severityRules, teams, features, routingRules, policy, reasons, assistKeywords }`, each the parsed JSON of one file | `Config`; throws `CONFIG_INVALID` with the document name and the path of the first problem |
| `classify.ts` | `severityFloor(input, config)` | `{ type, flags: { audience, personal_data, reached_customer } }` | `{ floor, matched: string[] }` |
| | `isLessSevere(a, b, config)` | two severities | boolean: `a` is later than `b` in `severities` |
| `routing.ts` | `route(input, config)` | `{ type, severity, feature_id }` | `{ rule_id, team }` |
| `regression.ts` | `validateCase(rawCase, sensitiveTerms)` | the `case` object of a payload; the incident's sensitive terms | `{ ok: true, case: { input, expect } }` or `{ ok: false, reason }` (a reason string for the log; the event code is always `CASE_INVALID`) |
| | `caseId(incidentId, n)` | an incident id, a positive integer | `mf-<lower-cased id>-<n>` |
| | `escapeLiteral(s)` | a printable-ASCII string | the string with a backslash before every character that is not `[A-Za-z0-9_]` |
| | `toYardstickItem(case, caseId, type)` | an accepted case, its id, the incident's type | `{ id, input, slices, expected }` per PRD 11.2 |
| `lifecycle.ts` | `replay(incidentId, events, config)` | an incident id; the full event list in `seq` order | the object of PRD 7.7; throws `LOG_INVALID` for a damaged log |
| | `permittedEvents(view, actor, config)` | a replay result; an actor identity | the event types whose first three checks (order aside, transition, permission) would pass for that actor, in the order of PRD 7.3's table. For Phase 2's screens; tested here |
| `clocks.ts` | `clocks(incidentId, events, config, now)` | as `replay`, plus a time string | `{ cycle, triage, resolution, loop }` per PRD 8; throws `NOW_BEFORE_EVENT` |
| `export.ts` | `exportSuites(incidents, config)` | `[{ incident_id, events }]` in any order | `[{ feature_id, file_name, suite, provenance }]` ordered by `feature_id`; the same output for any input order |
| `assist.ts` | `FakeModel` (implements `ModelPort`) | built from `config` | `suggest(text) → { type, matched }` |
| | `suggestType(text, config, port, enabled)` | text; a `ModelPort`; a boolean | `{ type, matched, fallback, source: "fake" }` |

Implementation notes that the PRD implies and a builder should not have to rediscover:

- **Civil dates without `Date`.** Use the days-from-civil algorithm (integer arithmetic on year, month, day with
  the year shifted to start in March) and its inverse. Years 1970 to 9999 keep every intermediate non-negative.
  `Math.floor` on an integer quotient of non-negative integers is the one permitted division; wrap it in one
  `idiv` helper that throws `NOT_AN_INTEGER` on a negative dividend, a non-positive divisor or a non-integer.
- **`replay` is one loop.** For each event: compute the code by the eleven checks of PRD 7.5 in order; push
  `{ seq, code }`; if `OK`, apply the transition. Keep the latest `at` seen across **all** events for
  `OUT_OF_ORDER`. `clocks` calls `replay` and then reads `facts` plus the accepted `reclassify` events; it does not
  re-implement the state machine.
- **Target in force.** The resolution target is looked up from the severity in force at the moment of reading (or
  at the stop). Before any accepted `triage` in a cycle that began in `reported`, it is `provisional_severity`.
- **Flags in force after a `triage` or `reclassify`** are the payload's `flags` if present, otherwise the flags
  already in force. The floor check uses those.
- **Sensitive terms** accumulate from accepted `report`, `add_evidence` and `triage` events only. `tainted` is
  computed once, at the end of `replay`, against the final set; the close check inside the loop uses the set as it
  stands at that event.
- **Unknown extra payload keys are ignored**, except inside `case.expect`, where an unknown key is `CASE_INVALID`.
- **`exportSuites`** replays each incident, keeps those whose state is `closed`, groups their cases by the
  incident's `feature_id`, builds items with `toYardstickItem`, sorts items by `id`. `file_name` is
  `misfire-<feature_id>.suite.json`. The engine returns objects; writing files is a script's job, not the engine's.

### Golden fixtures

- One JSON file per family, each a list of cases `{ id, prd, input, expected }`. `id` is the PRD's id (`TM-01`,
  `CL-01`, `RT-01`, `LC-01`, `CK-01`, `EX-01`, `AI-01`). A clock case carries its event list (or names a lifecycle
  log by id plus a prefix length) and its `now`.
- Transcribed from the PRD by hand. A case states only what the PRD states: a field the PRD is silent on is not
  asserted. Payload filler ("any non-empty string") is written out in full so the file is self-contained.
- `MANIFEST.json` holds the SHA-256 of every file under `fixtures/golden/` and `config/misfire/`. `fixtures:check`
  recomputes them and fails on any difference, and on an uncommitted change under either directory when run in a
  git work tree.
- After step 1.3 and before step 1.4, re-read every fixture against the PRD once more and record in `NEXT.md` how
  many cases and expected values were transcribed. An independent agent, given only `PRD.md`, `config/misfire/` and
  `fixtures/golden/`, is the better check if the session can spawn one; say which was done.
- Expected counts for the transcription (count them yourself; these are the ids in the PRD): TM 6, CL 6, RT 4,
  LC 5 logs (47 events), CK 12 (CK-08 is its own four-event log read at two `now` values), EX 2, AI 5.

### Tests

`tests/misfire/helpers.ts` loads the configuration and the fixtures and builds events. Property tests use a small
seeded generator written in the test helper (a linear congruential generator with a fixed seed, printed with the
count), not a library.

**Golden, one test file per family** (`tests/misfire/golden-<family>.test.ts`): reads its fixture file and asserts
every stated field.

**Unit tests** (`tests/misfire/<module>.test.ts`):

- `time`: `BAD_TIME` for `2027-02-29T00:00Z`, `2027-13-01T00:00Z`, `2027-03-01T24:00Z`, `2027-03-01T14:00`, a
  seconds field, year 1969; `2028-02-29T00:00Z` parses; `fromMinutes(toMinutes(t)) = t` on seeded times.
- `config`: each refused with `CONFIG_INVALID`: a routing file whose last rule has a non-empty `when`; a rule
  naming an unknown type, severity, team or feature; a feature with an unknown team; a missing resolve target; a
  non-positive or non-integer target; `at_risk_bps` out of range; `provisional_severity` not a severity; a keyword
  type not in the taxonomy; a keyword with an upper-case letter or double space; `reasons` without `duplicate` or
  without `covered_by_existing_case`; duplicate ids in any list.
- `regression`: each a `CASE_INVALID`: no `expect`; empty `expect`; an unknown key in `expect`; an empty list; a
  non-string entry; `must_not_contain` with a non-ASCII character, a 201-character string, an all-spaces string;
  the same string in both lists in different letter case; `input` an array, an empty object, a string; a sensitive
  term in an input value, in an input key, nested two levels down, in `must_contain`, in different letter case.
  And valid: each kind alone, all three together.
- `lifecycle`: `LOG_INVALID` for a `seq` gap, a repeated `seq`, a bad `at`, an unknown event type, an actor without `id`, an actor with a role outside the four, a payload that is missing, `null` or not an object. `MISSING_FIELD` for a present but invalid optional field (`override_reason: ""`, a malformed `flags`, a blank sensitive term), for `evidence` that is not a list, for `duplicate_of` equal to the incident's own id, and for a `reassign` to an unknown team. A reopen from `dismissed`: state `reported`, cycle 2, feature and flags kept, triage and resolution clocks restarted at the reopen time, resolution provisional. `permittedEvents` for each role in each state.
- `assist`: a port that throws; a port that returns an unknown type; the assist off.

**Invariant tests**, one file per invariant, `tests/misfire/invariants/mf-inv-NN.test.ts`. Every invariant has at
least one named test; the name in the left column is the test's title.

| Invariant | Tests |
|---|---|
| MF-INV-1 | `mf-inv-1/inputs-frozen`: every engine is called with deep-frozen events, payloads and configuration for every golden case and neither throws nor changes them. `mf-inv-1/prefix-consistency`: for every golden log and every prefix length k, `replay(prefix).results` equals the first k entries of `replay(full).results`, and the state after the prefix equals the "state after" column. `mf-inv-1/no-mutating-export`: the public surface of `src/lib/misfire/index.ts` exports no function whose name starts with `edit`, `update`, `delete` or `remove`. |
| MF-INV-2 | `mf-inv-2/twice-identical`: for every golden case, two runs give byte-identical canonical JSON. `mf-inv-2/key-shuffle`: with the keys of every configuration object and every event payload reordered (reversed, and by a seeded shuffle), every golden output is byte-identical. `mf-inv-2/export-order`: `exportSuites` gives byte-identical output for every permutation of EX-01's four incidents. |
| MF-INV-3 | `mf-inv-3/one-code`: every entry of every golden `results` list has exactly one code, and it is in the closed set. `mf-inv-3/rejected-changes-nothing`: for every golden event whose code is not `OK`, the replay of the log with that event removed (and later `seq` renumbered) equals the original in every field but `results`. `mf-inv-3/precedence`: a table of events built to fail two or more checks at once gets the earlier code, one row for each adjacent pair in PRD 7.5's order where both can fail together. |
| MF-INV-4 | `mf-inv-4/close-needs-case-or-waiver`: `close` from `verified` with neither is `REGRESSION_REQUIRED`; with an accepted case in the cycle it is `OK`; with an accepted waiver in the cycle it is `OK`. `mf-inv-4/earlier-cycle-does-not-count`: after `reopen`, a case and a waiver from cycle 1 do not let cycle 2 close (LC-03 seq 16, plus the same log with a case linked in cycle 1). `mf-inv-4/only-close-closes`: over seeded random event sequences (count and seed printed), the state is `closed` only immediately after an `OK` `close`, and every such `close` has a case or waiver accepted earlier in the same cycle. |
| MF-INV-5 | `mf-inv-5/every-cell`: for every state (including `null`), every event type and every actor role, with an otherwise valid payload, the code is `OK` or the code PRD 7.3 and 7.5 give; the expected table is generated from a transcription of PRD 7.3 in the test, not from the engine. `mf-inv-5/assigned-owner-only`: an `owner` who is not the assigned owner gets `NOT_PERMITTED` for `start_fix`, `propose_fix` and `link_regression_case`. |
| MF-INV-6 | `mf-inv-6/floor-all-combinations`: for every type, audience, `personal_data`, `reached_customer` and severity, a `triage` is `SEVERITY_BELOW_FLOOR` exactly when the severity is less severe than `severityFloor` says, and the same for `reclassify`. `mf-inv-6/flags-in-payload`: a `triage` whose payload flags raise the floor above its severity is refused, although the report's flags would have allowed it. |
| MF-INV-7 | `mf-inv-7/self-approval`: `approve_fix` by the proposer's id under role `approver` is `SELF_APPROVAL` (LC-02 seq 8). `mf-inv-7/self-waiver`: `waive_regression` by the proposer's id under role `approver` is `SELF_APPROVAL`. `mf-inv-7/after-reject-and-repropose`: after `reject_fix` and a new `propose_fix` by a newly assigned owner, the check uses the latest proposer. |
| MF-INV-8 | `mf-inv-8/now-before-event`: `clocks` with `now` one minute before the latest event time throws `NOW_BEFORE_EVENT`, including when the latest time belongs to a rejected event that is not last in the log (LC-04 seq 1 to 3 with `now` 2027-03-22T08:05Z). `mf-inv-8/elapsed-monotone`: for every golden log and a ladder of `now` values from the last event onward, each started clock's `elapsed_min` never decreases. `mf-inv-8/stopped-stays`: a clock that is `met`, `missed` or `cancelled` at one `now` has the same status, elapsed, target and due time at every later `now`. `mf-inv-8/boundary`: at `elapsed = target` the status is not `breached`; at `target + 1` it is (CK-03, CK-04). |
| MF-INV-9 | `mf-inv-9/integers`: every `target_min`, `elapsed_min` and `remaining_min` in every golden and seeded clock output satisfies `Number.isInteger`. `mf-inv-9/lint-floats`: `misfire:lint` fails on a planted float literal, `parseFloat`, `toFixed` and a bare `/` under a temporary copy of `src/lib/misfire/`. |
| MF-INV-10 | `mf-inv-10/lint-clean`: `misfire:lint` reports 0 problems on the real tree. `mf-inv-10/lint-catches`: it fails on each of a planted `new Date()`, `Date.now`, `Math.random`, `process.env`, `fetch`, and an import of `@/core`, `@/app`, `@/modules`, `next`, `@prisma/client`, `node:fs`. |
| MF-INV-11 | `mf-inv-11/rename`: with every type, severity, team, feature, fix kind, root cause and reason id (other than the two the PRD names in 6.6) replaced by a new id consistently in configuration, events and expected outputs, every lifecycle, clock, classification and routing golden case still matches. `mf-inv-11/no-literals`: no file under `src/lib/misfire/` contains a type, severity, team or feature id from `config/misfire/` as a string literal. |
| MF-INV-12 | `mf-inv-12/yardstick-rules`: every suite from `exportSuites` over the golden logs has exactly the keys `name`, `description`, `scorers`, `items`; every item exactly `id`, `input`, `expected`, `slices`; ids unique and non-blank; every `expected` non-empty with keys among the suite's scorer keys; every scorer key matches `[A-Za-z0-9_.+-]+`. `mf-inv-12/closed-only`: no item's provenance names an incident whose state is not `closed`; EX-01 has no item from `INC-0003` or `INC-0004`. `mf-inv-12/trace`: every item has exactly one provenance entry, naming an accepted `link_regression_case` event. `mf-inv-12/pattern-compiles`: every `must-not-contain` pattern compiles as a JavaScript `RegExp` with the `s` and `i` flags after removing the leading `(?s)`, matches a text without the strings and fails to match a text with one (a JavaScript stand-in; Yardstick itself is not run). |
| MF-INV-13 | `mf-inv-13/case-refused`: a case holding a sensitive term in any position and letter case is `CASE_INVALID` (LC-02 seq 11 and the unit cases). `mf-inv-13/export-clean`: the canonical JSON of every exported suite over the golden logs, lower-cased, contains no lower-cased sensitive term of any incident it draws from. `mf-inv-13/later-term`: LC-01 seq 1 to 5, then an `add_evidence` carrying the sensitive term `30 DAYS`: the event is `OK`, the case is still in `cases` with `tainted` true, a `close` after approval is `REGRESSION_REQUIRED`, and the case is not exported. |
| MF-INV-14 | `mf-inv-14/no-assist-argument`: `replay`, `severityFloor`, `route`, `clocks` and `exportSuites` have no parameter that accepts a suggestion, and `lifecycle.ts`, `classify.ts`, `routing.ts`, `clocks.ts` and `export.ts` do not import `assist.ts`. `mf-inv-14/source-fake`: every `suggestType` result, including the fallback, has `source` `"fake"`. `mf-inv-14/no-provider`: no file under `src/lib/misfire/` contains `anthropic`, `openai`, `api_key` or `apikey`, in any letter case. |
| MF-INV-15 | `mf-inv-15/always-a-team`: for every type, severity and feature, `route` returns a team in `teams.json`. `mf-inv-15/fallback-required`: a routing file whose last rule has conditions is `CONFIG_INVALID`. `mf-inv-15/override`: `triage` and `reassign` to an owner outside the routed team are `OVERRIDE_REASON_REQUIRED` without a reason and `OK` with one. |
| MF-INV-16 | `mf-inv-16/report-needs-evidence`: a `report` with `evidence` absent or empty is `EVIDENCE_REQUIRED` and the state stays `null` (LC-05). `mf-inv-16/count-monotone`: over every golden log and seeded sequences, `evidence_count` after each prefix never decreases. |

### The Phase 1 gate

Run each, and paste what it printed into `NEXT.md` and the pull request body:

```bash
npm run misfire:lint
npm run fixtures:check
npm run misfire:eval
npm run test:misfire
npm run lint
npm run typecheck
npm test
npm run build
npm run foundation:drift
```

The first four need no database and no generated Prisma client. The last five may not run in a cloud session
(`npm ci`'s `postinstall` cannot download the Prisma engine there; `npm test` needs Postgres): record the command
and the error and let CI, if the pull request has it, decide. Never write that one passed unless you saw it pass.

The gate passes when IMPLEMENTATION_PLAN "Phase 1" exit criteria 1 to 7 hold. If the first four are not all green,
the gate has failed: say so first in the notification and the pull request, and do not write `PHASE2_PLAN.md` as
though the phase were done.

### Risks

- **A transcription slip between the PRD and a fixture.** Each case carries its PRD id; a second pass reads every
  fixture against the PRD; the manifest freezes them.
- **Precedence of result codes.** The engine runs the eleven checks in one ordered list; `mf-inv-3/precedence`
  pins the order.
- **The shape of "flags in force", "severity in force", "owner in force" across `reopen`.** PRD 7.3 states each;
  LC-03 and CK-11 pin the closed-incident reopen. The dismissed-incident reopen has no worked example: test it from
  the text, and record any reading you had to make as a decision row.
- **Regex escaping.** One function, one rule, EX-02 as its known answer. The pattern is Python's dialect; the
  JavaScript check in `mf-inv-12/pattern-compiles` is a stand-in and is described as one.

## Decisions for Shane (Phase 1)

Defaults are in force (D-24); accepting them needs no reply.

1. **Fixture form.** (a) JSON files under `fixtures/golden/` with a hashed manifest. (b) Fenced blocks inside a
   Markdown document, extracted and hashed. **Default: (a)**, as intake-sla.
2. **A second implementation (an oracle).** (a) None in Phase 1: the time arithmetic is plain UTC minutes, checked
   by known answers and seeded properties. (b) A Python standard-library oracle in `tools/`, as intake-sla has for
   its business calendar. **Default: (a)**: the part an oracle earns its keep on, the calendar, is not in Misfire.
3. **CI for Phase 1.** (a) Extra steps in the template's existing `ci` job, if the workflow file is in the
   repository. (b) A separate job. **Default: (a)**.
4. **`permittedEvents` in Phase 1.** (a) Built and tested now, because Phase 2's screens need it and it belongs
   with the state machine. (b) Left for Phase 2. **Default: (a)**.
