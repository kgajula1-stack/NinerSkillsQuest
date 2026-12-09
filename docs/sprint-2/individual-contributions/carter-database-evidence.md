# Carter Hofmann: Sprint 2 Database Evidence

The local PostgreSQL database was configured for Prisma, initialized with the
committed migration, and populated with the illustrative reference data using
the seed script. See the [database setup guide](../database-setup.md) for
connection configuration and setup commands.

The database API integration test passed:

```text
npm run test:db -> Passed: 1 test
```

The test verified that course selections persist and that database operations
are validated.

![Database setup and passing integration test](./Carter-Screenshots/dbSetupAndTestVerification.png)
