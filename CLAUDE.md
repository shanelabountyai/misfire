# CLAUDE.md — misfire

Misfire is an AI incident desk. When an AI feature gives a bad output (wrong, unsafe, off-brand, leaked,
hallucinated), someone reports it with the evidence; the desk classifies it (type, severity), routes it to an owner
with a due time, tracks the fix, and will not close the incident without a regression case for an eval harness or
a recorded reason why none applies. The regression cases are exported in the suite format of Shane's eval harness,
Yardstick. A learning and portfolio project by Lab Intelligence, on a tree copy of saas-foundation v1.7.0.
**Synthetic data only. Not deployed. The AI assist runs on a fake model with a template fallback, permanently in
this repository.** Once `README.md` has its scope-honesty block (Phase 0 adds it; the text is in `KICKOFF.md`), keep
that block verbatim.

Read first, in order: `NEXT.md` (session state; the top section is the latest run), `docs/misfire/DECISIONS.md`
(authoritative; outranks the PRD), `docs/misfire/PRD.md` (what), `docs/misfire/IMPLEMENTATION_PLAN.md` (phases and
gates), `KICKOFF.md` (how a build run starts), `docs/misfire/PHASE1_PLAN.md` (Phase 0 and 1, task by task),
`docs/misfire/BACKLOG.md` (the cards).

## Honesty rules

1. **No invented numbers.** No statistics, benchmarks, incident rates, time-saved figures, percentages or adoption
   figures unless a command in this repository printed them, and then with the command. A value chosen for an
   example is labelled illustrative. The targets, thresholds, rules and keywords in `config/misfire/` are
   illustrative and say so.
2. **No testimonials, logos, quotes, customers or users.** There are none.
3. **Synthetic data only.** Invented people and companies, addresses on `example.com`. Never a real name, company,
   address, incident or export in the repository, a fixture or a test.
