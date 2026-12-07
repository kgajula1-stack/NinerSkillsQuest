# Individual Contribution Details

## Contributor

**Carter Hofmann**

This file records my individual assignment details for Issue #4, separate
from the shared links in [assignment-deliverables.md](./assignment-deliverables.md).

## Individual implementation evidence

### Missing-skill recommendations

The recommendation feature lets students select a skill not recorded by their
current course mappings and review relevant UNC Charlotte electives and
online practice resources. Recommendations are curated demo data, not official
academic guidance or evidence of verified skill mastery. The interface
provides a missing-skill selector, recommendation groups, resource links, and
an empty state when recommendations are unavailable.

![Missing-skill recommendations](./Carter-Screenshots/isssue-4-recommendedCourses.png)

- [Issue #4 plan](./issue-4-plan.md)
- [Issue #4 test results](./issue-4-test-results.md)

## Individual testing evidence

The recorded validation for Issue #4 was:

```text
npm test      -> Passed: 7 test files, 32 tests
npm run build -> Passed
```

Acceptance criteria verified:

- Students can select a missing skill and see related learning options.
- Recommendations include electives and practice resources for supported
  skills.
- Online resources have usable links.
- The interface displays an empty state when recommendations are unavailable.

## Readiness dashboard and account setup

The account-setup flow has three tabs: Career goal, Courses, and Skill review.
**Save and continue** advances through those steps in order, then opens the
separate Readiness Dashboard. The dashboard summarizes course-mapped target
coverage, matching skills, and target skills not yet represented by recorded
courses. The coverage score is not a measure of verified mastery or employer
readiness.

The dashboard pathway shows the most recently recorded course and its
course-mapped skills, followed by the first unrecorded skill in roadmap order.
Selecting a target skill opens Skill review with that skill selected in the
missing-skill dropdown. Targets without curated recommendations can still be
selected and show the existing no-resources state. Profile, Quest Log, Settings,
Upload Transcript, prerequisite sequencing, and readiness validation remain
visible but disabled because they are not implemented.

Implementation is in [main.ts](../src/main.ts), [recommendationStore.ts](../src/state/recommendationStore.ts),
[skillGap.ts](../src/data/skillGap.ts), and [style.css](../src/style.css).
The selected-skill behavior is covered in
[recommendationStore.test.ts](../tests/recommendationStore.test.ts).

Current validation: `npm.cmd run build` passed, all 35 unit tests passed, and
the account-setup navigation and target-skill selection were verified in the
browser.
