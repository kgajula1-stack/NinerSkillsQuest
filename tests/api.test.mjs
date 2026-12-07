import { describe, expect, it } from "vitest";
import { createApiServer } from "../server/api.mjs";

describe("catalog API", () => {
  it("serves catalog, roadmap, employer, and recommendation data from Prisma", async () => {
    let recommendationQuery;
    const recommendations = [
      {
        id: "elective:database-skill:DB 2000",
        skillId: "database-skill",
        skill: { name: "Database Skill" },
        type: "elective",
        title: "DB 2000: Database Elective",
        url: "https://example.test/elective",
        active: true,
      },
      {
        id: "resource:database-skill:Database Practice",
        skillId: "database-skill",
        skill: { name: "Database Skill" },
        type: "practice-resource",
        title: "Database Practice",
        url: "https://example.test/practice",
        active: true,
      },
      {
        id: "resource:database-skill:retired",
        skillId: "database-skill",
        skill: { name: "Database Skill" },
        type: "practice-resource",
        title: "Retired placeholder",
        url: "https://example.test/placeholder",
        active: false,
      },
    ];
    const prismaClient = {
      skill: {
        findMany: async () => [{ id: "database-skill", name: "Database Skill" }],
      },
      course: {
        findMany: async () => [
          {
            id: "database-course",
            code: "DB 1000",
            title: "Database Course",
            skillMappings: [{ skillId: "database-skill" }],
          },
        ],
      },
      careerRoadmap: {
        findMany: async () => [
          {
            id: "database-roadmap",
            name: "Database Roadmap",
            description: "A roadmap from the database",
            skillMappings: [{ skillId: "database-skill" }],
          },
        ],
      },
      employer: {
        findMany: async () => [
          {
            id: "database-employer",
            name: "Database Employer",
            location: "Charlotte, NC",
            industry: "Technology",
          },
        ],
      },
      recommendation: {
        findMany: async (query) => {
          recommendationQuery = query;
          return recommendations.filter(
            (recommendation) => !query.where?.active || recommendation.active,
          );
        },
      },
    };
    const server = createApiServer({ prismaClient });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    try {
      const address = server.address();
      expect(address).toMatchObject({ address: "127.0.0.1" });
      const response = await fetch(`http://127.0.0.1:${address.port}/api/catalog`);
      expect(response.status).toBe(200);
      expect(recommendationQuery.where).toEqual({ active: true });
      expect(await response.json()).toEqual({
        skills: [{ id: "database-skill", name: "Database Skill" }],
        courses: [
          {
            id: "database-course",
            code: "DB 1000",
            title: "Database Course",
            skillIds: ["database-skill"],
          },
        ],
        careerRoadmaps: [
          {
            id: "database-roadmap",
            name: "Database Roadmap",
            description: "A roadmap from the database",
            skillIds: ["database-skill"],
          },
        ],
        employerProfiles: [
          {
            id: "database-employer",
            name: "Database Employer",
            location: "Charlotte, NC",
            industry: "Technology",
          },
        ],
        recommendations: [
          {
            skillId: "database-skill",
            skillName: "Database Skill",
            electives: [
              {
                code: "DB 2000",
                title: "Database Elective",
                url: "https://example.test/elective",
              },
            ],
            resources: [
              {
                title: "Database Practice",
                url: "https://example.test/practice",
              },
            ],
          },
        ],
        activities: [
          {
            id: "elective:database-skill:DB 2000", title: "DB 2000: Database Elective",
            type: "elective", skillId: "database-skill", url: "https://example.test/elective",
          },
          {
            id: "resource:database-skill:Database Practice", title: "Database Practice",
            type: "practice-resource", skillId: "database-skill", url: "https://example.test/practice",
          },
        ],
      });
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    }
  });
});
