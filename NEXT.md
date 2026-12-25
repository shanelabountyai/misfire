# NEXT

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
