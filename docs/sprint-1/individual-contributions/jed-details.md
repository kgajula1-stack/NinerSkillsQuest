# Individual Contribution Details

## Contributor

**Jed Duncan**

This file records my individual assignment details separately from the shared
links in [assignment-deliverables.md](../assignment-deliverables.md).
My Sprint 2 database work is documented in
[separate database evidence](../../sprint-2/individual-contributions/jed-database-evidence.md).

## My development contributions

My work for this submission included:

- Establishing the application foundation and illustrative course catalog.
- Implementing the completed-course workflow and browser persistence.
- Aligning the course-entry UI with the Figma design.
- Verifying the course workflow and documenting testing and handoff notes.
- Updating the course action label to “Check save status.”
- Adding individual GitHub Education, Copilot, and Figma MCP screenshots.
- Developing a Prisma persistence model and database-backed course workflow
  on the separate `databasetesting-jed` branch. This branch is now defunct.

## Individual implementation evidence

### Completed-course workflow

The application supports course search, course selection, duplicate
prevention, removal, derived skill display, and persistence. My original
implementation used browser storage; the current `database_setup` branch
persists completed courses through the Prisma API and PostgreSQL.

Supporting documents:

- [Issue #1 plan](../issue-details/issue-1-plan.md)
- [Issue #1 test results](../issue-details/issue-1-test-results.md)
- [Issue #1](https://github.com/kgajula1-stack/NinerSkillsQuest/issues/1)
- [PR #20](https://github.com/kgajula1-stack/NinerSkillsQuest/pull/20)

### Course-entry design

The course-entry UI was aligned with the Figma course panel, including the
course selector, course preview, suggested-skill chips, and added-items
section. The implementation and verification are recorded in commits
`de4c266` and `4bb1939`.

## Individual tooling and evidence

### GitHub Education

![GitHub Education verification](./Jed-Screenshots/githubeducation.png)

### GitHub Copilot and VS Code

![GitHub Copilot evidence](./Jed-Screenshots/copilot.png)

### Figma MCP

![Figma MCP evidence](./Jed-Screenshots/figmamcp.png)

## Individual testing evidence

The recorded validation for the original completed-course workflow was:

```text
npm test      -> Passed: 2 test files, 10 tests
npm run build -> Passed: TypeScript check and Vite production build
```

Acceptance criteria verified:

- Students can search for, add, and remove supported completed courses.
- Duplicate course selections are prevented.
- Mapped skills update when courses are added or removed.
- Browser refresh restores saved selections.
- Invalid saved data and storage failures produce recoverable messages.
- Course selection and removal work with keyboard navigation.

See [Issue #1 test results](../issue-details/issue-1-test-results.md) for the recorded
browser demonstration and automated test coverage.

## Individual completion checklist

- [x] Individual contribution details documented
- [x] Completed-course implementation and testing evidence linked
- [x] GitHub Education evidence included
- [x] Copilot and VS Code evidence included
- [x] Figma MCP evidence included
