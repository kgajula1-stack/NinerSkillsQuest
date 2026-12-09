# Sprint 3 Security Analysis

## Scope and system context

This review evaluates the current local-demo implementation, not a production
deployment. The Node API listens on `127.0.0.1`; its course selections and
progress use one fixed demo student. The browser's “Start local demo” control
is not authentication. Do not enter real student or sensitive information.

The analysis applies McCumber's Cube to observed code and the dependency audit.
It distinguishes current weaknesses from risks that require deployment or
attacker access to the local machine.

## Application-specific concerns

| Component | Concern and status | McCumber's Cube dimensions | Evidence and impact | Mitigation, priority, and status |
| --- | --- | --- | --- | --- |
| Demo identity and persistence | **Observed weakness:** API requests have no authenticated identity or per-user authorization. All demo progress and completed-course requests use the same fixed student. | **Characteristics:** confidentiality, integrity. **States:** storage, transmission, processing. **Safeguards:** technology, policies/practices, education/awareness. | `server/api.mjs` sets a fixed `DEMO_STUDENT_ID`; `/api/demo-progress` and `/api/courses/completed` do not authenticate a caller. The API is loopback-only, but anyone using this local demo shares the same records and can change them. Deploying this model for real students could expose or mix private records. | **High.** Keep the app loopback-only and demo-only. Before any hosted or multi-user use, implement real authentication, derive the owner ID from the authenticated session, enforce ownership in every query, add database row-level security where supported, and test cross-user isolation. Account isolation remains deferred under open issues #9 and #17; not implemented. |
| Demo progress API | **Observed weakness:** The API validates the outer JSON object and revision, but does not validate the category-specific progress structure or derive rewards server-side. | **Characteristics:** integrity, availability. **States:** processing, storage. **Safeguards:** technology, policies/practices, education/awareness. | `PUT /api/demo-progress/(goal|progress)` accepts any non-array object as `data` and persists it. A caller of the local API can submit forged or malformed task, evidence, XP, and badge values, or replace shared progress with a shape the UI does not expect. The current size check limits the input string to 256 KiB characters but is not a byte-based resource limit. | **Medium for this local demo; high before deployment.** Add runtime schemas for each category, reject unknown or inconsistent fields, calculate reward state from validated server-side facts, enforce a byte-based request limit, and test malformed and forged payloads. Drafted for the backlog; not implemented. |
| Prisma CLI/config dependency chain | **Observed supply-chain risk:** The current audit still reports four high-severity dependency nodes. | **Characteristics:** integrity, availability. **States:** processing, storage. **Safeguards:** technology, policies/practices. | [`dependency-audit-results.md`](../sprint-2/dependency-audit-results.md) records high findings in `deepmerge-ts` 7.1.5, `effect` 3.21.0, `@prisma/config` 6.19.3, and `prisma` 6.19.3. The affected chain is associated with Prisma CLI/config tooling; no exploit in the running API has been demonstrated. A compromised or vulnerable development tool could affect generated code, migrations, or development machines. | **High.** Keep Prisma 6 pinned until a coordinated Prisma 7 migration is reviewed, use a dedicated test database, regenerate the client, test migrations and API behavior, and rerun the audit. Compatible fixes removed moderate and critical findings; the last recorded audit lists four high-severity findings. Issue #26 closed the audit review. The findings remain pending separate Prisma upgrade work. |

## Existing safeguards and residual limitations

- The API binds to `127.0.0.1`, not all network interfaces. This limits
  exposure by default but is not authentication or a production security
  boundary.
- The API rejects malformed JSON, enforces an input-size limit, validates
  course IDs against the database, handles duplicate selections, and uses
  revision checks for stale progress writes.
- Catalog reads select only active recommendations. The seed retains and
  deactivates stale recommendations rather than serving them or deleting them.
- `.env.example` contains placeholders, and `.env` is intended to be ignored.
  Keep real connection strings out of Git, screenshots, issue bodies, and
  documentation.
- A UI sign-in screen and a loopback binding do not prove identity. CORS is
  also not an authorization control.
- Four database integration tests passed against an isolated, migrated and
  seeded local database, as recorded in
  [Sprint 3 deliverables](./deliverables.md).
  No hosted or production database was changed during that verification.

## Backlog and review

The existing issue #26 covers the dependency audit. Account isolation is
already part of the scope of #9 and #17 and must not be duplicated as a new
issue. A copy-ready draft for progress-payload validation is in
[Sprint 3 backlog issue drafts](./backlog-issue-drafts.md).

The available GitHub integration was read-only for issues and projects. The
backlog drafts are not GitHub issues, and no project-board status was changed.
A team member should review this analysis and prioritize the drafts before
implementation or deployment.
