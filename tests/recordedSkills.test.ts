import { describe, expect, it } from "vitest";
import { getRecordedSkillIds, getResumeSkillNames } from "../src/data/recordedSkills";

describe("recorded skills", () => {
  it("deduplicates course and rewarded quest skills", () => {
    expect(getRecordedSkillIds(["java", "api", "java"], ["api", "web"])).toEqual([
      "java",
      "api",
      "web",
    ]);
  });

  it("exports recorded names only, excluding target skills and duplicate names", () => {
    const names = new Map([
      ["java", "Java"],
      ["api", "API Development"],
      ["target", "Target Skill"],
      ["java-alias", "Java"],
    ]);
    expect(
      getResumeSkillNames(["java", "api", "target", "java-alias"], ["target"], names),
    ).toEqual(["Java", "API Development"]);
  });
});
