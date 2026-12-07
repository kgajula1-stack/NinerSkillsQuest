# Niner Skills Quest

A local demo for selecting completed courses and seeing their suggested skills.
Students can also choose an illustrative career roadmap and Charlotte employer
to define a local career goal. Course and roadmap skills represent possible
exposure or targets, not verified skill mastery.

## Setup

Requires Node.js 22.12+ and a configured local/development PostgreSQL database.
Follow
[docs/database-setup.md](./docs/database-setup.md) to create the database,
configure `.env`, apply migrations, and seed the catalog.

```sh
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

Start the API and frontend in separate terminals:

```sh
npm run dev:api
```

```sh
npm run dev
```

Open the local URL Vite prints. The browser loads the course, skill, roadmap,
employer, and recommendation catalog from the PostgreSQL-backed API. The
corresponding files in `src/data/` seed that database; the curated quest
catalog in `src/data/quests.ts` is local demo content.

The catalog includes all 113 ITCS, ITIS, and ITSC course descriptions in the
[2026–27 undergraduate catalog PDF](https://catalog.charlotte.edu/mime/media/view/10/5658/2026-2027-Undergraduate-Catalog.pdf).
Some courses have no reviewed skill mappings yet and therefore add no skills.
The five linked roadmap.sh roadmaps include 18 additional, app-authored skill
labels; the expanded target lists can change readiness percentages.

To update only the catalog and new-skill recommendations in an existing local
database, preserving extra mappings and unrelated recommendations, run:

```powershell
npx tsx prisma\seed.ts --catalog-only
```

This mode does not write student or employer records or progress.

## Commands

```sh
npm run build
npm test
npm run lint
```

The API/database integration test uses a PostgreSQL test database configured
with `DATABASE_URL_TEST`:

```sh
npm run test:db
```

The test uses a temporary student and removes it during cleanup. Point
`DATABASE_URL_TEST` at a test database, not a shared or production database.

See [remaining-issues test results](./docs/remaining-issues-test-results.md)
and [dependency audit results](./docs/dependency-audit-results.md) for prior
feature and dependency verification.

## Usage

Select **Start local demo** to open the prototype. This is not identity
verification or authentication. Use sample information only: completed courses, goals, itinerary, quest
progress, evidence, and rewards are stored under one shared demo student in
the configured database. Everyone using that development database can see or
change the same demo records. Signing out does not erase them.

Search the database catalog by course code or title, choose a result, and
select **Add course**. Remove individual selections at any time. Completed
courses persist through the Prisma API and mapped skills are derived from their
database relationships. Career goal options, employer profiles, and
recommendations are also loaded from PostgreSQL. The selected career goal is
saved to the shared local demo. API/database errors are shown in the interface.
The search field, course selector, add button, and
labeled remove buttons work with the keyboard; course and skill updates are
announced to assistive technology. Choose a career roadmap and one of the
generic Charlotte employer profiles in the career goal section. The current goal
and roadmap skill targets update immediately and persist in PostgreSQL. The
roadmap and employer selectors are keyboard accessible. With a complete goal,
the dashboard shows a readiness percentage using distinct target skills
matched by completed-course mappings, self-reported experiences, or completed quests with submitted
evidence. The formula and counts are shown; the score is not a hiring
probability or verified mastery. Unmatched targets are not treated as proof of
missing ability. A target skill can show suggested courses, practice resources,
and an associated project quest when one is available. Catalog topics are
suggestions, not confirmed current elective offerings; check the current
catalog and prerequisites.

Add courses, electives, practice resources, or quest projects to the career
itinerary. Activities can be reordered, removed, and marked complete or
incomplete; completion counts and order persist in the local database. Quest
pages show project objectives, deliverables, tasks, and resources. Students can
save task progress and submit an HTTPS GitHub repository link as
submitted/unverified evidence. Completing every task and submitting a link can
record one self-reported XP reward and badge per quest. The profile shows
rewards and recorded skill progress. Resume-ready skills can be copied to the
clipboard; selectable text and manual-copy guidance remain available when
clipboard access is blocked.

Use the dashboard, itinerary, quest, and profile navigation links to move
between views without clearing saved progress. Review and explicitly import a
previous browser goal or itinerary, or activities from the older progress
snapshot; the source data is not deleted. Existing database activities are not
overwritten. Simultaneous edits to snapshots are rejected with a reload message.

The optional synthetic transcript sample is parsed in the browser. Review
course candidates and confirm them before import; only confirmed supported
course IDs are saved.

The course-entry screen follows the supplied Figma course panel. The project or
experience tab supports adding, viewing, editing, and removing self-reported
entries. Their supported skills are combined with course skills in Skill
Review. Project and experience entries are saved for the shared demo student
in PostgreSQL. Existing browser-only records can be reviewed and selectively
imported from the experience tab; importing does not delete the browser copy.
Apply the committed migrations before starting the API.

## Assignment evidence

Shared links and assignment resources are collected in
[docs/assignment-deliverables.md](./docs/assignment-deliverables.md).
Individual contribution details are documented in
[docs/kaushal-details.md](./docs/kaushal-details.md). Shared screenshots and
project evidence are included in [docs/assignment-deliverables.md](./docs/assignment-deliverables.md).

Screenshots include:

- [Completed-course workflow](./docs/screenshots/issue-1-completed-courses.png)
- [Career-goal selection](./docs/screenshots/issue-2-career-goal.png)
- [Skill comparison](./docs/screenshots/issue-3-skill-comparison.png)
- [Local demo session](./docs/screenshots/issue-5-demo-session.png)
- [GitHub Issues](./docs/screenshots/githubIssues.png)
- [Sprint 1 Project board](./docs/screenshots/githubProjectboard.png)
- [Copilot account verification](./docs/screenshots/copilotaccountverification.png)
- [Copilot functionality](./docs/screenshots/copilotVerfication.png)

The evidence document also contains the repository, GitHub Project, Figma,
issue, pull request, test, and build links required for the lab submission.

## Limitations

Course codes and titles are sourced from the 2026–27 UNC Charlotte catalog;
skill mappings are app-maintained suggestions, not official learning outcomes.
Roadmap links point to roadmap.sh; roadmap targets are app-curated, and employer
profiles are fictional demo data, not hiring requirements or endorsements.
Check the applicable catalog year, offerings, prerequisites, and requirements
with an advisor. Quest completion and evidence are self-reported. The API uses
a fixed demo student and binds to loopback; it does not authenticate users or
isolate their data and must not be used for real student data or exposed
publicly. The demo progress table has restrictive RLS, but Supabase Auth,
per-user RLS policies, and hosted rollout are deferred. Transcript parsing
supports only the synthetic sample format;
do not upload a real transcript or personal information. The PDF is read in
the browser, and only selected course IDs are sent to the shared demo API
after confirmation. Discarding a preview does not save coursework; if saving
some courses fails, the preview reports which operation failed and can be retried.

## AI-use disclosure

GitHub Copilot assisted with the course-entry and career-goal implementation,
tests, and project documentation. Figma MCP was used to access the referenced
design page and export its screenshot; it did not provide inspectable
goal-selection layers, so the career-goal UI follows existing application
patterns and the issue acceptance criteria rather than a verified frame
specification. The team should review the implementation and all illustrative
course mappings, roadmap targets, and employer profiles before treating them as
authoritative. No teammate review or approval is claimed here.
