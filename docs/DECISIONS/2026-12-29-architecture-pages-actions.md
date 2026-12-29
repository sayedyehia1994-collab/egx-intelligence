# Decision: static Pages front end with GitHub Actions as the backend

**Date:** 2026-12-29
**Status:** accepted by the project owner
**Supersedes:** nothing. It interprets sections 7, 9 and 10 of the project specification for the
current stage.

## Decision

1. The interface stays a static site served by GitHub Pages.
2. GitHub Actions is the backend: ingestion, computation, scheduling, status files and versioned
   data artifacts. There is no server process and no database server at this stage.
3. Each data source gets its own workflow, its own permission key
   (`data/reference/source-permissions.json`) and its own status record, so one blocked or failing
   source cannot stop the others.
4. A serverless layer and a real database are deferred until a feature genuinely needs them
   (multi-user accounts, saved portfolios, per-user alerts). That is phase 5 of the specification,
   not phase 2.

## Why

- The specification forbids paid subscriptions, paid data and paid interfaces. Free managed
  databases and serverless platforms exist but pause or throttle, and each one adds an account,
  a secret and a second place where the project can break.
- The work that is actually blocked today is evidence and rights, not compute. Actions already
  runs 150+ validation steps per push on the public repository at no cost.
- A static site cannot serve an authenticated API or a per-user store. That is the honest limit,
  and it is the only part of sections 9 and 10 this decision leaves open.

## Verified constraints (checked against vendor documentation on 2026-12-29)

| Constraint | Fact | Consequence |
|---|---|---|
| GitHub Pages | Static hosting only; no server-side code | No API routes, no auth, no server sessions |
| Scheduled workflows | Shortest interval 5 minutes; cron runs in UTC by default; a schedule runs on the latest commit of the default branch | Daily and intraday refresh is possible; a schedule is not a guaranteed timetable |
| Actions billing | Standard runners on public repositories are free | The validation and ingestion load has no compute cost |

Free-tier databases were reviewed and not adopted now: their storage ceilings are small (hundreds
of megabytes) and idle projects are paused, which would make the platform's freshness depend on a
third party's hibernation policy. They stay an option for phase 5.

## Consequences

- Section 7 (automated update) is implementable: one workflow per source, a status file per source,
  and a page that reads those files. It does **not** get a scheduler guarantee; GitHub's scheduler
  is best-effort, so a missed run must be recoverable by hand and must be visible as a miss.
- Section 10 (technical architecture) is satisfied for the front end, the collection layer, the
  analysis engines, scheduling, result storage and monitoring. The database-server and API-server
  items are deferred, not claimed.
- Section 9 (security) is reduced to: no secrets in the repository, least-privilege workflow
  permissions, and an audit trail in git. User accounts are not implemented and must not be
  described as implemented.
- Any feature that needs a queryable store or per-user data must be proposed as a phase-5 change
  with its own decision record, not added quietly.
