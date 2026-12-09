# Sprint 2 database setup plan

## Phase 1 status

PostgreSQL with Prisma is implemented. The Supabase development database has
the current committed migrations and a snapshot of the local application data,
followed by the current reference seed. The source snapshot had no course
selections, goals, itinerary, progress, or experiences. Teammate access remains
unverified. The local app continues to use local PostgreSQL; demo sign-in remains
browser-local and is not authentication.

## Selected persistence scope

### Persisted reference data

- Courses
- Skills
- Course-to-skill mappings
- Career roadmaps
- Roadmap-to-skill mappings
- Employers
- Learning recommendations

Courses, skills, roadmaps, mappings, and recommendations are seeded from
`src/data/`. Illustrative employer profiles are seeded from
`src/data/careerGoals.ts`.

The seed includes all 113 ITCS, ITIS, and ITSC course descriptions in the
[2026–27 undergraduate catalog PDF](https://catalog.charlotte.edu/mime/media/view/10/5658/2026-2027-Undergraduate-Catalog.pdf).
Each course retains a catalog URL and year; PDF links identify the source page.
Fixed credits are recorded where stated, while variable credits are left unset.
Courses without reviewed mappings remain selectable but do not add skills.
The historical IDs `itcs-2214` and `itcs-3155` are kept
to preserve existing references, although their current catalog codes are
ITSC 2214 and ITSC 3155. Mapping bases describe app-maintained suggestions,
not official outcomes. Consult the catalog and an advisor for requirements.

The roadmap records link to roadmap.sh rather than copying its content, in
accordance with its [license](https://github.com/nilbuild/developer-roadmap/blob/master/license).
Roadmap mappings and 18 new skill labels are app-authored, not official
roadmap.sh data. Expanded targets can change existing readiness percentages.

### Persisted student data

- Student profile
- Completed course selections
- Shared demo goal and progress snapshots (`demo_progress`)
- Saved itinerary activities
- Self-reported project and experience entries and their skill mappings

### Derived data

The application will calculate current skills, matched target skills,
unmatched target skills, and the target skill profile from persisted
relationships. These values will not be stored separately, which avoids
duplicating data that can become inconsistent.

### Session-only data

Search text, draft course selection, selected recommendation UI state,
accessibility announcements, temporary messages, and the local demo sign-in
state are not database entities. The demo sign-in is not real authentication.

### Shared demo progress

The local API saves goal selections and quest/evidence/reward
snapshots in `demo_progress`, keyed by the existing fixed demo student and
category. Revision checks reject stale saves. Saved itinerary activities use
separate database records. Browser goals and prior itineraries can be reviewed
and selectively imported; neither source is deleted. None of these records
is associated with a verified identity; anyone using the local demo shares them.
Sign-out does not erase them. Do not use real student or sensitive data.

The seed upserts the shared demo student with ID
`00000000-0000-0000-0000-000000000001` and the illustrative employer profiles.
It does not create course selections or progress, and it does not overwrite
existing student selections, goals, or progress. The `demo_progress` table
enables RLS without Data API policies and revokes direct Data API role grants;
the server database role needs appropriate privileged access. Supabase Auth,
per-user RLS policies, and hosted deployment are deferred; this loopback-only
demo API is not suitable for real user data.

Project/Experience entries are stored for the shared demo student in PostgreSQL.
Experience skill IDs
are combined with course-derived skill IDs when calculating skill matches.
Older browser entries are imported only after explicit review and confirmation,
and their browser copies are left intact. The experience tables enable RLS
without Data API policies and revoke Data API role grants; the server's database
role must have appropriate privileged access. This does not provide user
authentication or make the shared demo suitable for real personal data.

## Entity and attribute model

### Student

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | UUID or stable string | Primary key |
| `email` | string | Required and unique |
| `displayName` | string | Required |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

Real authentication is outside the current sprint scope. This entity provides
ownership for persisted student data.

### Course

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | stable string or UUID | Primary key |
| `code` | string | Required and unique |
| `title` | string | Required |
| `catalogYear`, `sourceUrl`, `verifiedAt` | string / datetime | Nullable source metadata |
| `credits` | integer | Nullable when not verified |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

### Skill

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | stable string or UUID | Primary key |
| `name` | string | Required and unique |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

### CourseSkill

This join entity maps courses to skills. Its composite primary key is
`(courseId, skillId)`, preventing duplicate mappings.

| Attribute | Type | Constraints |
| --- | --- | --- |
| `courseId` | foreign key | References `Course` |
| `skillId` | foreign key | References `Skill` |

### StudentCourse

This join entity records courses completed by a student. Its composite primary
key is `(studentId, courseId)`, preventing duplicate selections.

| Attribute | Type | Constraints |
| --- | --- | --- |
| `studentId` | foreign key | References `Student` |
| `courseId` | foreign key | References `Course` |
| `completedAt` | datetime | Required |
| `createdAt` | datetime | Required |

### CareerRoadmap

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | stable string or UUID | Primary key |
| `name` | string | Required and unique |
| `description` | string | Required |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

### RoadmapSkill

This join entity maps target skills to a career roadmap. Its composite primary
key is `(roadmapId, skillId)`.

| Attribute | Type | Constraints |
| --- | --- | --- |
| `roadmapId` | foreign key | References `CareerRoadmap` |
| `skillId` | foreign key | References `Skill` |

### Employer

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | stable string or UUID | Primary key |
| `name` | string | Required |
| `location` | string | Required |
| `industry` | string | Required |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

Employer records are illustrative demo data, not verified endorsements or
hiring requirements.

### StudentCareerGoal

This legacy model remains available but is not used by the current demo UI;
the UI stores its possibly incomplete selection in `DemoProgress`.

Each student has at most one active goal in the current UI. Therefore,
`studentId` is the primary key for this entity.

| Attribute | Type | Constraints |
| --- | --- | --- |
| `studentId` | foreign key | Primary key; references `Student` |
| `roadmapId` | foreign key | References `CareerRoadmap` |
| `employerId` | foreign key | References `Employer` |
| `createdAt` | datetime | Required |
| `updatedAt` | datetime | Required |

Goal history is out of scope. A future version can add a separate goal ID and
an active/ended status if historical goals become necessary.

### DemoProgress

`DemoProgress` holds a JSON snapshot for either `goal` or `progress`, with a
composite `(studentId, category)` key and optimistic revision. Progress holds
the ordered itinerary and quest task/evidence/reward state. This is demo-only
storage, not a substitute for account ownership or RLS.

### Recommendation

| Attribute | Type | Constraints |
| --- | --- | --- |
| `id` | UUID or stable string | Primary key |
| `skillId` | foreign key | References `Skill` |
| `title` | string | Required |
| `url` | string | Required |
| `type` | string or enum | Required |
| `createdAt` | datetime | Required |

Recommendation types currently represent electives and practice resources.

## Relationships

```text
Student 1 ──── 0..* StudentCourse 0..* ──── 1 Course
Course 1 ──── 0..* CourseSkill 0..* ──── 1 Skill
CareerRoadmap 1 ──── 0..* RoadmapSkill 0..* ──── 1 Skill
Student 1 ──── 0..1 StudentCareerGoal
Student 1 ──── 0..* DemoProgress
CareerRoadmap 1 ──── 0..* StudentCareerGoal
Employer 1 ──── 0..* StudentCareerGoal
Skill 1 ──── 0..* Recommendation
```

## Current data-to-entity mapping

| Existing source | Persistence destination |
| --- | --- |
| `skills[]` in `src/data/catalog.ts` | `Skill` |
| `courses[]` in `src/data/catalog.ts` | `Course` |
| `course.skillIds[]` | `CourseSkill` |
| `careerRoadmaps[]` in `src/data/careerGoals.ts` | `CareerRoadmap` |
| `roadmap.skillIds[]` | `RoadmapSkill` |
| Existing illustrative employer records | `Employer` (not seeded) |
| Recommendation data in `src/data/recommendations.ts` | `Recommendation` |
| `completedCourseIds` in `courseSelectionStore.ts` | `StudentCourse` |
| Selected roadmap and employer IDs | `DemoProgress` (`goal`) |
| Itinerary, quest tasks, evidence, and rewards | `DemoProgress` (`progress`) |
| `targetProfile` and skill comparison results | Derived query results |

Stable IDs already used by the catalog, such as `backend-developer`, should
remain unchanged when the seed data is created.

## Integrity and deletion rules

- Deleting a student cascades to that student's `StudentCourse` and
  `StudentCareerGoal` and `DemoProgress` records.
- Deleting a course, skill, roadmap, or employer is restricted when dependent
  records exist.
- Course-skill and roadmap-skill mappings may be changed only as intentional
  catalog maintenance.
- Reference records should normally be updated or retired rather than
  casually deleted.
- Foreign keys and unique constraints must be enforced by the database, not
  only by the UI.

## First database-integrated user story

> As a student, I want to save completed courses so that my selected courses
> and mapped skills remain available after restarting the application.

Acceptance criteria:

1. A valid course can be saved for a student.
2. The selection is stored in `StudentCourse`.
3. A duplicate course cannot be selected twice for the same student.
4. Saved courses can be retrieved after restarting the application.
5. Course skills are loaded through `CourseSkill`.
6. Removing a course changes only that student's selection.
7. An unknown course ID is rejected.
8. Database failures produce a visible error message.

## Team verification table

Record only operations actually performed by each member. Do not include
credentials or private connection strings.

| Team member | Operation | Result |
| --- | --- | --- |
| Rithik Neil Epuru (local PostgreSQL 17) | Prisma migration status; API GET (200); invalid-input rejection (400); completed-course POST (201); SQL record verification; API retrieval (200) | Passed |
| Kaushal Gajula (local environment) | Migration status, seed, API add, duplicate and invalid-course rejection, API restart/retrieve, remove | Passed |
| Sprint 3 local catalog refresh | Seeded the sourced catalog, demo student, and illustrative employers; confirmed active recommendations are served | Passed; local development database only |
| Kaushal Gajula (Supabase development project) | Applied migration and seed; API add, duplicate and invalid-course rejection, API restart/retrieve, remove, temporary-student cleanup | Passed |
| Carter Hofmann (local environment) | PostgreSQL setup, migration and seed, `npm run test:db` | Passed; see [individual contribution details](https://github.com/kgajula1-stack/NinerSkillsQuest/blob/sprint-2/docs/Member-Contribution-Details/carter-details.md) |
| Jed Duncan (local environment) | PostgreSQL setup, migration and seed, `npm run test:db` | Passed; see [individual contribution details](https://github.com/kgajula1-stack/NinerSkillsQuest/blob/sprint-2/docs/Member-Contribution-Details/jed-details.md) |
| Carter Hofmann and Jed Duncan (shared Supabase project) | Shared-project connection and operations | Not verified |

## Database choice

The team selected PostgreSQL with Prisma because the application has normalized
relationships between students, courses, skills, roadmaps, employers, and
recommendations. PostgreSQL provides foreign keys and composite constraints,
while Prisma provides typed access, migration files, and a reproducible seed
workflow.

The verified configurations include local PostgreSQL for each member and a
Supabase development project verified by Kaushal. The shared project is not
verified for Carter or Jed; local test results do not establish hosted access.
Keep connection credentials in each member's local `.env` file and never
commit or post them.

## Teammate installation and local setup

These steps create the same database structure and seed data on each
teammate's computer. They do not give a teammate access to the PostgreSQL
server running on another computer.

### 1. Install prerequisites

Install Node.js 22.12 or newer, Git, and PostgreSQL 17. On Windows,
PostgreSQL can be installed with:

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --exact `
  --accept-package-agreements --accept-source-agreements
```

Follow the installer instructions and remember the password configured for the
local `postgres` database user. Do not expose the development server to other
computers or the public internet.

Confirm that the PostgreSQL service is running:

```powershell
Get-Service -Name postgresql-x64-17
```

Confirm the command-line client is available:

```powershell
psql --version
```

### 2. Clone and install the project

```powershell
git clone https://github.com/kgajula1-stack/NinerSkillsQuest.git
cd NinerSkillsQuest
npm install
```

### 3. Create a local database

Set `PGPASSWORD` only for the current PowerShell session, using the password
configured during PostgreSQL installation:

```powershell
$env:PGPASSWORD="your-local-postgres-password"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" `
  -h localhost -U postgres -d postgres `
  -c "CREATE DATABASE niner_skills_quest;"
```

If the database already exists, PostgreSQL will report that it exists; this is
safe to ignore.

### 4. Configure the local environment

Copy `.env.example` to `.env` and replace the password placeholder:

```powershell
Copy-Item .env.example .env
```

The local file should contain a connection string in this format:

```env
DATABASE_URL="postgresql://postgres:your-local-postgres-password@localhost:5432/niner_skills_quest"
```

Never commit `.env`, paste its contents into an issue, or include it in a
screenshot. Verify that Git ignores it:

```powershell
git check-ignore -v .env
git ls-files .env
```

The first command should show the `.gitignore` rule. The second command should
produce no output.

### 5. Generate and initialize Prisma

Run the following commands from the repository root:

```powershell
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run build
```

`npm run db:migrate:deploy` applies committed Prisma migrations without
creating a new migration. The seed loads the sourced catalog, app-curated
roadmap mappings, illustrative demo employers, and linked recommendations in
a transaction. It upserts the fixed demo student and current reference data,
preserves extra course and roadmap mappings, and marks stale
recommendations inactive rather than deleting them. It does not create student
selections or progress.

To update the catalog, roadmaps, mappings, and new-skill recommendations
without writing student or employer records or deactivating unrelated
recommendations, use `npx tsx prisma\seed.ts --catalog-only`. Existing
extra mappings are preserved; seeded records and matching mapping metadata
are upserted.

### 6. Verify access

Check the database through the PostgreSQL CLI:

```powershell
$env:PGPASSWORD="your-local-postgres-password"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" `
  -h localhost -U postgres -d niner_skills_quest `
  -c "\dt"
```

Or open Prisma Studio:

```powershell
npm run db:studio
```

Open [http://localhost:5555](http://localhost:5555), then stop Prisma Studio
with `Ctrl+C` when finished.

### 7. Run the database-backed course workflow

Start the API and frontend in separate terminals:

```powershell
# Terminal 1
npm run dev:api

# Terminal 2
npm run dev
```

Open the Vite URL printed in Terminal 2. The completed-course workflow now
loads, adds, and removes selections through the Prisma API and PostgreSQL.
The API validates unknown course IDs and returns a conflict for duplicate
selections. The browser does not connect directly to PostgreSQL.

The browser also loads courses, skills, roadmaps, employers, and learning
recommendations from the API's `/api/catalog` endpoint. The seed script uses
the files in `src/data/` to populate PostgreSQL; the browser does not import
those files for runtime catalog data. Shared demo goals and progress are stored
in PostgreSQL; old browser-local records are not imported.

### Run the database API integration test

Set `DATABASE_URL_TEST` in the current shell to a migrated and seeded
PostgreSQL test database, then run:

```powershell
npm run test:db
```

The test creates a uniquely identified temporary student, exercises the
completed-course API, restarts the API server to verify persistence, and
deletes that student in cleanup. It requires the seeded `itcs-2214` course.
Use a test database, not a shared or production database. The recorded local
verification used the existing local PostgreSQL database and cleaned up its
temporary student; a separate test database is recommended for repeated or
team runs.

## Supabase development database

The development project has the seven committed Prisma migrations and a
local-data snapshot updated with the current reference seed. RLS is enabled
and direct grants to `PUBLIC`, `anon`, `authenticated`, and `service_role`
are revoked on its application tables and Prisma migration table. This
additional hosted hardening is not fully encoded in the committed migrations;
review RLS and grants when recreating the database or adding tables. The server
requires an appropriately privileged database role.

Do not use the shared demo API for real users: authentication, least-privilege
server access, and per-user access tests are future work. Review the remote
migration history and target and obtain explicit confirmation before hosted
changes. Never put connection credentials in source files or chat.

## Teammate connection options

The Supabase development project is available as the potential shared
PostgreSQL environment, but each teammate's access still needs to be verified.
Share the connection string only through an approved secure channel; each
teammate stores it in their own ignored `.env`.

Alternatively, a teammate can use a separate local PostgreSQL database and
apply the same committed migrations and seed script. `localhost` always means
the computer running the command and does not connect to another teammate's
local server.

Do not expose a home computer's PostgreSQL port to the public internet. Do not
commit a shared connection string, password, private key, or service-account
credential. When documenting a provider, include only the provider, database
name, non-secret variable names, and connection procedure here; distribute
actual secrets separately.

## Prisma workflow for schema changes

When the schema changes:

```powershell
npm run db:migrate -- --name describe-your-change
npm run db:generate
npm run db:seed
```

Commit `prisma/schema.prisma` and the new `prisma/migrations/` directory.
Teammates can pull the changes and apply them to their own local database with:

```powershell
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

Do not edit an existing migration that has already been applied. Create a new
migration for each schema change.
