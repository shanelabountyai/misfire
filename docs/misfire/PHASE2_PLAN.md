# Misfire Phase 2 plan: persistence and screens

Written at the Phase 1 gate. **Nothing here is built.** Scope and exit criteria:
[`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) "Phase 2" and [`PRD.md`](PRD.md) section 14. A row in
[`DECISIONS.md`](DECISIONS.md) beats this plan. Read [`../template/FOUNDATION_SPEC.md`](../template/FOUNDATION_SPEC.md)
sections 4 to 8 first. The shape follows intake-sla's Phase 2 on the same template version.

## Start conditions

1. Shane has read pull request #1 and merged it, or has said in `DECISIONS.md` that Phase 2 may stack on `kickoff`.
2. The questions at the end are answered, or their defaults accepted. **1, 2 and 3 shape the schema**: settle them first.
3. CI was green on the last commit of `kickoff`.
4. The session can generate the Prisma client and run Postgres 17. The build run's cloud session could not do the first;
   without both, every step here is checked by CI alone, one push at a time.

## 2a: persistence

| Step | What | Files |
|---|---|---|
| 2.1 | Models: `Incident` (the `INC-` id, unique per org; reporter; `reportedAt` as a date of fact; the configuration versions it is read under), `IncidentEvent` (`seq`, `type`, `at` as a PRD time string, actor id, role and team copied in, `payload` JSON, `recordedAt`), `MisfireProfile` (desk role and team per membership, D-22), `MisfireConfigVersion` (kind, version, document). Each has `orgId`. No state, severity, owner, due-time or clock column. Back-relations in `core.prisma` only on lines ending `// app` | `prisma/schema/misfire.prisma`, `prisma/schema/core.prisma` |
| 2.2 | Migrations: tables; triggers that refuse UPDATE and DELETE on `IncidentEvent` and `MisfireConfigVersion`; unique `(incidentId, seq)`; policies from `npm run rls:policies`. Do not let `prisma migrate diff` drop the billing tables the template's migrations still create (intake-sla D-042) | `prisma/migrations/` |
| 2.3 | Structure tests: scan the schema for a forbidden column; `orgId`, policy, export entry and harness row for each table; only the store inserts an event | `tests/misfire/structure.test.ts` |
| 2.4 | The time edge: an instant from `src/core/clock.ts` to a PRD time string, seconds dropped, outside `src/lib/misfire/`. Known-answer test | `src/app/misfire/edge.ts` |
| 2.5 | Configuration store: version 1 seeded from `config/misfire/`; an incident is always read under the versions recorded at its report. Test: a later version leaves an old incident's output byte-identical | `src/app/misfire/config-store.ts` |
| 2.6 | The incident store. `append`: in one `withOrg` transaction, lock the incident row, read its events, add the new one with the next `seq`, the actor from the profile and "now" from the clock, `replay`, insert it whatever its code, `audit()` an accepted one without its payload. `view`: `replay` plus `clocks`. The code is worked out on read, not stored | `src/app/misfire/store.ts` |
| 2.7 | Server actions built by `orgAction`, one per event type, each calling `append` | `src/app/o/[org]/misfire/actions.ts` |
| 2.8 | Export hooks and harness rows | `src/app/export-hooks.ts`, `tests/fixtures/app.ts` |
| 2.9 | Integration tests: the trigger; every golden lifecycle log through the store gives what `misfire:eval` gives; two appends at once get two `seq` values; another org's incident is `notFound()`; the template's invariants with the new actions | `tests/integration/misfire-*.test.ts` |
| 2.10 | Gate 2a: structure tests, golden logs through the store, template invariants, CI green. Record it | `NEXT.md` |

A rejected report leaves an incident with no accepted report (`state` is `null`). The action checks the form before it
appends, so an ordinary mistake on the form is corrected there and does not create one.

## 2b: screens

Under `src/app/o/[org]/misfire/`. Every page awaits `requireOrg` first and offers only what `permittedEvents` returns.

| Step | Screen |
|---|---|
| 2.11 | Report a misfire, with the type suggestion labelled as a fake model's; works with the assist off |
| 2.12 | Triage queue: floor and suggested team shown with the rule ids that gave them; the triager decides |
| 2.13 | Incident page: state, the three clocks, due time, evidence, fix record, cases (tainted ones marked), the event log with codes, permitted actions |
| 2.14 | Owner queue and approver queue |
| 2.15 | Export page: one suite and one provenance file per feature, byte for byte `exportSuites` as canonical JSON plus one newline |
| 2.16 | Desk view: open incidents by severity and clock status, worked out on read |
| 2.17 | Checks: words and not colour alone; no sideways scroll at 390 px; `PHASE3_PLAN.md`; stop. Shane merges, because of the migrations |

## Risks

- **Sensitive text at rest.** `observed_output` and `sensitive_terms` hold the leaked text itself. Keep both out of audit
  rows, log lines and the regression export, and give the page only to people who may read the incident (question 3).
- **Two appends at once** would read the same log and take the same `seq`: the row lock, with the unique key behind it.
- **The clock moving back** between two appends gives `OUT_OF_ORDER` to an honest event. Seconds are dropped, so it takes
  a step of a minute or more. The event is recorded and the person sends it again; the store does not adjust a time.
- **Replay cost** grows with a log's length and with the number of incidents on the desk view. Not measured. Measure it
  before adding any cache: a cache of state is a stored derived value.

## Questions for Shane

Each has a default. Accepting all of them needs only "defaults".

1. **Which configuration is an incident read under?** (a) The versions current at its report, for its whole life.
   (b) The current versions, so a changed target can turn an old `met` into `missed`. **Default: (a)**.
2. **How many desk roles may one person hold?** (a) One per membership, so a triager cannot also report (D-27).
   (b) Several, choosing which one they act in; self-approval is still refused, because it compares people and not
   roles. **Default: (a)**, the stricter; on a small team (b) is likely what you want.
3. **Who may read an incident?** (a) Its reporter, and anyone with a desk role; for others it is `notFound()`.
   (b) Every member of the organisation. **Default: (a)**: a `leaked` incident repeats the leak.
4. **What does the organisation's data export hold for events?** (a) Every payload with `sensitive_terms` removed.
   (b) Payloads whole. **Default: (a)**. The evidence text can still contain the leak either way.
5. **Is configuration editable on screen in Phase 2?** (a) No: seeded once and shown read-only. (b) Yes, each change a
   new version. **Default: (a)**: it keeps the phase smaller, and the version table is there for later.
6. **One pull request or two?** (a) Two, 2a then 2b, with the gate between them. (b) One. **Default: (a)**: 2a carries
   the migrations and can be read alone.
