# Misfire — build-run kickoff

The exact start instructions for the run that does **Phase 0 (clone setup) and Phase 1 (pure engines)**. Nobody is
watching that run and nobody can be asked. Everything it needs is in this repository.

| What | Value |
|---|---|
| Repository | `shanelabountyai/misfire` (public) |
| Working branch | **`kickoff`** (it exists; continue on it; do not create another) |
| Pull request | the one open draft pull request from `kickoff` to `main`, "misfire: PRD, kickoff kit and Phase 1 engines". Add commits to it. Its number is in `NEXT.md` |
| Foundation | saas-foundation, tag **`v1.7.0`**, commit `493840685c35b8246e2f00dbf0d1291b14e31f16` |
| Port | 9700 (proposed, D-2) |
| Gate commands | section 5 below |

## 1. Read first, in this order

1. `NEXT.md`: state, and anything Shane decided since the kickoff run.
2. `docs/misfire/DECISIONS.md`: authoritative. A row there beats the PRD and every plan.
3. `CLAUDE.md`: honesty rules, architecture rules, working rules.
4. `docs/misfire/PRD.md`: what to build and every expected value.
5. `docs/misfire/PHASE1_PLAN.md`: Phase 0 and Phase 1 task by task, the test list per invariant, the gate.
6. `docs/misfire/IMPLEMENTATION_PLAN.md` and `docs/misfire/BACKLOG.md`: gates and cards.

## 2. Hard rules

- One working branch, `kickoff`. **Never commit to or push `main`.** Never force-push. Never merge. Never mark the
  pull request ready.
- No deploys, no hosting or account changes, no environment variables or secrets, no secrets in commits. No live
  external write of any kind except `git push origin kickoff` and edits to this repository's own pull request.
- Call no connector. Never call Notion, Stripe or Postman. GitHub through `git` and the `gh` CLI is the only
  outside service.
- saas-foundation, intake-sla and yardstick are read-only references: clone them with plain `git clone --depth 1`
  into a directory outside this repository; never push, branch, comment or open a pull request there.
- No invented numbers, statistics, benchmarks or testimonials anywhere. Synthetic data only.
- The fake stays a fake: no provider SDK, no API key, no live model call.
- Small commits naming their files. Never `git add -A`.
- Ask nothing. Take the stricter reading, record it as the next `D-` row in `docs/misfire/DECISIONS.md` and in the
  pull request body, and add it to the PRD's "Decisions for Shane".
- Never edit an expected value, and never delete, skip or weaken a test, invariant or gate, to get green.
- Do not start Phase 2.

## 3. Phase 0: clone setup

Before anything: `git fetch origin`, check out `kickoff`, and confirm `git log --oneline origin/main` shows exactly
one commit. If `main` has more, or `kickoff` is missing: change nothing, notify, stop.

