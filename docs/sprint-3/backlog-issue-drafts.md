# Sprint 3 Backlog Issue Drafts

## Prisma dependency remediation

**Suggested priority:** High. **Owner:** Pending team assignment.

[#26](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/26) closed the
audit review. The last recorded audit lists four high-severity findings in the
Prisma CLI/config dependency chain. Track remediation separately from the audit.

- [ ] Rerun the dependency audit and record which findings still apply.
- [ ] Review a compatible Prisma upgrade or mitigation and verify it on the
  dedicated PostgreSQL test database before integrating it.
- [ ] Rerun client generation, the database integration suite, lint, and build.
      Record remaining findings and their disposition.

The proposed progress validation and Prisma remediation work is tracked in
[#47](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/47) and
[#48](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/48). Account
isolation remains tracked in #9 and #17. The remaining drafts are proposals.

## Draft 1 — Validate demo progress snapshots at the API boundary

**Suggested priority:** High before any hosted or multi-user deployment;
medium while loopback-only.

**User story**

As the application, I need to validate persisted demo progress on the server
so malformed or forged client state cannot corrupt shared records or award
unearned rewards.

**Acceptance criteria**

1. The `goal` and `progress` categories each have an explicit runtime schema.
2. Unknown fields, invalid IDs, malformed task/evidence state, and
   inconsistent XP/badge values are rejected with a clear 4xx response.
3. Reward eligibility and award values are calculated from validated
   server-side facts rather than accepted from client-supplied values.
4. Request size is bounded in bytes and invalid payloads do not change the
   stored data or revision.
5. Tests cover invalid shapes, forged reward state, oversized multibyte input,
   and successful existing demo progress updates.

**Context:** `server/api.mjs` currently checks that `data` is a non-array
object and that `revision` is a nonnegative safe integer, then stores `data`
as JSON.

## Draft 2 — Add a repeatable clean-profile playtest workflow

**Suggested priority:** Medium.

**User story**

As a student or tester, I want a documented way to start a clean demo session
without altering other demo users' data so first-use guidance and recovery
flows can be tested reliably.

**Acceptance criteria**

1. A clean-profile test can be created with isolated test data or a dedicated
   test database.
2. The workflow never resets the shared local demo student's progress.
3. Playtest instructions identify which state is disposable and how cleanup
   is performed.
4. A first-time journey can be tested without existing browser or database
   progress changing the expected UI.

**Context:** The earlier browser playtest used a page with existing sample
progress; future acceptance testing should be isolated from shared demo data.

## Draft 3 — Run database integration tests against a dedicated test database

**Suggested priority:** High before database or Prisma migrations.

**User story**

As a contributor, I want a dedicated migrated test database so API persistence
and migration behavior can be verified without using the shared development
or production database.

**Acceptance criteria**

1. Setup instructions document a separate `DATABASE_URL_TEST` database.
2. The test runner refuses to run if the configured target is not clearly
   separate from development/production.
3. CI or a documented local command applies migrations and runs
   `npm run test:db`.
4. Test records are cleaned up even when an assertion fails.
5. No secret connection string is committed or printed in test output.

**Context:** `DATABASE_URL_TEST` was not configured for this Sprint 3
verification, so the database integration suite was not run.
