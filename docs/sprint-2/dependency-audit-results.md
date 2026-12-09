# Dependency audit results

## Fresh audit and compatible fixes

The fresh `npm audit --json` initially reported 12 vulnerable package nodes:
7 moderate, 4 high, and 1 critical. The findings included the ESLint
TypeScript toolchain, `minimatch`, `cross-spawn`, and Prisma CLI configuration
dependencies.

`npm audit fix` applied semver-compatible lockfile updates without changing the
direct dependency ranges in `package.json`. This updated the
`typescript-eslint` toolchain from 8.72.2 to 8.75.0, `cross-spawn` from 7.0.6
to 7.1.2, and vulnerable `minimatch` versions to patched releases. The
critical `cross-spawn` and all moderate findings no longer appear in the
follow-up audit.

After the compatible updates, `npm audit` reports four high-severity package
nodes and no moderate or critical findings:

- `deepmerge-ts` 7.1.5: recursive-object stack exhaustion advisory.
- `effect` 3.21.0: template-literal schema regular-expression denial-of-service
  advisory.
- `@prisma/config` 6.19.3 and `prisma` 6.19.3: affected through those
  transitive packages.

The lockfile marks this Prisma CLI/config chain `devOptional`; `prisma` is
declared in `devDependencies`, while application API code imports
`@prisma/client`. The findings are therefore in the Prisma CLI/config tooling
chain rather than a demonstrated request path in the running API. However,
`npm audit --omit=dev --json` also reports the four package nodes in the
current dependency graph, so this report does not claim a clean production-only
audit.

## Prisma major-upgrade assessment

npm reports Prisma 7.10.1 as the available remediation and marks it as a
semver-major change. The repository currently uses Prisma 6.19.3 for both the
CLI and generated client. A forced major upgrade was not applied: the project
needs a coordinated Prisma 7 migration review for generation, schema/config,
migrations, seed execution, and the PostgreSQL API, followed by database
integration validation. `DATABASE_URL_TEST` was not configured, so the
database integration suite could not be safely rerun here.

The follow-up audit still exits nonzero because these four high findings
remain. The compatible package updates passed unit tests, lint, and the
production build. Upgrade Prisma only as a separate reviewed migration with a
dedicated test database; do not use `npm audit fix --force` as a substitute
for that migration.
