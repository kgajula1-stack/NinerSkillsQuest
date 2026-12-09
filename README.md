# Niner Skills Quest

Niner Skills Quest is a local demo that helps UNC Charlotte students explore
how their recorded learning relates to a career goal. It suggests courses,
resources, and project quests to help plan next steps.

## Team

- Kaushal Gajula
- Carter Hofmann
- Jed Duncan
- Francis Gning
- Neil Epuru

The team did not assign individual Scrum roles.

## What you can do

1. Choose a career roadmap and a fictional Charlotte employer.
2. Record completed courses and optional project or work experiences.
3. Compare recorded skills with the skills in your goal. The dashboard shows
   the percentage of distinct goal skills represented in your records.
4. Save suggested activities to an itinerary, reorder them, and mark them
   complete.
5. Work through a project quest, submit a GitHub repository link, and claim
   a self-reported XP reward and badge.
6. View your progress and copy recorded skills for a resume.

You can also try importing the synthetic transcript sample. Review and
confirm suggested courses before saving them.

**This is a shared demo, not a student account system.** Everyone using the
same database shares one demo student's data. Signing out does not delete it.
Use sample data only; do not upload real transcripts or enter personal data.
Do not expose the API publicly.

Skills, readiness scores, evidence, and badges are suggestions or
self-reported records, not verified qualifications or hiring predictions.
Check the official UNC Charlotte catalog for current courses, prerequisites,
and availability.

## Get started

You need Node.js 22.12 or newer and a local PostgreSQL database.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a local database and configure `DATABASE_URL` in `.env`. Start with
   `.env.example` if you do not already have an `.env` file. See the
   [database setup guide](./docs/sprint-2/database-setup.md) for detailed instructions.

3. Generate the database client, apply the existing migrations, and seed the
   demo catalog:

   ```sh
   npm run db:generate
   npm run db:migrate:deploy
   npm run db:seed
   ```

4. Start the API and frontend in **separate terminals**:

   ```sh
   npm run dev:api
   ```

   ```sh
   npm run dev
   ```

5. Open the local URL printed by Vite and select **Start local demo**.

The full seed refreshes reference data and may deactivate old
recommendations. For catalog-only updates and other database details, see the
[database setup guide](./docs/sprint-2/database-setup.md).

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run unit tests |
| `npm run test:itinerary` | Run itinerary API tests |
| `npm run lint` | Check code quality |
| `npm run build` | Type-check and build the frontend |
| `npm run test:db` | Run database integration tests |

Database integration tests require a **separate test database** configured
with `DATABASE_URL_TEST`. Never point them at a shared or production database.

## How it works

- The frontend is a Vite/TypeScript application.
- A local Node.js API uses Prisma to read and save data in PostgreSQL.
- Course, roadmap, employer, and recommendation data are loaded from the
  database. The quest catalog is included in the application.
- Course and roadmap mappings are app-maintained suggestions; employers are
  fictional. Quest evidence is submitted but not verified.

The API uses a fixed demo student and listens on the local machine. It does
not authenticate users or isolate their data. See the
[database setup guide](./docs/sprint-2/database-setup.md) for setup and security details.

## More information

- [Documentation by sprint](./docs/README.md)
- [Sprint 1 assignment deliverables](./docs/sprint-1/assignment-deliverables.md)
- [Kaushal's Sprint 1 contribution details](./docs/sprint-1/individual-contributions/kaushal-details.md)
- [Sprint 3 deliverables and test results](./docs/sprint-3/deliverables.md)
- [Dependency audit results](./docs/sprint-2/dependency-audit-results.md)

GitHub Copilot assisted with implementation, tests, and documentation. Figma
MCP was used to access the design reference and export a screenshot; the
career-goal UI was not verified against inspectable Figma layers.
