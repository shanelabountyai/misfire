# Misfire: backlog

One card per piece of work, for every phase. A card is done when its "Done when" is true and recorded in
`NEXT.md`. Phase 0 and 1 cards are expanded task by task in [`PHASE1_PLAN.md`](PHASE1_PLAN.md); Phase 2 and 3 cards
are refined in their own plans at the gate before them. Scope: [`PRD.md`](PRD.md). Gates:
[`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md).

Status key: **done**, **next**, **later**. Phase 0 and 1 gate results are in [`NEXT.md`](../../NEXT.md).

## Kickoff (documents only)

| Card | What | Done when | Status |
|---|---|---|---|
| K-1 | PRD | `docs/misfire/PRD.md` on `kickoff` | done |
| K-2 | Kit: `CLAUDE.md`, `KICKOFF.md`, `NEXT.md`, `DECISIONS.md`, this file, the implementation plan | all on `kickoff` | done |
| K-3 | Phase 0 and 1 plan | `docs/misfire/PHASE1_PLAN.md` on `kickoff` | done |
| K-4 | Draft pull request from `kickoff` to `main` | open, draft, unmerged | done |

## Phase 0: clone setup

| Card | What | Done when | Status |
|---|---|---|---|
| P0-1 | Fetch saas-foundation at tag v1.7.0 and check the commit | the commit is `4938406…` as `KICKOFF.md` states, or the run stops Phase 0 and says what it found | done |
| P0-2 | Tree copy, one commit, kit files untouched | Phase 0 exit criterion 3 | done |
| P0-3 | `new-project` for `misfire` on port 9700 | `package.json` name is `misfire`; scripts use 9700 | done |
| P0-4 | Remove `billing` by the template's recipe | `foundation:drift` accepts the result | done |
| P0-5 | Template documents to `docs/template/`; leftovers not copied | no `audit/`, `spikes/`, `CLONES.md`, `docs/audits/` in the tree | done |
| P0-6 | `README.md`: scope-honesty block and "specified, not built" status line | the block is the text in `KICKOFF.md`, verbatim | done |
| P0-7 | `FOUNDATION_PATCHES.md` | exists, lists no patch unless one was needed | done |
| P0-8 | Phase 0 gate | every exit criterion passed or recorded as could not run | done |

## Phase 1: pure domain engines

| Card | What | PRD | Done when | Status |
|---|---|---|---|---|
| P1-1 | Scripts: `test:misfire`, `misfire:lint`, `misfire:eval`, `fixtures:check` | 14 | the four commands exist; `misfire:eval` prints `0 cases` before fixtures are wired | done |
| P1-2 | Illustrative configuration | 6 | eight files under `config/misfire/`, exactly as the PRD prints them | done |
| P1-3 | Golden fixtures and manifest, before any engine | 5.1, 6.8, 9, 11.3, 12 | committed; `fixtures:check` clean | done |
| P1-4 | Canonical JSON | 4 rule 8 | key-reorder test passes | done |
| P1-5 | Time | 5 | TM-01 to TM-06 match | done |
| P1-6 | Configuration loading and validation | 6 | each invalid document is refused with `CONFIG_INVALID` | done |
| P1-7 | Severity floor | 6.2 | CL-01 to CL-06 match | done |
| P1-8 | Routing | 6.4 | RT-01 to RT-04 match | done |
| P1-9 | Regression-case validator and escaping | 10 | the case tests pass; EX-02 matches | done |
| P1-10 | Lifecycle replay | 7 | LC-01 to LC-05 match, code by code | done |
| P1-11 | Clocks | 8 | CK-01 to CK-12 match | done |
| P1-12 | Export in Yardstick's format | 11 | EX-01 matches byte for byte | done |
| P1-13 | Fake assist | 12 | AI-01 to AI-05 match | done |
| P1-14 | Invariant tests MF-INV-1 to MF-INV-16 | 13 | every test named in `PHASE1_PLAN.md` exists and passes | done |
| P1-15 | `misfire:lint` complete | 4 rules 1, 2 | a planted violation fails it; the real tree passes | done |
| P1-16 | Phase 1 gate, `PHASE2_PLAN.md`, hand-off | 14 | gate recorded; stop | done |

## Phase 2: persistence and screens

| Card | What | Done when | Status |
|---|---|---|---|
| P2-1 | Schema: `Incident`, `IncidentEvent`, desk profile, configuration versions | structure tests pass | later |
| P2-2 | Append-only trigger on `IncidentEvent` | UPDATE and DELETE are refused in an integration test | later |
| P2-3 | RLS policies, export hooks, harness rows | the template's invariants pass | later |
| P2-4 | Store: append with "now" from the template clock; read by replay | golden logs through the store equal `misfire:eval` | later |
| P2-5 | Configuration pinned per incident | a later configuration change leaves an old incident's output byte-identical | later |
| P2-6 | Server actions, one per event, with the role mapping of D-22 | each action records the engine's code | later |
| P2-7 | Screen: report a misfire, with the labelled fake suggestion | works with the assist off | later |
| P2-8 | Screen: triage queue (floor and routing suggestion shown; the triager decides) | | later |
| P2-9 | Screen: incident page (state, three clocks, due time, event log with codes, permitted actions only) | | later |
| P2-10 | Screens: owner queue and approver queue | | later |
| P2-11 | Screen: export page, one suite file per feature | the download equals `exportSuites` output | later |
| P2-12 | Screen: desk view (open incidents by severity and clock status) | every figure is derived on read | later |
| P2-13 | 390 px and words-not-colour checks | recorded per page | later |
| P2-14 | Phase 2 gate, `PHASE3_PLAN.md` | stop; Shane merges (migrations) | later |

## Phase 3: loop proof, demo seed and closeout

| Card | What | Done when | Status |
|---|---|---|---|
| P3-1 | Deterministic synthetic demo organisation | idempotent; refuses a cloud database | later |
| P3-2 | Example suites under `examples/` with the command that wrote them | regenerating changes nothing | later |
| P3-3 | Manual Yardstick check, written up (D-25) | recorded as run by a named person on a date, or as not run | later |
| P3-4 | e2e: the LC-01 journey through the screens | passes under a fixed test clock | later |
| P3-5 | `docs/DEMO.md` click-through | every step works on the seeded data | later |
| P3-6 | README around the product; scope-honesty block unchanged | every number has its command beside it | later |
| P3-7 | Closeout note: built, verified and how, not verified | written | later |

## Not planned (PRD section 15)

Automatic detection, log ingestion, notifications, live model calls, running Yardstick, case withdrawal, duplicate
merging, attachments, calendars and pauses, billing, deployment. A card for any of these needs a decision row
first.
