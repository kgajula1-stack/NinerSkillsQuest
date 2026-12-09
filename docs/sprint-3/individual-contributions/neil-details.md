# Individual Contribution Details

## Contributor

**Rithik Neil Epuru**

This file documents my individual contributions to [Issue #8](https://github.com/Reshicrom6/NinerSkillsQuest/issues/8), separate from the shared [assignment deliverables](../../sprint-1/assignment-deliverables.md).

## Individual Implementation Evidence

### Project and Experience Entry

The feature allows students to record skills acquired outside their coursework by creating, editing, and deleting experiences, associating skills, and including optional portfolio or GitHub links.

Supported categories include Project, Internship, Work Experience, Research, Volunteer, and Other.

![Project and Experience Entry](./Neil-Screenshots/experience-entry.png)

### Sprint 3 Enhancements

- **Search:** Case-insensitive search by title, description, or associated skill.
- **Filtering:** Filter experiences across all six supported categories.
- **Statistics:** Display total experiences and unique recorded skills.
- **Deletion Confirmation:** Prevent accidental removal of experience records.
- **CSV Export:** Download saved experiences with CSV escaping and formula injection protection.
- **UI Improvements:** Responsive styling, resettable filters, and no-results messaging.

| File | Contribution |
| --- | --- |
| `src/main.ts` | Interface functionality and event handling |
| `src/style.css` | Responsive interface styling |
| `src/data/experienceInventory.ts` | Search, filtering, statistics, and export logic |
| `tests/experienceInventory.test.ts` | 13 additional automated tests |

### Skill Review Integration

Experience-based skills are integrated with course-mapped skills. Manual testing confirmed that API Development appeared under matching skills after recording a project and selecting a career roadmap and employer.

![Skill Review integration](./Neil-Screenshots/skill-integration.png)

## Testing and Database Verification

| Verification | Result |
| --- | --- |
| Initial automated tests | 95/95 passed |
| Updated automated tests | 108/108 passed across 20 files |
| Production build | Passed |
| Lint checks | Passed |
| Manual testing of new enhancements | Passed |
| Dedicated database integration tests | Not performed |

![Initial automated testing results](./Neil-Screenshots/test-results.png)

A local PostgreSQL backup was created before applying six pending migrations. Prisma generation, migration deployment, and database seeding completed successfully.

Experience persistence was manually verified by creating a project, refreshing the application, and retrieving the saved record through `/api/experiences`.

![Database persistence verification](./Neil-Screenshots/database-verification.png)

See the [database setup guide](../../sprint-2/database-setup.md) for configuration and setup instructions.

## Sprint 3 Security Review

The backend implementation was evaluated using McCumber's Cube.

| Component | Concern and Impact | Dimensions | Recommended Mitigation | Priority |
| --- | --- | --- | --- | --- |
| Authentication | Observed shared demo identity; possible unauthorized access | Confidentiality, Processing, Technology | Secure authentication | High |
| Experience records | Observed lack of authenticated ownership; possible unauthorized modifications | Integrity, Storage, Technology | Authenticated ownership checks | High |
| API server | Potential excessive requests affecting availability | Availability, Processing, Technology | API rate limiting | Medium |
| Portfolio links | Potential exposure to unsafe external websites | Confidentiality, Processing, Education and Awareness | External-link warnings | Medium |

Existing safeguards include server-side validation, UUID and HTTP(S) URL validation, request size restrictions, and database transactions.

Deletion confirmation and CSV formula injection protection were implemented during Sprint 3. Remaining security recommendations require team coordination and backlog prioritization.

## Engineering Decisions and Technical Challenges

- Database transactions maintain consistency between experience records and associated skills.
- Reusable inventory helpers improve maintainability and automated testing.
- Display-only filtering preserves saved records and Skill Review calculations.
- Missing dependencies were resolved before running automated tests.
- Database backups reduced migration-related risks.
- Existing API behavior and database schema were preserved during the inventory enhancements.

## Individual Contribution History

| Commit | Contribution |
| --- | --- |
| `5948f87` | Experience data model and storage |
| `5e6bf3c` | Experience UI and skill integration |
| `c137d8b` | Experience and skill integration tests |
| `ce4b09a` | Experience feature and documentation |
| `95b6071` | Project and experience integration |
| `1d66ce9` | Sprint 2 database verification |
| `68510be` | Sprint 3 individual documentation |
| `7ff121c` | Experience management enhancements and tests |

- [Experience Integration PR #38](https://github.com/Reshicrom6/NinerSkillsQuest/pull/38) — closed; integration commit present in the testing branch.
- [Database Verification PR #36](https://github.com/Reshicrom6/NinerSkillsQuest/pull/36)
- Sprint 3 branches: `docs/neil-sprint3-contribution` and `feature/experience-management`.
- The latest functional contribution contains 374 insertions and 8 deletions across four files.

## Reflection and Next Steps

This sprint strengthened my understanding of database integration, software testing, application security, and reusable software design. Improved communication regarding branch integration and project management would benefit future sprints.

Remaining tasks include team review and integration of submitted pull requests, project board updates, dedicated database integration testing, and security backlog coordination.

## AI Assistance

GitHub Copilot assisted with implementation planning, code generation, debugging, security analysis, and automated test development. Generated suggestions were reviewed and validated through automated and manual testing. 
