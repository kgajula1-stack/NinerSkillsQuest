import { compareTargetSkills } from "./skillGap";

export interface ReadinessScore {
  status: "missing-goal" | "empty-target" | "ready";
  matchedSkillCount: number;
  targetSkillCount: number;
  percentage: number | null;
}

export function calculateReadinessScore(
  recordedSkillIds: readonly string[],
  targetSkillIds: readonly string[] | null,
): ReadinessScore {
  const comparison = compareTargetSkills(recordedSkillIds, targetSkillIds);
  if (comparison.status !== "ready") {
    return {
      status: comparison.status,
      matchedSkillCount: 0,
      targetSkillCount: 0,
      percentage: null,
    };
  }

  const targetSkillCount =
    comparison.matchedSkillIds.length + comparison.unmatchedTargetSkillIds.length;
  return {
    status: "ready",
    matchedSkillCount: comparison.matchedSkillIds.length,
    targetSkillCount,
    percentage: Math.round((comparison.matchedSkillIds.length / targetSkillCount) * 100),
  };
}
