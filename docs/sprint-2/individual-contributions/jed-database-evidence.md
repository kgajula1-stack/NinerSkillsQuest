# Jed Duncan: Sprint 2 Database Evidence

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

![Database setup and passing integration test](./Jed-Screenshots/dbtestevidence.png)

## Sprint 2 follow-up checklist

- [ ] Team database connection and operations verified
- [ ] Current database verification screenshot added
- [ ] Sprint 2 contribution linked to the final submission issue or pull request
