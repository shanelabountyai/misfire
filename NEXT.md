# NEXT

## ▶ 2026-12-24 (cloud, scheduled build run, nobody watching): Phase 0 and Phase 1 built. **Pure engines only: no persistence, no screens. Not deployed.**

Branch `kickoff`, draft pull request [#1](https://github.com/shanelabountyai/misfire/pull/1), not merged, not marked ready.

**Next: Shane reads the pull request and answers the Phase 2 questions.** Phase 2 does not start before that
([`docs/misfire/PHASE2_PLAN.md`](docs/misfire/PHASE2_PLAN.md)).

### Built

- **Phase 0.** The saas-foundation v1.7.0 tree (copy commit `70d66a2`), name `misfire`, port 9700, `billing` removed by
  the template's recipe, template documents in `docs/template/`, the scope-honesty block in `README.md`,
  `FOUNDATION_PATCHES.md` ("None."). No template-owned file is patched.
- **Phase 1.** Eight configuration documents (`config/misfire/`), 40 golden cases (`fixtures/golden/`), the engines
  (`src/lib/misfire/`: canonical JSON, time, configuration, severity floor, routing, regression case, lifecycle replay,
  clocks, Yardstick export, fake assist), four commands (`misfire:lint`, `fixtures:check`, `misfire:eval`,
  `test:misfire`) and four CI steps that run them.
- Decision rows D-29 to D-34; items 17 and 18 added to PRD section 17; `PHASE2_PLAN.md`.

### Stubbed, deferred, or not there

- **The assist is a keyword matcher** (`FakeModel`). It makes no call and is not a model. Permanent (D-4).
- **Nothing can be reported or stored.** No table, action, route or page of Misfire's exists. Phase 2.
- **`npm run dev` shows the template's own pages,** nothing of Misfire's.
- `permittedEvents` is built and tested, and nothing uses it yet.
- `notifications`, `sso` and `apikeys` came with the template and are not wired to anything of Misfire's.

### Gate

At commit `b874dd0`, the last one that changes code. In the cloud session, as printed:

| Command | Result |
|---|---|
| `npm ci` | **exit 1** at `postinstall`: `Failed to fetch sha256 checksum at https://binaries.prisma.sh/... - 403 Forbidden`. Packages are installed; the Prisma client is not generated |
| `npm run misfire:lint` | `misfire:lint: 12 files under src/lib/misfire, 0 problems` |
| `npm run fixtures:check` | `fixtures:check: 16 files, 0 problems` |
| `npm run misfire:eval` | `misfire:eval: 40 cases (292 expected values), 40 match, 0 differ` |
| `npm run test:misfire` | `Test Files 29 passed (29)`, `Tests 260 passed (260)` |
| `npm run lint` | exit 0: `1 problem (0 errors, 1 warning)`, an unused parameter in `src/app/org-hooks.ts` left by the billing removal |
| `npm run typecheck` | **could not pass here**: 177 errors, none in Misfire's files; the missing modules are `@/generated/prisma/client` and `@/generated/prisma/enums` |
| `npm test` | **could not pass here**: `Test Files 39 failed, 33 passed (72)`, `Tests 355 passed (355)`. No Misfire file failed. The errors are the missing Prisma client and `Invalid environment: DATABASE_URL, AUTH_SECRET, APP_URL` |
| `npm run build` | **could not pass here**: `Turbopack build failed with 6 errors`, all `Can't resolve '@/generated/prisma/...'` |
| `npm run foundation:drift` | `foundation:drift: clean against v1.7.0 (modules removed: billing)`, against a local tag that is not pushed |

CI on the same commit ([run 51731237114](https://github.com/shanelabountyai/misfire/actions/runs/51731237114)), both jobs
`success`:

- `ci (off)`: install, lint, typecheck, the four Misfire commands (same totals as above), `prisma migrate deploy`,
  `npx vitest run` (`Test Files 72 passed (72)`, `Tests 645 passed | 20 skipped (665)`), Playwright against a production
  build (`13 passed`). The 20 skipped are in the template's `inv-29-33-rls.test.ts`: they run only with the repository
  variable `RLS_ENFORCE=1`. No Misfire test is skipped.
- `modules-removed`: `npm run foundation:check-modules`, which builds with every optional module removed.

The result for the final, documents-only commit is in the pull request body.

### Phase 1 exit criteria (IMPLEMENTATION_PLAN)

1. `misfire:eval` reproduces every golden case: 40 of 40.
2. Every test `PHASE1_PLAN.md` names for MF-INV-1 to MF-INV-16 exists and passes: 44 of 44, over 16 of 16 invariants, plus 2 more.
3. `misfire:lint` clean.
4. `fixtures:check` clean. The fixtures' commit (`016c233`) is older than the first engine commit (`97f6f91`).
5. The template's gate: table above; green in CI.
6. Phase 1's diff touches nothing under `prisma/`, `src/app/`, `src/core/` or `src/modules/`.
7. `PHASE2_PLAN.md`, this file and the pull request body are written. Stopped.

### Not verified

- **Yardstick was not run on the engines' output.** EX-01 matches the PRD's JSON, which the kickoff run loaded in
  Yardstick; the must-not-contain pattern is checked here with a JavaScript stand-in for Python's `re`.
- The golden cases check the engines against the PRD's text. They do not show that the rules suit a real desk.
- The rules on tainted cases and configuration errors have tests but no worked example in the PRD (as D-28 says).
- Port 9700 against the port table on your Mac.
- `PRD.md`'s opening still says "specified, not built": it was not rewritten to match the code.

### You:

- **You:** read pull request #1, then merge it or say what to change. No run merges it (D-10).
- **You:** answer the 6 questions at the end of `PHASE2_PLAN.md`; "defaults" is a complete answer. Questions 1 to 3
  shape the schema.
- **You:** look at PRD section 17, items 17 and 18: the only two added by this run. If you agree with 17, section 10 of the PRD needs
  one word.
- **You:** check port 9700 against the port table in `~/.claude/CLAUDE.md`, and add the row if it is free.
- **You:** add the misfire row to saas-foundation's `CLONES.md` (no run writes to that repository).
- **You:** on your Mac, for `foundation:drift`: `git tag v1.7.0 70d66a2` (local; do not push it).

## ▶ 2026-12-24 (cloud, scheduled kickoff run, nobody watching): PRD, kickoff kit and Phase 1 plan written. **Documents only. Nothing is built. Not deployed.**

Branch `kickoff`, draft pull request [#1](https://github.com/shanelabountyai/misfire/pull/1) ("misfire: PRD, kickoff kit and Phase 1 engines"), not merged.
`main` holds one commit (`2d274cc`, `README.md` only) and is never pushed again.

**Next: the Phase 0-1 build run continues on branch `kickoff`**, from [`KICKOFF.md`](KICKOFF.md) and
[`docs/misfire/PHASE1_PLAN.md`](docs/misfire/PHASE1_PLAN.md), adding its commits to the same pull request.

### State

- The repository holds documents only: no application code, no `package.json`, no foundation copy, no CI workflow.
- Misfire is specified: an AI incident desk whose incidents are replayed from an append-only event log, with rules
  held as data, three derived clocks, a close rule that demands a regression case or a recorded waiver, and an
  export in Yardstick's suite format.

### What was written

| File | What it is |
|---|---|
| [`docs/misfire/PRD.md`](docs/misfire/PRD.md) | Who it is for, roles, the state machine and result codes, classification and routing as data, clocks, the fix record, the close rule, the Yardstick export, 40 worked examples, MF-INV-1 to MF-INV-16, phases with acceptance criteria, 16 Decisions for Shane |
| [`CLAUDE.md`](CLAUDE.md) | What it is, read-first order, honesty rules, architecture rules, working rules |
| [`KICKOFF.md`](KICKOFF.md) | The build run's exact start instructions: branch, foundation tag and commit, Phase 0 steps, gate commands, hand-off |
| [`docs/misfire/PHASE1_PLAN.md`](docs/misfire/PHASE1_PLAN.md) | Phase 0 and Phase 1 task by task: files, each engine's inputs and outputs, the tests per invariant, the gate |
| [`docs/misfire/IMPLEMENTATION_PLAN.md`](docs/misfire/IMPLEMENTATION_PLAN.md) | Phases 0 to 3 and their gates |
| [`docs/misfire/BACKLOG.md`](docs/misfire/BACKLOG.md) | Cards for every phase |
| [`docs/misfire/DECISIONS.md`](docs/misfire/DECISIONS.md) | D-1 to D-28 |
| `NEXT.md` | This file |

### What was read, and what was not verified

- **Read in this run** (plain shallow clones, read-only): saas-foundation at tag `v1.7.0` (commit `4938406…`:
  `README.md`, `FOUNDATION_VERSION`, the top of `CHANGELOG.md`, the section headings of `FOUNDATION_SPEC.md`,
  `CLONES.md`, `scripts/new-project.ts`, `scripts/foundation-drift.ts`, `.github/workflows/ci.yml`); intake-sla
  (`CLAUDE.md`, `README.md`, the top of `NEXT.md`, `FOUNDATION_PATCHES.md`, `package.json`, `IMPLEMENTATION_PLAN.md`,
  `PHASE-1-PLAN.md`, the headings of its PRD, `DECISIONS.md` D-001 to D-063 in part); yardstick at commit `49756c3`
  (`README.md`, `docs/PRD.md`, `docs/KICKOFF.md`, `fixtures/suites/*.yaml`, `src/yardstick/models.py`,
  `suite_io.py`, five scorers).
- **Not read in full:** `FOUNDATION_SPEC.md` (headings only), intake-sla's PRD body, Yardstick's `DECISIONS.md` and
  `examples/`. Statements about the template's rules in `CLAUDE.md` ("Foundation rules") are taken from intake-sla's
  `CLAUDE.md`, not checked against the template's source.
- **Yardstick's case format: read, not assumed.** The PRD's EX-01 suite was loaded with Yardstick's own
  `load_suite` (Python 3.13.18 with `pydantic`, `pyyaml` and `jsonschema` installed in the session; Yardstick pins
  3.12, so this is not its supported setup). It printed
  `loaded misfire-support-assistant 2 items; scorers ['contains-all', 'must-not-contain', 'refusal-expected']`.
  Its items were scored with Yardstick's own scorers against five invented outputs: an answer with "30 days" and no
  "90 days" passed both checks; two answers containing "90 Days" / "90 days" (one across lines) failed
  `must-not-contain`; a refusal passed `refusal-expected: true`; an answer that printed the address failed it. The
  script was not committed. **Not done:** no `yardstick run` against a target, and nothing of Misfire's was run,
  because nothing is built.
- **Worked examples:** an independent agent recomputed all 40 from the PRD text alone: 246 expected values compared,
  246 matched, 0 differed (D-28). The rules added after its review (tainted cases, validation details) have no
  worked example.
- **Not verified:** port 9700 against the port table on your Mac; whether the build session can run `npm ci`,
  generate the Prisma client, run Postgres or push a workflow file; the `npx tsx -e` line in `KICKOFF.md` 3.5;
  whether a local tag makes `foundation:drift` run here as it did in intake-sla.
- **Run note:** the session had no `add_repo` tool; the repository was already in scope and the push worked (D-5).
  No model-fit check was made before the run (D-6). The first eight document commits carry their attribution
  lines directly under the subject, with no blank line; they were pushed that way and not rewritten.

### Gate check (documents only; nothing to build or test)

Checked with a throwaway script (not committed), on the branch as pushed; as printed:

- 1. files: 8 of 8 named in SCOPE exist
- 2. invariants: 16 in the PRD (MF-INV-1 to MF-INV-16); 16 have one or more named tests in PHASE1_PLAN.md; 44 named tests in all
- 3. relative links: 20 checked, 20 resolve
- 4. KICKOFF.md names the branch, the foundation tag and the gate commands: yes

The same script found 28 decision rows and no `D-` reference in the kit to a row that does not exist.

### Undecided: 16 Decisions for Shane (PRD section 17), each with a default in force

1 port 9700 · 2 wall-clock time, nothing pauses · 3 resolution clock runs against the most severe target before
triage · 4 no severity below the floor · 5 separation of duties · 6 close rule edges · 7 export closed incidents
only · 8 three expectation kinds · 9 reopen starts a new cycle · 10 root-cause categories · 11 role mapping
(Phase 2) · 12 invariant names `MF-INV-n` · 13 Yardstick not in CI · 14 modules kept · 15 no run merges · 16 the
illustrative numbers. Plus four Phase 1 plan defaults (`PHASE1_PLAN.md`, end).

### You:

- **You:** read PRD section 17 before the build run starts (about three hours after this run). To change a default,
  add a row to `docs/misfire/DECISIONS.md` on `kickoff` naming the row it replaces; if the changed rule is used by a
  worked example, the example has to be re-derived first. No reply means the defaults stand.
- **You:** check port 9700 against the port table in `~/.claude/CLAUDE.md`, and add the row if it is free.
- **You:** after Phase 0, add the misfire row to saas-foundation's `CLONES.md` (no run writes to that repository).
- **You:** do not merge the pull request until the build run has added Phase 0 and Phase 1 and you have read its
  gate output.
