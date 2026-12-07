import { describe, expect, it } from "vitest";
import { careerRoadmaps } from "../src/data/careerGoals";
import { courses, skills } from "../src/data/catalog";
import { getRecommendationsForSkill } from "../src/data/recommendations";
import { roadmapSkills } from "../src/data/roadmapSkills";

describe("demo course catalog", () => {
  it("uses unique stable IDs for courses and skills", () => {
    expect(new Set(courses.map((course) => course.id)).size).toBe(courses.length);
    expect(new Set(skills.map((skill) => skill.id)).size).toBe(skills.length);
  });

  it("maps every course skill ID to a shared skill", () => {
    const skillIds = new Set(skills.map((skill) => skill.id));

    for (const course of courses) {
      for (const skillId of course.skillIds) {
        expect(skillIds.has(skillId), `${course.code} references ${skillId}`).toBe(true);
      }
    }
  });

  it("includes the 2026–27 ITCS, ITIS, and ITSC course-description sections", () => {
    const counts = Object.fromEntries(
      ["ITCS", "ITIS", "ITSC"].map((prefix) => [
        prefix,
        courses.filter((course) => course.code.startsWith(`${prefix} `)).length,
      ]),
    );
    expect(counts).toEqual({ ITCS: 47, ITIS: 34, ITSC: 32 });
    expect(new Set(courses.map((course) => course.code)).size).toBe(courses.length);
    expect(courses.every((course) =>
      course.catalogYear === "2026-2027" &&
      course.sourceUrl?.startsWith("https://catalog.charlotte.edu/"),
    )).toBe(true);
    expect(courses.find((course) => course.code === "ITSC 2214")?.id).toBe("itcs-2214");
    expect(courses.find((course) => course.code === "ITSC 3155")?.id).toBe("itcs-3155");
    expect(courses.find((course) => course.code === "ITIS 2110L")?.credits).toBe(0);
    expect(courses.find((course) => course.code === "ITCS 2050")?.credits).toBeUndefined();
    expect(courses.find((course) => course.code === "ITIS 3135")?.skillIds).toContain("html-markup");
    expect(courses.find((course) => course.code === "ITCS 1101")?.skillIds).toEqual([]);
  });

  it("uses supported shared skill IDs for the career roadmap", () => {
    const skillIds = new Set(skills.map((skill) => skill.id));

    expect(careerRoadmaps.length).toBeGreaterThan(0);
    expect(new Set(careerRoadmaps.map((roadmap) => roadmap.id)).size).toBe(
      careerRoadmaps.length,
    );
    for (const roadmap of careerRoadmaps) {
      expect(new Set(roadmap.skillIds).size).toBe(roadmap.skillIds.length);
      for (const skillId of roadmap.skillIds) {
        expect(skillIds.has(skillId), `${roadmap.name} references ${skillId}`).toBe(true);
      }
    }
  });

  it("adds each new skill to its related roadmap with a learning resource", () => {
    for (const skill of roadmapSkills) {
      const roadmap = careerRoadmaps.find((item) => item.sourceUrl === skill.roadmap);
      expect(roadmap?.skillIds).toContain(skill.id);
      expect(getRecommendationsForSkill(skill.id)?.resources.some(
        (resource) => resource.url === skill.roadmap,
      )).toBe(true);
    }
  });
});