4. **Not deployed.** Never write "live", "launched", "in production", "customers" or "users" about Misfire. ("In
   production" may describe the invented AI feature an example incident is about, never Misfire.) Do not create
   hosting projects, accounts, domains, environment variables or secrets. `.env.example` holds names only.
5. **The fake stays a fake.** No provider SDK, no AI SDK, no API key, no live model call: not locally, not in CI,
   not in a test. Output from `FakeModel` is never presented as model output or as accuracy.
6. **Nothing is sent.** No live email, SMS, chat message or webhook. A notice is a row a person reads.
7. **Say what a test shows.** "N golden cases match" is a fact; "correct" and "catches every regression" are not.
   The limits are in PRD section 16.
8. **Report what could not run.** If a command cannot run in this session, record the command and the error in
   `NEXT.md` and the pull request. Never write that something passed unless you saw it pass.
9. **The thesis is Shane's working thesis, not a finding.** Misfire reports no figure for it. A count of root
   causes over invented incidents shows nothing about real programs; never present one as evidence.
10. **No biography here.** Copy about Shane or Lab Intelligence beyond "built by Lab Intelligence" is his to write.

## Architecture rules

1. **Pure engines take `now` as an argument.** `src/lib/misfire/` imports only itself and `zod`. No clock,
   randomness, network, environment, database, Next.js, `@/core`, `@/modules` or `@/app`. `misfire:lint` enforces it.
2. **Integers for durations.** Whole minutes; proportions in basis points. No float, `parseFloat` or `toFixed` in an
   engine. `Date` is not used under `src/lib/misfire/`: a time is a `YYYY-MM-DDTHH:MMZ` string turned into integer
   minutes by civil-date arithmetic.
3. **Nothing derived is stored.** An incident stores its events. State, cycle, severity, owner, clocks, due times
   and statuses are computed on read. No table gains a state, severity, owner, due-time or clock column. A date of
   fact may be stored.
4. **The event log is append-only.** No code path edits or deletes an incident event; from Phase 2 a database
   trigger refuses it. State changes only through the one `replay` function.
5. **Every event gets exactly one result code from the closed set, in the PRD's precedence,** and a rejected event
   is still recorded. A new code needs a `DECISIONS.md` row first.
6. **Rules are data.** No type, severity, team, feature, target, reason or keyword is hard-coded in an engine.
7. **Code decides; the assist only suggests.** Assist output never sets a type, severity, owner, state or clock.
8. **The close rule is not negotiable.** `close` is accepted only with a regression case or a waiver in the current
   cycle (PRD 7.6). Do not add a way round it.
9. **Deterministic.** The same events, configuration and `now` give byte-identical canonical JSON.
10. **Golden values are frozen.** Expected values come from the PRD's worked examples. If an engine and a golden
    case disagree, stop and show both derivations in `NEXT.md`. Never edit an expected value, and never delete,
    skip or weaken a test, invariant or gate, to get green.
11. **Template-owned paths are never edited** (`src/core/**`, `src/modules/**`, `prisma/schema/core.prisma` and the
    module schema files, template migrations, `tests/invariants/**`, `scripts/foundation-*.ts`, the template's
    security routes, `src/proxy.ts`; the full list is `OWNED` in `scripts/foundation-drift.ts`).
    `npm run foundation:drift` must pass. An unavoidable patch goes in `FOUNDATION_PATCHES.md` with a decisions row.

## Where Misfire's own code lives

`src/lib/misfire/` (pure engines), `config/misfire/` (illustrative rule data), `fixtures/golden/` (golden cases),
`tests/misfire/` (engine tests; invariants in `tests/misfire/invariants/`), `scripts/misfire/` (lint, eval,
fixture check), and from Phase 2 `prisma/schema/misfire.prisma` and `src/app/o/[org]/misfire/`. Misfire's
invariants are `MF-INV-1` to `MF-INV-16`; the template's are `INV-01` to `INV-42` in `tests/invariants/`. Do not
mix the two.

## Foundation rules (the template's, from Phase 2)

- Every page and route handler awaits `requireOrg` first. Every server action is built by `orgAction`; a row from
  another org is `notFound()` before any other answer.
- Every org-owned table has `orgId`, an RLS policy (`npm run rls:policies`), an entry in `src/app/export-hooks.ts`
  and a harness row in `tests/fixtures/app.ts`.
- In route and store code "now" comes from `src/core/clock.ts` and is passed into the engines.

These are as intake-sla's `CLAUDE.md` states them for the same template version; read the template's
`FOUNDATION_SPEC.md` (in `docs/template/` after Phase 0) before Phase 2.

## Working rules

- **Phase gate.** Do not start a phase until the previous phase's exit criteria pass. Phases: 0 clone setup, 1 pure
  engines and fixtures, 2 persistence and screens, 3 loop proof, demo seed and closeout.
- **Fixtures first, then the failing test, then the code.**
- **One working branch per run and a draft pull request. Never force-push. Never commit to or push `main`.** No run
  merges a pull request or marks one ready until Shane says otherwise in `DECISIONS.md` (D-10).
- Small commits, one concern each, naming their files. Never `git add -A` (the Phase 0 tree copy adds its
  top-level paths by name).
- **No new dependency in an unattended run.** Write the small thing yourself and record the choice. Specifically
  not: a date library, a state-machine library, a rules engine, a YAML library, any provider SDK, any AI SDK.
- **Judgment calls** go in `docs/misfire/DECISIONS.md` as the next `D-` row and in the pull request body. Never
  edit or renumber an existing row. When the spec is ambiguous, take the stricter reading, record it, and add it to
  the PRD's "Decisions for Shane".
- **Decisions made in chat:** when Shane decides something outside this repository, the next session records it in
  `DECISIONS.md` (who, when, the options) before building on it. A question already answered there is not asked
  again.
- **Cloud sessions** may not be able to download the Prisma engine or Playwright browsers, or start Postgres. Record
  exactly what could not run; CI decides. Do not work around it beyond what the template documents.
- End every session by updating `NEXT.md`: what was built, what was decided, what is open, the gate output as
  printed, and Shane's hand steps, each starting "You:".

## Cross-repo rules (Shane's, all build-log repos)

- Never call Notion, Stripe or Postman from unattended runs. GitHub (git and the `gh` CLI) is the only outside
  service an unattended run uses.
- Cloud builds of LLM phases use a fake model and a template fallback, no API key.
- No invented numbers, metrics or testimonials. Briefs carry an "At a glance" block.
- Other repositories (saas-foundation, intake-sla, yardstick) are read-only references: never push, branch, comment
  or open a pull request there.

## Stack

TypeScript on a tree copy of saas-foundation v1.7.0 (Next.js 16, Prisma 7, PostgreSQL 17, vitest, Playwright),
Node 22: as the template's `package.json` states at that tag. Port **9700**, proposed (D-2). No shared git history
with the template: upgrades are hand ports. **Until Phase 0 is done, this repository holds documents only.**

## Commands

From the template, after Phase 0: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
`npm run foundation:drift`, `npm run foundation:check-modules`, `npm run test:e2e`.

Created in Phase 1:

- `npm run test:misfire` — `vitest run tests/misfire`: engine and invariant tests; need no database
- `npm run misfire:lint` — fails on a forbidden import or token under `src/lib/misfire/`
- `npm run misfire:eval` — runs every golden case, prints one line per case plus totals, exits non-zero on any
  difference
- `npm run fixtures:check` — verifies the recorded hashes of `fixtures/golden/` and `config/misfire/`

## Definition of done (any task)

Tests green, or recorded as "could not run here" with the command and error. `misfire:eval` matches every golden
case. `misfire:lint` and `fixtures:check` clean. `DECISIONS.md` updated if a rule changed. `NEXT.md` updated.
Numbers, not adjectives, in commit messages and the pull request.
