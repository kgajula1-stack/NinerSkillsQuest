# Sprint 3 Deliverables

## Summary

This report records implementation and verification visible in the repository
and local development database. It does not claim that GitHub issue statuses,
the project board, teammate assignments, or a historical burndown were
updated. Several code and documentation changes were already uncommitted when
this verification began; they remain uncommitted.

## 1. McCumber's Cube security analysis

The application-specific analysis is in
[Sprint 3 security analysis](./sprint-3-security-analysis.md). It documents
three observed concerns: no authenticated ownership for the shared demo
student, insufficient validation of persisted progress snapshots, and four
high-severity Prisma CLI/config dependency findings. Each entry maps
confidentiality, integrity, or availability to information state and
safeguards, gives code or audit evidence, and specifies a prioritized
mitigation.

The application is a loopback-only classroom/demo prototype. It is not safe for
real student data or hosted multi-user use.

## 2. Implementation progress and evidence

### Implemented functionality

The current working tree contains implementation and tests for:

- A sourced course catalog, skill mappings, multiple career roadmaps and
  illustrative employers.
- Persisted completed courses and shared demo progress using the local Prisma
  API, with optimistic revision checks for progress.
- Career itineraries, project quests, completion evidence, self-reported
  rewards, readiness scoring, profile information, and recorded-skill export.
- Active/inactive recommendation support so obsolete links are excluded from
  the catalog API.
- Correct singular/plural wording for saved activity counts.
- Updated local setup guidance and seed behavior.

This progress does not satisfy account-level isolation: the demo still uses a
fixed student identity and shared state.

### Verification performed for this snapshot

| Check | Result |
| --- | --- |
| `npm test` | Passed: 45 tests across 13 files |
| `npm run lint` | Passed |
| `npm run build` | Passed: TypeScript and Vite production build |
| `npm run db:seed` | Passed against `localhost`, database `niner_skills_quest` |
| Catalog API smoke check | Passed: 10 courses, 12 skills, 5 roadmaps, 3 employers, 10 active recommendation groups, and zero `example.test` URLs |
| Browser smoke check | Passed for opening the local demo, reaching the dashboard, navigating to courses and skill review, and searching ITSC courses; 8 results were shown |
| `npm run test:db` | Not run: `DATABASE_URL_TEST` is not configured |
| `npm audit` | Not clean: four high-severity Prisma CLI/config dependency nodes remain; see [audit results](./dependency-audit-results.md) |

No hosted or production database was modified. Seeding reconciled local
reference data and upserted the fixed demo student and illustrative
employers; it did not create demo course selections or progress.

### Repository evidence and limitations

The active branch is `database_setup`, with `d80ee0a` as its current `HEAD`.
The Sprint 3-related working-tree changes are not committed. The recent Git
history contains prior Sprint 2 database commits, but does not establish
individual Sprint 3 contributions. No teammate review or acceptance-criteria
sign-off is claimed.

## 3. Sprint backlog and project-board snapshot

GitHub was read at verification time. The following 12 issues were open:

| Issue | Backlog item | Observed state |
| --- | --- | --- |
| #9 | Save and reopen a personalized career itinerary | Open; assigned to Reshicrom6; per-user isolation remains deferred |
| #10 | Complete and resume quest tasks | Open; implementation and unit coverage present |
| #11 | Submit a GitHub project link as quest evidence | Open; implementation and unit coverage present |
| #12 | Earn quest XP and a completion badge | Open; implementation and unit coverage present; self-reported only |
| #13 | View an explained career readiness score | Open; implementation and unit coverage present |
| #14 | Prioritize activities in a career itinerary | Open; implementation and unit coverage present |
| #15 | Track completion of itinerary activities | Open; implementation and unit coverage present |
| #16 | Open a project quest for a missing skill | Open; implementation and unit coverage present |
| #17 | View profile badges and updated skill progress | Open; implementation present; per-user isolation remains deferred |
| #18 | Copy recorded skills for a resume | Open; implementation and unit coverage present |
| #19 | Return to the dashboard from feature pages | Open; implementation and unit coverage present |
| #26 | Review recorded dependency audit findings | Open; four high findings remain |

These implementation observations do not mean the issues are complete: issue
state was not changed, some acceptance criteria require teammate review, and
account isolation is not implemented. Except for #9, the returned issues had
no assignees. The GitHub integration available in this session could list and
read issues but did not expose create/update issue or project-board operations.
The [copy-ready drafts](./sprint-3-backlog-issue-drafts.md) are proposals only.

### Burndown and estimation

A historical burndown cannot be reconstructed from available evidence: sprint
start/end dates, initial planned story points, daily remaining points, and
individual work estimates were not available. The verified snapshot is **12
open issues**, not 12 story points. Treating issue count as story points or
inventing a time series would be misleading. The team should record a baseline,
remaining estimate, and date at each future check-in before submitting an
actual burndown chart.

## 4. Engineering decisions, challenges, and reflection

### Decisions and challenges

- Kept PostgreSQL/Prisma persistence for structured catalog relationships and
  local repeatable setup.
- Reconciled obsolete recommendation rows by marking them inactive rather
  than deleting records; the API serves only active recommendations.
- Retained the fixed-student local demo scope rather than pretending the
  existing browser sign-in provides authentication.
- Did not force-upgrade Prisma to version 7: it is a major migration and the
  database integration test environment is not configured.
- The initial playtest found stale reference data and placeholder links in the
  then-running local database. The local seed was subsequently run and the API
  confirmed the expanded catalog and no `example.test` recommendation URLs.
- GitHub write operations and project-board updates were unavailable, and
  historical sprint data needed for an honest burndown was not present.

### Reflection

What went well: the local catalog can now be reproducibly seeded, inactive
recommendations are filtered at the API boundary, and automated tests, lint,
build, and a browser navigation/search check passed.

What needs improvement: security analysis must lead to explicitly prioritized
backlog work; persistent progress needs schema-level validation; API
integration tests need a dedicated database; and team issue/project-board
updates and review evidence should be maintained as work happens rather than
reconstructed at sprint end.

### Next steps

1. Have a teammate review this analysis and the user-story acceptance criteria.
2. Add the progress-validation and isolated-playtest drafts to the GitHub
   backlog if the team approves them.
3. Configure and verify a dedicated `DATABASE_URL_TEST` database before
   migration or Prisma-major-upgrade work.
4. Keep #9 and #17 open until authenticated per-user access and isolation are
   implemented and tested.
5. Resolve #26 with a reviewed Prisma upgrade plan and rerun the dependency
   audit and database tests.
6. Record sprint dates, points, ownership, and daily remaining work in the
   project board so a real burndown can be produced.

## AI assistance

AI assistance was used to inspect code and test evidence, draft implementation
changes, and prepare the security and sprint documents. Findings were checked
against the current API, Prisma seed, test suite, dependency-audit report,
GitHub issue snapshot, and local browser/API behavior. Team members remain
responsible for reviewing, understanding, and approving the work and for
following course attribution requirements.
