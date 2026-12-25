# misfire

> **Misfire is a learning and portfolio project. It is not deployed and nobody has used it.** Every person,
> company, incident and address in it is invented. Every target, threshold, rule and keyword in it is an
> illustrative value chosen for the examples, not a benchmark or a recommendation. The AI assist runs on a fake
> model: this repository makes no model call and holds no API key. Nothing is sent: no email, SMS or chat message
> leaves it. Built by Lab Intelligence as a build-log project.

Status: Phase 0 (clone setup) and Phase 1 (pure engines) are built. There is no persistence and no screen: nothing can
be reported or stored yet.

The engines in `src/lib/misfire/` replay an incident from its event log, work out its severity floor, route and clocks,
refuse to close it without a regression case or a recorded waiver, and export the cases in Yardstick's suite format.
They need no database:

```bash
npm ci
npm run misfire:eval    # every worked example in the PRD
npm run test:misfire    # golden, unit and invariant tests
```


- What it is and every rule: [docs/misfire/PRD.md](docs/misfire/PRD.md)
- Current state: [NEXT.md](NEXT.md)

The template's own instructions are in [docs/template/README.md](docs/template/README.md).
