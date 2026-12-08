
# Individual Contribution Details

## Contributor

**Rithik Neil Epuru**

This file records my individual assignment details for Issue #8, separate
from the shared links in [assignment-deliverables.md](../assignment-deliverables.md).

## Individual implementation evidence

### Project and Experience Entry
![Project and Experience Entry](./Neil-Screenshots/experience-entry.png)


The Project and Experience Entry feature allows students to record
skills acquired outside of their completed coursework. Students can
create, edit, and delete experiences, select an experience category,
associate relevant skills, and include optional portfolio or GitHub links.

The feature supports six experience categories: Project, Internship,
Work Experience, Research, Volunteer, and Other. Recorded skills are
integrated into Skill Review alongside course-mapped skills.

- [Issue #8](https://github.com/Reshicrom6/NinerSkillsQuest/issues/8)
- [Project and Experience Integration PR #38](https://github.com/Reshicrom6/NinerSkillsQuest/pull/38)
### Skill Review integration

The Project and Experience Entry feature was manually tested
by creating a sample project with API Development as an
associated skill. After selecting a career roadmap and employer,
API Development appeared under the matching skills in Skill Review.

![Skill Review integration](./Neil-Screenshots/skill-integration.png)

## Individual testing evidence
All 95 automated tests passed across 19 test files, including
11 tests specifically covering the Experience Entry feature.

![Automated testing results](./Neil-Screenshots/test-results.png)
The recorded validation of the integrated Sprint 3 branch was:

```text
npm test      -> Passed: 19 test files, 95 tests
npm run build -> Passed
npm run lint  -> Passed
```

Implemented functionality includes:

- Students can create, edit, and delete experience entries.
- Students can select supported experience categories.
- Students can associate skills with each experience.
- Students can include optional portfolio or GitHub links.
- Experience-based skills contribute to Skill Review.
- Invalid experience data is rejected through server-side validation.

Live experience persistence was manually verified by creating
a sample project, refreshing the application, and retrieving
the saved experience through the /api/experiences endpoint.

The API successfully returned the project title, category,
description, portfolio URL, and associated skill ID.

![Database persistence verification](./Neil-Screenshots/database-verification.png)

## Database setup and verification

The local PostgreSQL database was updated to support the integrated
Sprint 3 functionality. A database backup was created before applying
the six pending migrations.

See the [database setup guide](../database-setup.md) for the
connection configuration and setup commands.

```text
Database backup           -> Completed
npm run db:generate       -> Passed
npm run db:migrate:deploy -> Passed
npm run db:seed           -> Passed
```

The migrations introduced database-backed experience records,
experience skill mappings, itinerary functionality, and demo
progress storage.

- [Sprint 2 Database Verification PR #36](https://github.com/Reshicrom6/NinerSkillsQuest/pull/36)

## Sprint 3 security review

The backend implementation was reviewed using McCumber's Cube.

| Component | Security concern | Dimensions | Priority |
| --- | --- | --- | --- |
| Authentication | Shared demo student identity without server-side authentication | Confidentiality, Processing, Technology | High |
| Experience records | Missing authenticated ownership verification | Integrity, Storage, Technology | High |
| API server | Potential excessive requests without rate limiting | Availability, Processing, Technology | Medium |
| Portfolio links | Potentially unsafe external websites | Confidentiality, Processing, Education and Awareness | Medium |

Existing safeguards include server-side input validation, UUID
validation, HTTP(S) URL validation, request size restrictions,
and database transactions.

Recommended improvements include secure authentication,
authenticated ownership verification, API rate limiting,
and external-link safety warnings.

These recommendations require coordination with the team before
being added to the shared backlog.

## Engineering decisions and technical challenges

Database transactions are used to maintain consistency between
experience records and their associated skills. Server-side
validation reduces the risk of invalid information being stored.

Missing dependencies initially prevented the automated tests from
running successfully. After installing the required dependencies,
all 95 tests passed.

A database backup was created before applying the pending
migrations to reduce the risk of data loss.

## Individual contribution history

- `5948f87` - Project and experience data model and storage.
- `5e6bf3c` - Experience UI and skill integration.
- `c137d8b` - Experience entry and skill integration tests.
- `ce4b09a` - Experience feature and documentation updates.
- `95b6071` - Project and experience feature integration.
- `1d66ce9` - Sprint 2 database verification documentation.

These contributions span multiple development sprints.
The experience integration commit is present in the sprint3testing
branch. Final submission branch confirmation remains pending.

## Sprint 3 reflection and next steps

This sprint strengthened my understanding of database integration,
software testing, and application security. An important area for
improvement is communication regarding branch integration and
project board updates.

Remaining tasks include confirming final branch integration,
verifying live experience persistence, and coordinating security
recommendations with the team.

## AI assistance

GitHub Copilot was used within Visual Studio Code to assist with
feature implementation, code review, debugging, and automated
test development. It also assisted with identifying potential
security concerns and evaluating implementation decisions.

AI-generated suggestions were reviewed against the application's
requirements and validated through testing to ensure functionality,
code quality, and consistency with the existing codebase.
