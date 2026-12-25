# Fixtures

`golden/` holds the PRD's worked examples, one JSON file per family, transcribed from
[`docs/misfire/PRD.md`](../docs/misfire/PRD.md). Every person, company, address and incident is invented.

Each case is `{ id, prd, input, expected }`: `id` is the PRD's id and `prd` the section it comes from. `expected` states
only what the PRD states; a field the PRD is silent on is left out and not checked. Payload text the PRD leaves open
("any non-empty string") is written out in full.

| File | Input | Expected |
|---|---|---|
| `time.json` | a function name and its arguments | the value |
| `classify.json`, `routing.json` | the engine's input | the engine's output |
| `lifecycle.json` | an incident id and its whole event log | one result code and one state per event; `final` holds other stated fields of the replayed incident |
| `clocks.json` | a lifecycle log by id and a prefix length (CK-08 has its own log), and one or more `now` values | `reads`: one entry per `now` |
| `export.json` | EX-01: lifecycle logs by id. EX-02: a `must_not_contain` list | the suites and provenance; the pattern |
| `assist.json` | a text and the ways it is asked: `fake`, `off`, `port_throws` | the suggestion, the same for each way |

**These values are frozen.** `golden/MANIFEST.json` holds the SHA-256 of every file under `golden/` and
`config/misfire/`, and `npm run fixtures:check` compares them. If an engine and a case disagree, the engine stops there:
nobody edits an expected value to get green (CLAUDE.md, architecture rule 10).
