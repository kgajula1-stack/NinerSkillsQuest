# Sprint 3 Deliverables

## Summary

This report records implementation and verification visible in the repository
and local development database. Issue and project-board details below are a
documented snapshot; no historical burndown is claimed. Sprint 3 integration
was committed and merged into `main` through PR #46.

## 1. McCumber's Cube security analysis

The application-specific analysis is in
[Sprint 3 security analysis](./sprint-3-security-analysis.md). It documents
three observed concerns: no authenticated ownership for the shared demo
student, insufficient validation of persisted progress snapshots, and four
high-severity Prisma CLI/config dependency findings. Each entry maps
confidentiality, integrity, or availability to information state and
safeguards, gives code or audit evidence, and specifies a prioritized
mitigation.

Kaushal's individual Sprint 3 security and implementation evidence is in
[Kaushal's Sprint 3 evidence](./Member-Contribution-Details/Security-Findings/kaushal-sprint-3-evidence.md).
Carter's security review is in
[Carter's security findings](./Member-Contribution-Details/Security-Findings/carter-security-issues.md);
the current request parser has a character limit, unlike that earlier review's
unbounded-body description.

The application is a loopback-only classroom/demo prototype. It is not safe for
real student data or hosted multi-user use.

## 2. Implementation progress and evidence

### Implemented functionality

The repository contains implementation and tests for:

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

### Local verification for `main` at `0ffa800`

The build and Vitest suite were rerun on this checkout. Jed Duncan confirmed
the PostgreSQL integration result in his local PowerShell session after
generating Prisma Client. The database tests used the dedicated test database
configured by `DATABASE_URL_TEST` in `.env`.

| Check | Result |
| --- | --- |
| `npm.cmd test` | Passed: 91 tests across 18 files |
| `npm.cmd run build` | Passed: TypeScript and Vite production build |
| `node --env-file=.env --test tests/apiDatabase.integration.mjs` | Passed: all four integration tests covering repeatable catalog-only seeding and record preservation, completed-course persistence, demo progress revision checks, and experience persistence and student scoping |

### Current checkout verification at `44369b0`

On December 9, `npm test` passed 108 tests across 20 files, `npm run lint`
passed, `npm run build` passed, and `npm run test:itinerary` passed with its
in-memory adapter. The local frontend and catalog API returned HTTP 200.
The database integration result above is a recorded earlier run, not a rerun
on this checkout.

### Earlier verification on `database_setup`

| Check | Result |
| --- | --- |
| `npm test` | Passed: 45 tests across 13 files |
| `npm run lint` | Passed |
| `npm run build` | Passed: TypeScript and Vite production build |
| `npm run db:seed` | Passed against `localhost`, database `niner_skills_quest` |
| Catalog API smoke check | Passed: 10 courses, 12 skills, 5 roadmaps, 3 employers, 10 active recommendation groups, and zero `example.test` URLs |
| Browser smoke check | Passed for opening the local demo, reaching the dashboard, navigating to courses and skill review, and searching ITSC courses; 8 results were shown |
| `npm audit` | Not clean: four high-severity Prisma CLI/config dependency nodes remain; see [audit results](./dependency-audit-results.md) |

No hosted or production database was modified. Seeding reconciled local
reference data and upserted the fixed demo student and illustrative
employers; it did not create demo course selections or progress.

### Browser acceptance checks on `main` at `0ffa800`

The local Vite app used the real Node API with a temporary student in the
dedicated PostgreSQL test database. The temporary student was removed after
verification. The shared demo and hosted environments were outside this check.

| Issue | Observed result |
| --- | --- |
| [#27](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/27) | Course search, roadmap and employer selection, and Java recommendations rendered. The catalog API returned 113 courses, 33 skills, 5 roadmaps, 3 illustrative employers, and 164 activities with no `example.test` activity URLs. The ITSC 2214 catalog page and Dev.java tutorial page both opened. The database integration suite separately covers catalog-only seed preservation and repeatability. |
| [#28](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/28) | Dashboard showed `0 activities saved`, `1 activity saved`, and `2 activities saved`. Itinerary showed `0 of 0 activities complete`, `0 of 1 activity complete`, and `1 of 2 activities complete`. The final total survived reload. These are manual browser checks. |
| [#11](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/11) | The Java visualizer quest accepted an HTTPS GitHub repository URL and let the student replace it. The replacement remained `Submitted · Unverified` after reload, and its link opened the expected repository. Empty input, a GitHub URL without an owner and repository, HTTP, and a non-GitHub URL showed validation messages and preserved the saved replacement. |

### Account isolation carryover

| Open issue | Demo behavior verified | Remaining acceptance criteria |
| --- | --- | --- |
| [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9) | Saved activities reopened after refresh under the demo identity. | Reopen the same itinerary under an authenticated student account. Verify that a second signed-in student cannot see or change the first student's itinerary. |
| [#17](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/17) | The profile and progress features use the shared demo identity. | Verify that profile XP, badges, and qualifying skill progress persist for the signed-in student and stay isolated when a different student signs in. |

Both issues require authenticated sessions and server-side ownership checks.
The temporary student used for browser verification was selected by the test
server, so that run verifies persistence for one identity only.

### Repository evidence and limitations

The earlier verification was performed on `database_setup` at `d80ee0a`.
Sprint 3 commits and merged PRs provide individual contribution evidence;
see [Kaushal's Sprint 3 evidence](./Member-Contribution-Details/Security-Findings/kaushal-sprint-3-evidence.md),
[Carter's contribution details](./Member-Contribution-Details/carter-details.md),
and [Neil's contribution details](./Member-Contribution-Details/neil-details.md).
No teammate review or acceptance-criteria sign-off is claimed here.

## 3. Sprint backlog and project-board snapshot

The [GitHub Project board](https://github.com/users/kgajula1-stack/projects/2)
shows five items in **In Progress**, zero in **Todo**, and 19 in **Done**.
The five open repository issues match the five In Progress cards.

| Open issue | Backlog item | Assignee | Verification and remaining work |
| --- | --- | --- | --- |
| [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9) | PBI: Save and reopen a personalized career itinerary | Reshicrom6 | The itinerary and completion count survived refresh for a temporary student on the local PostgreSQL test database. Carryover: verify authenticated account persistence and cross-account isolation. |
| [#11](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/11) | PBI: Submit a GitHub project link as quest evidence | Unassigned | Browser checks on `0ffa800` verified URL validation, submission, replacement before reward claim, and persistence after refresh with Submitted · Unverified status. Post-reward replacement remains an open acceptance decision. |
| [#17](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/17) | PBI: View profile badges and updated skill progress | Unassigned | Carryover: verify that XP, badges, and qualifying skill progress survive refresh for an authenticated student and stay isolated when another student signs in. The demo uses one shared identity. |
| [#27](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/27) | Reconcile demo catalog and recommendation links with sourced data | Unassigned | On `0ffa800`, the local test API returned 113 courses and 164 activities with no placeholder activity URLs. The ITSC 2214 and Java tutorial links resolved. The catalog-only seed regression passed. The original playtest environment remains unconfirmed. |
| [#28](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/28) | Verify and prevent activity-count grammar regressions | Unassigned | On `0ffa800`, both views displayed correct wording for zero, one, and two activities, with the completion count retained across reload. Focused regression coverage and original build reconciliation remain open. |

Issues #10, #12–#16, #18, #19, and #26 are in Done. [#26](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/26)
closed the audit review. The last recorded audit still lists four high-severity
findings pending separate Prisma upgrade work.


### Burndown and estimation

A historical burndown cannot be reconstructed from available evidence: sprint
start/end dates, initial planned story points, daily remaining points, and
individual work estimates were not available. The documented snapshot is
five open issues, not five story points. Treating issue count as story points or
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
- Did not force-upgrade Prisma to version 7: it is a major migration requiring
  coordinated review and database integration validation.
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
3. Rerun the integration suite against the dedicated test database after
   migration or Prisma-major-upgrade work.
4. Keep #9 and #17 open until authenticated per-user access and isolation are
   implemented and tested.
5. Review a Prisma upgrade plan for the residual findings from #26 and rerun the dependency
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