**3.1 Fetch the template** into a directory outside this repository (the session's scratch directory):

```bash
git clone --depth 1 --branch v1.7.0 https://github.com/shanelabountyai/saas-foundation "$SCRATCH/saas-foundation"
git -C "$SCRATCH/saas-foundation" rev-parse HEAD     # must print 493840685c35b8246e2f00dbf0d1291b14e31f16
```

If the clone fails or the commit differs: do not copy anything and do not improvise a stack. Record what was
printed, and follow the last paragraph of "Phase 0" in `PHASE1_PLAN.md`.

**3.2 Copy the tree.** Copy every tracked file of the template into this repository's root **except**: `.git/`,
`audit/`, `spikes/`, `CLONES.md`, `docs/audits/` and the template's `NEXT.md` (D-9). The template's `README.md`
replaces this repository's one-line `README.md`. **These must survive untouched:** `CLAUDE.md`, `KICKOFF.md`,
`NEXT.md`, and everything under `docs/misfire/`. The template also has a `BACKLOG.md` and an
`IMPLEMENTATION_PLAN.md` at its root: they land at the root for now and move in step 3.6; they do not collide with
`docs/misfire/BACKLOG.md` or `docs/misfire/IMPLEMENTATION_PLAN.md`. After copying, run
`git status --short CLAUDE.md KICKOFF.md NEXT.md docs/misfire` and expect no output.

Commit the copy alone as `saas-foundation v1.7.0 tree as copied`, adding the top-level paths by name. Do not edit
any copied file in this commit, so a reader can compare it with the tag.

**3.3 Install.** `npm ci`. In a cloud session the `postinstall` step (`prisma generate`) is expected to fail
because the Prisma engine download is refused; intake-sla D-011 records exit 1 with `node_modules/` installed. Record
the exit code and the last lines printed. Do not work around it: no checksum-ignore variable, no stub engine, no
mirror, no `.env` file.

**3.4 Name and port.** `npm run new-project -- misfire 9700`. It rewrites `package.json`, `playwright.config.ts`,
`.github/workflows/ci.yml` and `README.md`. If it cannot run (no `tsx`), make the same four rewrites by hand as
`rewrite()` in `scripts/new-project.ts` defines them, and record that you did. Leave `FOUNDATION_VERSION` alone.

**3.5 Remove `billing`** by the template's own recipe, `removeModule('.', 'billing')` in
`scripts/foundation-modules.ts`. One way to call it, **not verified by the kickoff run**:

```bash
npx tsx -e "import('./scripts/foundation-modules.ts').then((m) => m.removeModule('.', 'billing'))"
```

intake-sla D-006 records what the recipe did there: 6 paths deleted, the lines marked `// billing` removed, 17
files changed, the billing tables left in the migration history and the `STRIPE_*` names left in `.env.example`.
Record what it did here. Keep `notifications`, `sso` and `apikeys`.

**3.6 Template documents to `docs/template/`:** `BACKLOG.md`, `CHANGELOG.md`, `FOUNDATION_SPEC.md`,
`IMPLEMENTATION_PLAN.md`, `OLD_DO_NOT_USE_FOUNDATION_SPEC.drizzle-draft.md`, `docs/v1.5.0-ADDENDUM.md`,
`docs/v1.5.0-KICKOFF.md`, `docs/v1.6.0-ADDENDUM.md`, `docs/v1.6.0-KICKOFF.md`, and the template's README text as
`docs/template/README.md`. Use `git mv`.

**3.7 `README.md`.** Replace it with: the title `# misfire`; the scope-honesty block below, verbatim; a status
line `Status: specified, not built. Phase 0 (clone setup) is done.`; links to `docs/misfire/PRD.md` and `NEXT.md`;
one line pointing at `docs/template/README.md` for the template's own instructions.

> **Misfire is a learning and portfolio project. It is not deployed and nobody has used it.** Every person,
> company, incident and address in it is invented. Every target, threshold, rule and keyword in it is an
> illustrative value chosen for the examples, not a benchmark or a recommendation. The AI assist runs on a fake
> model: this repository makes no model call and holds no API key. Nothing is sent: no email, SMS or chat message
> leaves it. Built by Lab Intelligence as a build-log project.

**3.8 `FOUNDATION_PATCHES.md`:** the heading `# Foundation patches`, the sentence "Template-owned files edited in
this clone (`npm run foundation:drift` reads this list).", and "None." unless a patch was unavoidable (then the
line format is `` `path` `hash12` — reason ``, and a decision row).

**3.9 Drift.** `foundation:drift` compares against a git ref named by `FOUNDATION_VERSION`. This repository shares
no history with the template, so make that ref locally, as intake-sla D-012 did: a **local, unpushed** tag
`v1.7.0` on the tree-copy commit of step 3.2 (`git tag v1.7.0 <that commit>`). Never push a tag. Then
`npm run foundation:drift` and record what it prints.

**3.10 Secrets check.** `git ls-files | grep -iE "\.env|secret|credential|\.pem$|\.key$"` must list only
`.env.example` and template source files whose names contain those words.

**3.11 Push.** `git push -u origin kickoff`. If the push is refused because it adds a workflow file, follow D-26:
take `.github/workflows/ci.yml` out of the commits not yet pushed (they are local, so amending them is not a
force-push), push, record the refusal, add a "You:" step. Do not retry another way.

**3.12 Phase 0 gate:** the exit criteria of "Phase 0" in `docs/misfire/IMPLEMENTATION_PLAN.md`. Record every
command and what it printed in `NEXT.md`. Then go straight on to Phase 1.

## 4. Phase 1: pure engines

Follow `docs/misfire/PHASE1_PLAN.md` step 1.1 to 1.17 in order: configuration, then the golden fixtures committed
**before** any file under `src/lib/misfire/`, then each engine with its tests. No database, no schema, no route, no
page, no new dependency.

## 5. Gate commands

Phase 1's own, which need no database and no Prisma client. All four must be green for the gate to pass:

```bash
npm run misfire:lint
npm run fixtures:check
npm run misfire:eval
npm run test:misfire
```

The template's, unchanged. Each passed, or recorded as "could not run here" with the command and the error:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run foundation:drift
```

If the pull request has CI, record its result for the head commit as well. Never write that a command passed
unless you saw it pass.

## 6. Hand-off

1. Write `docs/misfire/PHASE2_PLAN.md` (only if the Phase 1 gate passed).
2. Update `NEXT.md`: a new top section with what was built, what was decided, what is open, the gate output as
   printed, what could not run, Shane's hand steps as "You:" lines, and what is next.
3. Add every new decision row to `docs/misfire/DECISIONS.md` and to the PRD's "Decisions for Shane".
4. `git push origin kickoff`.
5. Update the pull request body (`gh api -X PATCH repos/shanelabountyai/misfire/pulls/<number> -f body=...`): keep
   the kickoff run's sections, add what Phase 0 and 1 built, every new decision row, anything not verified, the
   gate results. Leave it a draft. Do not merge.
6. Send the notification: the pull request link, the gate in one line, what could not run, and the one thing
   Shane should do next. If you stopped early, say why first.
