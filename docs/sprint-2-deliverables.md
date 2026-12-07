# Sprint 2 Deliverables

This is the Sprint 2 status and evidence index for Niner Skills Quest. It is
separate from the Sprint 1 team deliverables document.

## Overall completion snapshot

**Last updated: December 7, 2026**

The Sprint 2 implementation is complete and the `sprint-2` release is
published. The database persistence story and evidence-reconciliation issue
are closed. Remaining follow-up is deciding how to address the documented
Prisma major-upgrade findings and confirming whether every teammate can access
the shared Supabase development database.

| Area | Current status |
| --- | --- |
| Database-backed course feature, schema, migration, seed, local verification, and owner Supabase verification | Complete |
| UML sources and rendered diagrams | Complete |
| Unit tests, database API integration test, lint, and production build | Complete |
| Credential ignore rules and placeholder environment file | Complete |
| Consistent local PostgreSQL setup and individual database-test evidence | Complete |
| Shared Supabase access for teammates other than the owner | Not verified |
| Sprint 2 database story #24 and evidence reconciliation #25 | Complete |
| Sprint 2 release | Published |
| Fresh dependency audit and compatible fixes | Complete; remaining Prisma major-upgrade findings documented in #26 |

Figma MCP evidence is treated as accepted based on the student's confirmation.
No score prediction is made here; the instructor determines grading.

## Status key

- **Complete**: artifact is present and/or local verification passed.
- **In progress**: implementation exists, but team evidence or further review is
  still needed.
- **Pending**: deliverable has not been completed or verified.
- **Not verified**: the document does not claim that the operation was tested.

## Part 1: ORM and UML

| Requirement | Status | Evidence |
| --- | --- | --- |
| Analyze application data and relationships | Complete | [AI design review](./ai-design-review.md); [Prisma schema](../prisma/schema.prisma) |
| Generate ORM schema, migration, and seed | Complete | [Prisma schema](../prisma/schema.prisma); [migration](../prisma/migrations/20261112200023_init/migration.sql); [seed](../prisma/seed.ts) |
| Review an AI-generated data-model decision | Complete | [AI design review](./ai-design-review.md) explains the normalized `RoadmapSkill` join entity |
| UML class diagram source and rendered image | Complete | [Class diagram source](./uml/class-diagram.puml); [class diagram SVG](./uml/class-diagram.svg) |
| UML sequence diagram source and rendered image | Complete | [Sequence source](./uml/sequence-course-save.puml); [sequence SVG](./uml/sequence-course-save.svg) |

The sequence diagram represents the implemented course-selection UI/store,
Node API, Prisma, and PostgreSQL flow, including invalid and duplicate
selection handling, retrieval after an API restart, and removal.

## Part 2: Database selection and configuration

