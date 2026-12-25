# Misfire: implementation plan

Implements [`PRD.md`](PRD.md). [`DECISIONS.md`](DECISIONS.md) outranks both. Each phase stops at its gate. No phase
starts while the previous phase's exit criteria fail. Cards for every phase are in [`BACKLOG.md`](BACKLOG.md).

No size or duration is given for any phase: none has been measured.

| Phase | Scope | Branch | Run |
|---|---|---|---|
| kickoff | PRD, kit, Phase 1 plan (documents only) | `kickoff` | done: the kickoff run |
| 0 | Clone setup | `kickoff` | the build run |
| 1 | Pure domain engines and fixtures | `kickoff` | the build run, straight after Phase 0 |
| 2 | Persistence and screens | a new branch, named when Shane starts it | not scheduled |
| 3 | Loop proof, demo seed and closeout | a new branch | not scheduled |

Phase 0 and Phase 1 share the kickoff branch and its one draft pull request, because that is how the build run was
set up. Start instructions: [`../../KICKOFF.md`](../../KICKOFF.md). Task by task:
[`PHASE1_PLAN.md`](PHASE1_PLAN.md).

## Phase 0: clone setup

**Scope.** Copy the saas-foundation v1.7.0 tree (no shared history, D-1, D-9). Run the template's `new-project`
for `misfire` on port 9700. Remove `billing` by the template's recipe. Move the template's own documents to
`docs/template/`. Add the scope-honesty block to `README.md`. Create `FOUNDATION_PATCHES.md`.

**Exit criteria (the Phase 0 gate).**

1. `FOUNDATION_VERSION` reads `v1.7.0`, and the tree-copy commit's template-owned paths are identical to the tag
   (`npm run foundation:drift` prints clean, with `billing` removed), or the command and its error are recorded.
2. `git ls-files | grep -iE "\.env|secret|credential|\.pem$|\.key$"` lists only `.env.example` and template source
   files whose names contain those words.
3. None of `CLAUDE.md`, `KICKOFF.md`, `NEXT.md` or any file under `docs/misfire/` was replaced by a template file.
4. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`: each either passed, with its printed result
   recorded, or is recorded as "could not run here" with the command and the error. If the pull request has CI,
   its result is recorded too.
5. Nothing was deployed; no hosting project, account, environment variable or secret was created.

## Phase 1: pure domain engines

**Scope.** Everything under `src/lib/misfire/`: time, configuration loading, the severity floor, routing, the
regression-case validator, the lifecycle replay, the three clocks, the export, the fake assist. Illustrative
configuration under `config/misfire/`. Golden fixtures transcribed from the PRD's worked examples **before** any
engine code. No database write, no schema, no route, no page. No dependency added.

**Exit criteria (the Phase 1 gate).**

1. `npm run misfire:eval` reproduces every golden case exactly and prints the count.
2. `npm run test:misfire` passes, including every test `PHASE1_PLAN.md` names for MF-INV-1 to MF-INV-16.
3. `npm run misfire:lint` is clean.
4. `npm run fixtures:check` is clean, and the golden fixtures' commit is older than the first commit that adds a
   file under `src/lib/misfire/`.
5. The template's gate is unchanged: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
   `npm run foundation:drift`, each passed or recorded as could not run, with the command and the error.
6. `git diff --stat` for the phase touches nothing under `prisma/`, `src/app/`, `src/core/` or `src/modules/`.
7. `docs/misfire/PHASE2_PLAN.md` is written, `NEXT.md` and the pull request body are updated. Stop.

## Phase 2: persistence and screens

**Scope.** `prisma/schema/misfire.prisma`: `Incident`, `IncidentEvent` (append-only, with a trigger), a desk
profile per membership (D-22), and versioned configuration documents so that an incident is always read under the
configuration it was reported under. RLS policies, export hooks, harness rows. A store that appends events with
"now" from `src/core/clock.ts`, turns it into a PRD time string at the edge, and reads by replaying through the
Phase 1 engines. Server actions built by `orgAction` for every event. Screens under `src/app/o/[org]/misfire/`:
report a misfire (with the fake's type suggestion, labelled), triage queue, incident page, owner queue, approver
queue, export page, desk view.

**Exit criteria.**

1. Structure tests: no model has a state, severity, owner, due-time or clock column; state changes only through
   `replay`; every org-owned table has `orgId`, an RLS policy, an export entry and a harness row.
2. `IncidentEvent` refuses UPDATE and DELETE (an integration test expects the trigger's exception).
3. Every golden lifecycle log, written through the store and read back, gives the same output as `misfire:eval`.
4. A person outside the incident's organisation gets `notFound()`, identical to a missing id.
5. The template's invariants pass with the new actions discovered by the harness.
6. Screens: every status is a word, not colour alone; pages fit 390 px wide with no sideways page scroll; the
   incident page offers only the events `replay` would accept from that viewer; the suggestion is labelled as
   coming from a fake model; the app works with the assist off.
7. CI green, including `prisma migrate deploy` on Postgres 17. `PHASE3_PLAN.md` written. Stop. The pull request
   touches migrations, so Shane merges it.

Phase 2 is large. Its own plan, written at the Phase 1 gate, may split it into 2a (persistence) and 2b (screens)
with a gate between; that split is a decision row, not a change to this document's scope.

## Phase 3: loop proof, demo seed and closeout

**Scope.** A synthetic demo organisation (an invented company, invented people on `example.com`) with incidents in
every state, generated deterministically from a fixed "today". The exported suite files for that data committed
under `examples/`, with the command that wrote them. A manual, written check that an example suite loads in
Yardstick (D-25). An end-to-end test of the LC-01 journey. `docs/DEMO.md`. README rewritten around the product with
the scope-honesty block unchanged. A closeout note.

**Exit criteria.**

1. The seed is idempotent and refuses a cloud database, as the template's seed does.
2. The e2e journey passes under a fixed test clock: report, triage, fix, link a case, approve, close, and the case
   is in the export.
3. Every number in the README and the demo script was printed by a command in the repository, named beside it.
4. The Yardstick check is recorded as run by a named person on a named date, or as not run.
5. Full gate green in CI.

## Risks

| Risk | Mitigation |
|---|---|
| A hand-derived expected value is wrong | The PRD shows the arithmetic; a throwaway script and an independent agent recomputed the examples (D-28); a disagreement between engine and example stops the run |
| The rules are consistent but not what a real desk wants | The sixteen numbered Decisions for Shane; every rule is data or a named decision |
| Hand-rolled civil-date arithmetic is subtly wrong | Known-answer tests (TM-01 to TM-06, leap years, year ends) and seeded properties |
| Yardstick's suite format changes | The export is one module with one golden example; the PRD names the commit it was read at |
| The build session cannot install, generate the Prisma client or push a workflow file | Record it; the Phase 1 engine tests need none of those (D-26) |
| The Phase 0 tree copy overwrites the kit | Phase 0 exit criterion 3; `KICKOFF.md` lists the paths that must survive |
| The template moves on | `FOUNDATION_VERSION` pins v1.7.0; upgrades are hand ports with no shared history |
