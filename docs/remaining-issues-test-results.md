# Remaining open issues: implementation and test results

## Follow-up verification

The current working tree passed `npm test` (95 tests), `npm run lint`,
`npm run build`, and `npm run test:itinerary`. Four `npm run test:db`
integration tests passed against an isolated, migrated and seeded copy of
the local database. At the time of verification, count-formatting and
seed-preservation tests were not yet integrated into main.

Browser checks covered quest tasks, evidence validation and replacement
before reward, reward persistence, readiness updates, itinerary ordering and
completion, resume copy and its empty and manual-copy states, navigation, and
recovery. Quest evidence cannot be replaced after the reward is claimed.
The repository owner waived the teammate-review requirement for otherwise
complete stories; this is not a human teammate review.

The local demo database was backed up, upgraded with the five pending
migrations, and seeded with the owner's approval. Existing course selections,
career goals, and demo progress were unchanged; itinerary and experience
tables did not exist before the upgrade. The resulting schema matches the
Prisma datamodel. The catalog API returned 113 courses, 5 roadmaps, 3
employers, mappings, and 164 active activities without `example.test` URLs.
An older applied migration's checksum still differs from its checked-in file;
its history was not rewritten. This remains a shared, unauthenticated demo.

Issues #9 and #17 remain open for account isolation. #11 remains open because
post-reward evidence replacement is disabled. #27 and #28 remain open pending
integration of their new regression coverage into main and outstanding
verification.

## Verification performed

- `npm test` — 45 tests passed across 13 files.
- `npm run build` — TypeScript check and Vite production build passed.
- `npm run lint` — passed.
- Browser smoke test — passed with a mocked catalog/course API: navigation, course-to-itinerary, missing-skill-to-quest, quest task completion, GitHub evidence submission, reward, profile, resume-skill export/copy, and an unavailable destination with recovery links were exercised. A page refresh restored the saved XP/badge.
- `npm run test:db` — not run. `DATABASE_URL_TEST` was not configured; no shared or production database was used.

## Issue outcomes

| Issue | Outcome |
| --- | --- |
| #9 Save and reopen itinerary | Added local-demo saving/removal, duplicate prevention, activity details, and browser persistence. Account-level isolation is deferred because the selected local-demo scope has no real identity. |
| #10 Complete and resume quest tasks | Added independently checkable, persisted task progress and an evidence prompt after all tasks are checked. |
| #11 Submit GitHub evidence | Added HTTPS `github.com/owner/repository` validation, replacement, persistence, and submitted/unverified status. URL syntax is not presented as skill verification. |
| #12 Earn quest rewards | Added per-quest XP and badge rewards gated on all tasks plus evidence; award is idempotent and marked self-reported/unverified. |
| #13 Readiness score | Added distinct matched/total skill counts, the explained formula, updates, and missing-goal/empty-target states. A duplicate-bearing 3-of-4 fixture returns 75%. |
| #14 Prioritize itinerary | Added labeled earlier/later controls, immediate reorder, persisted order, next-activity text, and empty/single-item safe behavior. |
| #15 Track itinerary completion | Added reversible completion controls, text status/counts, and persistence. Itinerary completion does not award quest XP or badges. |
| #16 Open a project quest | Added curated quests for five skills, detail/objective/deliverable/tasks/resources, goal relationship, and a recoverable no-quest message with learning alternatives. Opening a quest does not award anything. |
| #17 View profile rewards and skill progress | Added XP, badges, completion date, evidence link, verification state, and dashboard progress using the documented recorded-skill rule. Account isolation remains deferred. |
| #18 Copy recorded skills | Added a deduplicated recorded-skill export, missing target exclusion, success feedback, empty guidance, and selectable manual-copy fallback. |
| #19 Return to the dashboard | Added shared dashboard/profile/navigation links, quest breadcrumbs, keyboard-accessible controls, and recoverable unavailable-destination views. |
| #26 Dependency audit | Completed a fresh audit and compatible fixes. Four high Prisma CLI/config dependency findings remain; see [dependency audit results](./dependency-audit-results.md). |

## Recorded-skill rule and scope limits

The readiness score and profile count a skill when it is mapped to a completed
course or when a quest for that skill has all tasks complete and a submitted
GitHub URL. The latter is explicitly self-reported and unverified; neither
record type certifies mastery.

Itinerary, quest, evidence, and reward records use the local API's
`demo_progress` table under one fixed demo student. The application still has
no authenticated identity or per-student isolation, and this data is shared
by everyone using the configured local database. Accordingly, the
account-isolation acceptance criteria in #9 and #17 are deferred rather than
claimed as satisfied. These issues should remain open until real identity and
secure ownership are implemented and tested.

No teammate review is claimed; the owner explicitly waived that requirement
for otherwise-complete stories.