| Requirement | Status | Evidence |
| --- | --- | --- |
| Select and justify database/ORM | Complete | PostgreSQL and Prisma are documented in [database setup](./database-setup.md) |
| Configure schema and migrations | Complete | Prisma schema and initial migration are committed |
| Seed development data | Complete | `npm run db:seed` completed for local PostgreSQL and Supabase |
| Verify owner local and hosted database connections | Complete | Kaushal verified local PostgreSQL and the Supabase development project |
| Verify teammate access to the shared Supabase project | Not verified | Carter's and Jed's documented tests used their local PostgreSQL databases; see [team verification](./database-setup.md#team-verification-table) |
| Document setup and run instructions | Complete | [Database setup](./database-setup.md) |

The committed migration was deployed to the new Supabase project, then the
illustrative seed completed. The local PostgreSQL database remains available.
Only schema and sample seed data were transferred, not local course
selections.

## Part 3: Team database collaboration

| Requirement | Status | Evidence / next action |
| --- | --- | --- |
| Provide a consistent local database setup | Complete | Each member can use PostgreSQL with the same committed Prisma migrations and seed workflow in the [database setup guide](./database-setup.md) |
| Record individual local database operations | Complete | Local PostgreSQL setup and `npm run test:db` results are recorded in [Kaushal's](https://github.com/kgajula1-stack/NinerSkillsQuest/blob/sprint-2/docs/Member-Contribution-Details/kaushal-details.md), [Carter's](https://github.com/kgajula1-stack/NinerSkillsQuest/blob/sprint-2/docs/Member-Contribution-Details/carter-details.md), and [Jed's](https://github.com/kgajula1-stack/NinerSkillsQuest/blob/sprint-2/docs/Member-Contribution-Details/jed-details.md) contribution details |
| Confirm each teammate can access the shared Supabase database | Not verified | Kaushal's development-project verification is recorded in the [database setup guide](./database-setup.md); Carter's and Jed's evidence covers their local databases, not shared Supabase access |

Local database verification does not imply shared-database access. Do not
record Supabase access unless a teammate has actually tested it.

## Part 4: Credential protection

| Requirement | Status | Evidence |
| --- | --- | --- |
| Ignore local environment files and secrets | Complete | [`.gitignore`](../.gitignore) |
| Provide placeholder configuration | Complete | [`.env.example`](../.env.example) |
| Verify local `.env` is ignored and not tracked | Complete | Verified with `git check-ignore` and `git ls-files`; no credential values are included here |
| Document secure setup | Complete | [Database setup](./database-setup.md) |

## Part 5: Database-integrated user story

| Requirement | Status | Evidence / next action |
| --- | --- | --- |
| Implement completed-course persistence through Prisma API | Complete | [Course API](../server/api.mjs); [course-selection store](../src/state/courseSelectionStore.ts) |
| Validate successful and invalid/duplicate operations | Complete | [Database API integration test](../tests/apiDatabase.integration.mjs) |
| Verify add, API restart/retrieve, and remove | Complete | Local integration test and Supabase smoke test passed using temporary students that were cleaned up |
| Link the work to a Sprint 2 issue with matching acceptance criteria | Complete | [Issue #24](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/24) records the completed story and verification |

The API uses a fixed demo student ID and is not authentication or account
isolation. Do not use it with real student data.

## Part 6: Team contributions and Scrum

| Requirement | Status | Evidence / next action |
| --- | --- | --- |
| Record each member's contribution and database-test evidence | Complete | See the contribution details linked in Part 3; database/evidence reconciliation is tracked as closed [issue #25](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/25) |
| Link the persistence implementation to its commit and issue | Complete | [Implementation commit](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/d80ee0aed5093e0620c0d2ab692cebee9e3fe1f4); [database story #24](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/24) |
| Link supporting teammate-verification documentation | Complete | [Carter's verification-details commit](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/048ff9b2c29e6a875aace1afce6192bcb9e0c03f); [team evidence/document organization commit](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/11e451d3c0fb54370b17e4cca117def2a5597153) |
| Keep contribution claims within the available evidence | Complete | Local tests are not presented as shared Supabase access; Jed's defunct branch is not presented as part of the release; the fixed demo student is not represented as real authentication |

Do not create commits under another member's identity. The separate
`databasetesting-jed` branch is documented as defunct and is not part of the
published Sprint 2 release.

## Part 7: Automated tests and code quality

| Check | Status | Result |
| --- | --- | --- |
| Unit tests: `npm test` | Complete | Passed on November 17, 2026: 34 tests across 8 files |
| Database API test: `npm run test:db` | Complete (recorded release verification) | Passed: add, duplicate rejection, invalid-course rejection, API restart/retrieve, remove, and missing-selection rejection |
| Lint: `npm run lint` | Complete | Passed on November 17, 2026 |
| Production build: `npm run build` | Complete | Passed on November 17, 2026: TypeScript check and Vite production build |

`DATABASE_URL_TEST` should point to a dedicated local test database for
repeatable runs. The database integration test was not rerun while updating
this document; its result above is the recorded release verification. Do not
run `npm run test:db` against the shared Supabase database; the separate
Supabase smoke test used a temporary student and removed it during cleanup.

## Part 8: Sprint 2 release

| Requirement | Status | Evidence |
| --- | --- | --- |
| Create a Sprint 2 tag and GitHub release | Complete | [Published `sprint-2` release](https://github.com/kgajula1-stack/NinerSkillsQuest/releases/tag/sprint-2), tagged at [commit `c5af211`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/c5af2112bd8f17b200d9125afdf63d3181663c7a) |
| Link the database story and implementation | Complete | [Issue #24](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/24); implementation commit [`d80ee0a`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/d80ee0aed5093e0620c0d2ab692cebee9e3fe1f4) |
| Publish setup, tests, limitations, and UML evidence | Complete | See [database setup](./database-setup.md), [AI design review](./ai-design-review.md), and [UML artifacts](./uml/README.md) |

The release is published. This document distinguishes that completed release
from the remaining post-release dependency audit and shared-access follow-up.

## Post-release follow-up: dependency audit

A fresh `npm audit` reported 12 findings (7 moderate, 4 high, and 1 critical).
Compatible dependency updates removed the 7 moderate findings and the critical
`cross-spawn` finding. Four high findings remain in the Prisma 6 CLI/config
dependency chain; npm reports Prisma 7.10.1 as the available fix, which is a
major upgrade. The affected chain is documented as development/CLI tooling,
but `npm audit --omit=dev` still reports it, so the production-only audit is
not recorded as clean. No major upgrade was attempted without a Prisma 7
migration review and a configured database integration-test environment. See
[dependency audit results](./dependency-audit-results.md) for the findings,
runtime assessment, compatible fixes, and upgrade plan tracked by open
[issue #26](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/26).
