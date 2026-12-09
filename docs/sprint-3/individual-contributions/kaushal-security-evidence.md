# Kaushal Gajula: Sprint 3 Security and Implementation Evidence

## Scope

This document records my Sprint 3 contributions, security analysis, testing,
and sprint-management evidence for Niner Skills Quest. The application is a
local, shared demo; its sign-in control is not authentication and it is not
intended for real student or sensitive information.

## Security analysis: McCumber's Cube

| Component | Concern and classification | Cube dimensions | Evidence and impact | Mitigation, priority, and status |
| --- | --- | --- | --- | --- |
| Demo identity and API | **Observed weakness:** API requests use a fixed demo student rather than authenticated identities. | Confidentiality and integrity; storage, transmission, and processing; technology, policies/practices, and education/awareness. | [`server/api.mjs`](../../../server/api.mjs) defines `DEMO_STUDENT_ID` and uses it as the default API identity. People sharing the demo can access and modify the same student's data. | **High for hosted or multi-user use:** authenticate requests and enforce server-side ownership for each operation. The API currently binds to loopback and the UI warns users that data is shared; authenticated ownership is not implemented. Account persistence and isolation are represented by [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9) and [#17](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/17). |
| Demo progress API | **Observed weakness:** progress requests validate the outer object and revision, but not the complete category-specific contents. | Integrity and availability; processing and storage; technology and policies/practices. | The `PUT /api/demo-progress/(goal\|progress)` handler in [`server/api.mjs`](../../../server/api.mjs) stores client-supplied JSON. Malformed or forged progress and rewards can corrupt shared demo state. Revision checks detect stale writes, and the request parser limits the accumulated string to 262,144 characters; this is not a byte-based limit. | **Medium for the local demo; high before hosted use:** validate category-specific data, derive rewards from validated facts, and enforce byte-based request limits. These controls are proposed, not implemented; the [backlog draft](../backlog-issue-drafts.md) records the analysis. |
| Prisma CLI/config dependencies | **Recorded supply-chain risk:** the dependency audit reported four high-severity affected package nodes. | Availability and integrity; processing and storage; technology and policies/practices. | The [audit report](../../sprint-2/dependency-audit-results.md) identifies `deepmerge-ts`, `effect`, `@prisma/config`, and `prisma`. The findings concern the CLI/config dependency chain; no exploit in the running API was demonstrated. | **High:** a reviewed Prisma major-version migration and a fresh audit are the documented mitigation. Compatible dependency updates removed the recorded moderate and critical findings; the four high findings remained in the recorded audit. [#26](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/26) closed the audit review. |

These assessments distinguish observed behavior from potential consequences.
Loopback binding and demo warnings reduce exposure but do not provide
authentication or account isolation. The complete team analysis is in
[Sprint 3 security analysis](../security-analysis.md).

## Implementation and integration contributions

| Sprint 3 work | Evidence |
| --- | --- |
| Expanded the sourced catalog and added shared database-backed demo progress, API behavior, and supporting tests and documentation. | [Commit `908941d`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/908941dc6519cebcf889074b4e246110a8c3d633); authored and merged [PR #43](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/43). |
| Opened and merged the itinerary, completion, ordering, and readiness work, integrating the branches into the project. | [PR #30](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/30) / [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9); [PR #31](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/31) / [#15](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/15); [PR #32](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/32) / [#14](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/14); [PR #33](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/33) / [#13](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/13). |
| Integrated synthetic transcript, experience, and dashboard/navigation work. | Merged [PR #38](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/38), [PR #39](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/39), [PR #40](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/40), [PR #41](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/41), and [PR #35](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/35). Integration does not imply sole authorship of the underlying features. |
| Improved setup documentation and added itinerary count and seed-preservation regression coverage. | [Commit `22d939c`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/22d939cb0092f4e0c52956e1e4e616f4bd1b8522); [itinerary summary tests](../../../tests/itinerarySummary.test.ts); [database integration tests](../../../tests/apiDatabase.integration.mjs). |
| Integrated Sprint 3 work into the main branch. | Merged [PR #46](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/46); the included teammate contributions are separately attributed in their own documentation. |

## Database and verification evidence

The local PostgreSQL database was backed up, migrated, and seeded with the
owner's approval. The recorded verification states that existing course
selections, career goals, and demo progress were preserved. The catalog API
returned 113 courses, 5 roadmaps, 3 illustrative employers, and 164 active
activities without `example.test` URLs. Four database integration tests
passed against an isolated, migrated and seeded local database. See
[Sprint 3 deliverables](../deliverables.md).

| Check on commit `44369b0`, December 9, 2026 | Result |
| --- | --- |
| `npm test` | Passed: 108 tests across 20 files. |
| `npm run lint` | Passed. |
| `npm run build` | Passed: TypeScript and Vite production build. |
| `npm run test:itinerary` | Passed: HTTP contract test with an in-memory adapter; logged simulated database failures are expected test cases. |
| Local application and catalog | The frontend and `/api/catalog` responded with HTTP 200; dashboard, course search, and experience screen were opened. |

The four PostgreSQL integration tests are a previously recorded result, not a
rerun on December 9. The catalog availability check used a read-only request.
The database working correctly for the demo does not imply authenticated
account isolation.

## User-story verification

The [Day 5 user-testing submission](https://docs.google.com/document/d/1KmxVAqP_c6BZw14KnFcNmUcoegxkdtQlG-tad-RQvuU/edit)
contains three persona pathways and additional navigation stories. On
December 9, I compared them with issues #1-#19, the implementation, and
recorded test evidence. The table describes available evidence, not a new
end-to-end acceptance test of every story. The automated test suite passed
108 tests across 20 files, and the itinerary HTTP contract test passed.

| Pathway story | Related issues | Functionality and scope |
| --- | --- | --- |
| 1.1 UNCC login | [#5](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/5) | The shared demo opens a dashboard, but does not authenticate UNCC credentials or protect per-student data. Issue #5 is closed despite this difference from its acceptance criteria. |
| 1.2 Upload transcript and review skills | [#6](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/6), [#7](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/7) | Synthetic PDF review and confirmed course mappings are supported; real student transcripts are outside the demo's scope. |
| 1.3 Choose roadmap and employer | [#2](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/2) | Roadmap and employer selection is implemented; employer profiles are fictional. |
| 1.4 Review readiness and missing skills | [#3](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/3), [#13](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/13) | Skill comparison and an explained readiness score are implemented and covered by tests. |
| 1.5 Explore electives and resources | [#4](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/4) | Learning options are implemented; [#27](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/27) tracks catalog and environment verification. |
| 1.6 Save and reopen a plan | [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9) | Activities persist in the shared demo; authenticated account isolation is not implemented. |
| 2.1 Login and enter completed courses | [#1](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/1), [#5](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/5), [#6](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/6) | Manual entry and synthetic import are supported; real authentication is not. |
| 2.2 Select a career goal | [#2](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/2) | A supported roadmap and fictional employer can be selected. |
| 2.3 Compare recorded and target skills | [#3](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/3) | Comparison distinguishes matching and unrecorded target skills. |
| 2.4 Review learning activities | [#4](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/4), [#16](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/16) | The demo offers illustrative courses, resources, and curated project quests. |
| 2.5 Save and prioritize an itinerary | [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9), [#14](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/14) | Saving and ordering are implemented for the shared demo; #9 remains open for account isolation. |
| 2.6 Reopen and complete activities | [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9), [#15](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/15) | Reopening and self-reported completion are supported; authenticated account isolation is not implemented. |
| 3.1 Login and record experience | [#5](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/5), [#6](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/6), [#8](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/8) | Experience entry and synthetic import are supported; real authentication is not. |
| 3.2 Choose roadmap and FinTech employer | [#2](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/2) | A fictional financial-services employer is available; it is not a real employer profile. |
| 3.3 Open a missing-skill quest | [#16](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/16) | Curated project quests are provided for supported skills. |
| 3.4 Follow resources and complete tasks | [#10](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/10) | Quest resources and persisted task checkoffs are implemented. |
| 3.5 Submit GitHub evidence | [#11](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/11) | Valid links can be submitted as unverified evidence; replacement after reward claim is disabled. |
| 3.6 View XP, badges, and progress | [#12](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/12), [#17](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/17) | Rewards and profile progress are displayed as self-reported, not verified; account isolation is not implemented. |
| 3.7 Copy skills for a resume | [#18](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/18) | Recorded skills can be copied, with an empty state and manual-copy fallback. |

The submission's 15 navigation stories cover the same workflows. The demo
provides a synthetic PDF picker in Courses rather than the specified header
drag-and-drop modal, fictional rather than named employers, and a Profile
navigation link rather than claiming the exact avatar-menu design. Its
privacy notice describes the shared demo rather than certifying FERPA
compliance. See [transcript verification](../../sprint-2/issue-details/issue-6-test-results.md),
[privacy verification](../../sprint-2/issue-details/issue-7-test-results.md), and
[Sprint 3 deliverables](../deliverables.md).

## Issue and Scrum checklist verification

The following is a snapshot of GitHub issues and the project board on
December 9, 2026:

| Check | Evidence and result |
| --- | --- |
| User-story structure | Issues #1-#19 begin with the requested role, action, and benefit format; each includes additional details and acceptance criteria. |
| Sizing labels | Issues #2, #3, and #4 state their sizes in their descriptions but lack GitHub sizing labels. The other story issues have `size:small` or `size:medium` labels. |
| README and team | The repository README is Markdown. The team members are listed in the README; the team confirmed that individual Scrum roles were not assigned. |
| Board lanes and statuses | The [project board](https://github.com/users/kgajula1-stack/projects/2) showed Todo, In Progress, and Done: zero, five, and 19 items respectively. #9, #11, #17, #27, and #28 were In Progress, so not every item was in Todo or Done. The class template was not available for comparison. |
| Sprint grouping | The board displayed a Sprint 1 field for some items; complete sprint grouping for all issues was not established from the available evidence. |
| Status history and team participation | GitHub issue timelines contain status-change timestamps and actors, but the available event data does not identify both the old and new status for each transition. It does not establish a complete Todo-to-Done sequence or a different team member for each status. |
| Standups and elapsed time | The available records do not establish standup meetings between each status change or an In Progress-to-Done duration for every issue. |
| Commits and status changes | Commits and merged PRs provide development evidence, including [PR #33](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/33) for readiness; the available status history does not prove alignment for every issue. |
| Automated tests | `npm test` passed 108 tests across 20 files, and `npm run test:itinerary` passed its HTTP contract test. The itinerary test's simulated failure logs are expected. |

## Sprint management, decisions, and reflection

The [GitHub Project board](https://github.com/users/kgajula1-stack/projects/2)
and [repository issues](https://github.com/kgajula1-stack/NinerSkillsQuest/issues)
record the sprint work. The documented board snapshot shows 19 Done and
five In Progress; the five open issues are #9, #11, #17, #27, and #28. The
snapshot is not a historical burndown: the checked-in record does not contain
the daily estimates needed to reconstruct one accurately.

The team retained PostgreSQL and Prisma for structured persistence, used
inactive flags rather than deleting stale recommendations, and kept the
fixed-student identity explicit rather than presenting it as authentication.
Catalog reconciliation and safe persistence were addressed through database
backup, migration, seed checks, and regression testing. The playtest and
recorded follow-up are in [playtest feedback](../playtest-feedback-2026-12-07.md).

The sprint demonstrated the value of integrating branches, testing against
real database behavior, and checking the running application as well as the
source. It also highlighted the importance of keeping issue status, recorded
test environments, and security limitations consistent across documentation.

## AI assistance

GitHub Copilot assisted with implementation, repository analysis, tests, and
documentation. The cited code, test results, and security claims were
reviewed against the project evidence.
