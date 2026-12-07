import { describe, expect, it } from "vitest";
import { calculateReadinessScore } from "../src/data/readinessScore";

describe("career readiness score", () => {
  it("uses distinct matched and target skills and rounds to a whole percent", () => {
    expect(
      calculateReadinessScore(
        ["java", "api", "database", "java", "api"],
        ["java", "api", "database", "web-development", "java"],
      ),
    ).toEqual({
      status: "ready",
      matchedSkillCount: 3,
      targetSkillCount: 4,
      percentage: 75,
    });
  });

  it("does not produce a score without a goal or target skills", () => {
    expect(calculateReadinessScore([], null)).toMatchObject({
      status: "missing-goal",
      percentage: null,
    });
    expect(calculateReadinessScore(["java"], [])).toMatchObject({
      status: "empty-target",
      percentage: null,
    });
  });
});
