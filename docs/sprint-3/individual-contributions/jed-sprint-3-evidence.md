# Jed Duncan: Sprint 3 contribution evidence

GitHub account: `Reshicrom6`

## Implementation and verification

| Issue | My contribution | Evidence |
| --- | --- | --- |
| [#9](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/9) | Added database-backed saving and reopening of career itinerary activities. | [Commit `239914c`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/239914cd4192ba668ba7b8ac0700fb78c74a3bf7) · [Test results](../issue-details/issue-9-test-results.md) |
| [#15](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/15) | Added completion controls, persisted completion status, and displayed completion totals. | [Commit `0478b3d`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/0478b3d7b5bbe64e4c76d9d42301f2b33c3f192c) · [Test results](../issue-details/issue-15-test-results.md) |
| [#14](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/14) | Added activity reordering with automatic saving and restored the last confirmed order when a save failed. | [Commit `1242557`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/12425573d8de60bf4125be829eb76dd4d621c32d) · [Test results](../issue-details/issue-14-test-results.md) |
| [#13](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/13) | Added an explained readiness score based on distinct recorded target skills. The dashboard shows the formula and the matched and total counts. | [Commit `84d3837`](https://github.com/kgajula1-stack/NinerSkillsQuest/commit/84d38372643147ace292471de7aaea92ba9515f7) · [Test results](../issue-details/issue-13-test-results.md) |

I confirmed all four PostgreSQL integration tests passed on `main` at
`0ffa800` using a dedicated local test database. The suite covered catalog-only
seed preservation, completed-course persistence, demo progress revision checks,
and experience persistence and student scoping. The [team report](../deliverables.md)
records the command and the browser verification for itinerary persistence.

## Engineering decisions and carryover

I kept itinerary completion and readiness scoring independent. Completing a
saved activity updates itinerary progress. The readiness score changes when the
student's recorded skills change relative to the selected goal.

The itinerary reopens after refresh for the shared demo identity. Issue #9
remains open for authenticated account persistence and verification that each
student can access only their own itinerary. The [team security analysis](../security-analysis.md)
documents that limitation and its proposed mitigation.

My [individual security analysis](./jed-security-analysis.md) covers itinerary
ownership, stale order updates, and how users interpret the readiness score.
