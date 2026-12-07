# Niner Skills Quest playtest feedback

**Initial playtest date:** December 7, 2026  
**Perspective:** UNC Charlotte student exploring the application as a first-time
user  
**Environment:** Shared browser page at `http://127.0.0.1:4173/`; local demo
session with existing sample progress

## Summary

The page labels the experience as a local demo and explicitly warns users not
to enter personal data, so I would use it to explore the workflow with sample
information, but not for a real transcript, personal account, or private
project. Navigation between the dashboard, career goal, courses, skill review,
and itinerary was understandable. The skill review clearly says that
coursework is only possible exposure and that an unrecorded skill is not proof
that a student lacks it.

At the time of this initial playtest, the biggest blocker was the stale local
catalog: it offered only one course, one roadmap, and one generic employer,
and its recommendation links pointed to `example.test`. The initial snapshot
also showed a singular/plural wording defect. These observations were later
verified as resolved in the local development database and current UI; see
“Follow-up status” below.

## Journey and observations

1. **Existing quest page → itinerary → dashboard:** Main navigation worked.
   The itinerary showed the saved course, skill association, completion
   status, and available mark-complete/remove controls. Dashboard displayed the
   selected goal, readiness percentage, itinerary count, and quest-reward
   summary.
2. **Career goal:** The saved Backend Developer goal and generic employer
   appeared as expected. The page explained that employers and target skills
   are illustrative.
3. **Courses:** The live catalog had one course (`ITCS 2214 — Data Structures`),
   already selected. Search therefore said “You have added every supported
   demo course”; there was no other course to try. The served API catalog
   confirmed only that one course, while the repository seed source defines
   three. This limits the central course workflow and makes it hard to explore
   different skill mappings.
4. **Skill review:** The comparison showed one matched and three unrecorded
   target skills. The wording correctly avoids presenting unrecorded skills as
   deficiencies. However, the available UNC Charlotte elective and practice
   resource both linked to `example.test`, a placeholder domain, rather than a
   usable resource.
5. **First-use / sign-out screen:** The screen says this is a local demo, does
   not authenticate identities or protect personal data, and instructs the
   student to use sample information only. This is clear enough for a demo,
   but means I would not use it as an account or expect my progress to be
   private. Signing back in restored the existing demo progress.

## Findings

### High — Running catalog and recommendations contain incomplete/test data

The `/api/catalog` response returned one course, one roadmap, one generic
employer, and recommendation URLs at `https://example.test/course` and
`https://example.test/api`. The checked-in seed source contains three courses,
multiple roadmaps/employers, and curated recommendation URLs. A student cannot
try the breadth of the course workflow, and the displayed learning links are
not usable.

**Recommended action:** Reconcile the deployed/local database catalog with
the committed seed and verify the API response and rendered links. Avoid
removing existing student selections while repairing reference data.

### Low — Activity count grammar is incorrect for one item

With one saved activity, the dashboard says “1 saved activities” and the
itinerary says “0 of 1 activities complete.” Use singular “activity” for a
count of one and plural “activities” otherwise.

### Known product limitation — No real accounts or isolation

The local demo warning is explicit, but the sign-in/sign-out flow is not
authentication. Career goal, itinerary, quest progress, and the database
course API are not securely isolated per student. This is already documented
in the README and tracked in the existing account-persistence backlog; do not
use real or sensitive student information.

## Issues and follow-up

No GitHub issues were created from this playtest. Existing account-persistence
and itinerary-completion issues were not duplicated. The available GitHub
integration was read-only; proposed copy-ready issues are in
[Sprint 3 backlog issue drafts](./sprint-3-backlog-issue-drafts.md).

## Test limitations

The shared browser already contained demo progress, so this was an exploratory
test rather than a clean-profile onboarding test. I did not submit evidence,
claim a reward, remove saved activities, or change career/course selections.
The course/recommendation problem was confirmed from the read-only `/api/catalog`
response and displayed links.

## Follow-up status

A later seed and API check against the local development database confirmed
10 courses, 5 roadmaps, 3 illustrative employers, 12 skills, 10 active
recommendation groups, and zero active `example.test` URLs. The API filters
inactive recommendations. Browser search for ITSC returned 8 courses. The
activity-count formatter now uses singular “activity” for a count of one and
plural “activities” otherwise; the browser smoke check verified the zero-count
plural output. It did not mutate shared progress to exercise the one-item
case.

This follow-up was verified locally; it does not assert a deployment or
hosted database update. A clean-profile playtest of recommendation links
remains future work.
