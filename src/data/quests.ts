export interface QuestResource {
  title: string;
  url: string;
}

export interface ProjectQuest {
  id: string;
  skillId: string;
  title: string;
  objective: string;
  deliverable: string;
  tasks: { id: string; label: string }[];
  resources: QuestResource[];
  xp: number;
  badgeName: string;
}

export const projectQuests: ProjectQuest[] = [
  {
    id: "java-visualizer",
    skillId: "java",
    title: "Build a Java data-structures visualizer",
    objective: "Practice implementing and explaining common data structures.",
    deliverable: "A small Java application with a README and example output.",
    tasks: [
      { id: "choose-structure", label: "Choose a data structure and define its operations." },
      { id: "implement-structure", label: "Implement the operations and add focused tests." },
      { id: "document-results", label: "Document how to run the project and show example output." },
    ],
    resources: [
      { title: "Java documentation", url: "https://dev.java/learn/" },
      { title: "JUnit 5 user guide", url: "https://junit.org/junit5/docs/current/user-guide/" },
    ],
    xp: 100,
    badgeName: "Java Builder",
  },
  {
    id: "api-service",
    skillId: "api-development",
    title: "Build a small REST API",
    objective: "Practice designing, implementing, and documenting an HTTP API.",
    deliverable: "A runnable API project with documented endpoints and tests.",
    tasks: [
      { id: "design-endpoints", label: "Define resource routes and request/response shapes." },
      { id: "implement-endpoints", label: "Implement the endpoints and input validation." },
      { id: "test-api", label: "Add tests and document how to run the API." },
    ],
    resources: [
      { title: "Spring Guides", url: "https://spring.io/guides" },
      { title: "MDN: HTTP overview", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview" },
    ],
    xp: 100,
    badgeName: "API Builder",
  },
  {
    id: "database-schema",
    skillId: "database-design",
    title: "Design a normalized project database",
    objective: "Practice translating a small application domain into relational tables.",
    deliverable: "A schema diagram, migration, and sample queries.",
    tasks: [
      { id: "model-data", label: "Identify entities, relationships, and constraints." },
      { id: "create-schema", label: "Create a schema with keys and appropriate constraints." },
      { id: "verify-queries", label: "Add sample data and verify representative queries." },
    ],
    resources: [
      { title: "PostgreSQL tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" },
      { title: "Database normalization", url: "https://www.ibm.com/think/topics/database-normalization" },
    ],
    xp: 100,
    badgeName: "Data Modeler",
  },
  {
    id: "accessible-web-app",
    skillId: "web-development",
    title: "Build an accessible web interface",
    objective: "Practice building a responsive interface with semantic HTML and keyboard support.",
    deliverable: "A deployed or runnable web page with a short accessibility checklist.",
    tasks: [
      { id: "build-layout", label: "Create a responsive page with semantic structure." },
      { id: "add-interactions", label: "Make the main interactions usable by keyboard." },
      { id: "review-accessibility", label: "Check labels, focus visibility, and empty states." },
    ],
    resources: [
      { title: "MDN: Learn web development", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development" },
      { title: "W3C: WAI tutorials", url: "https://www.w3.org/WAI/tutorials/" },
    ],
    xp: 100,
    badgeName: "Web Creator",
  },
  {
    id: "agile-mini-sprint",
    skillId: "agile",
    title: "Run a one-week project sprint",
    objective: "Practice breaking a small project into visible, testable work.",
    deliverable: "A prioritized backlog, sprint board, and brief retrospective.",
    tasks: [
      { id: "define-outcome", label: "Write a project outcome and a small set of user stories." },
      { id: "plan-work", label: "Prioritize tasks and define a sprint goal." },
      { id: "reflect", label: "Record completed work, blockers, and one improvement." },
    ],
    resources: [
      { title: "Atlassian Agile Coach", url: "https://www.atlassian.com/agile" },
      { title: "Scrum Guide", url: "https://scrumguides.org/scrum-guide.html" },
    ],
    xp: 100,
    badgeName: "Sprint Planner",
  },
];

export const questsById = new Map(projectQuests.map((quest) => [quest.id, quest]));
export const questsBySkillId = new Map(projectQuests.map((quest) => [quest.skillId, quest]));
