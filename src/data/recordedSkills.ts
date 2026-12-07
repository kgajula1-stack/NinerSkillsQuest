export function getRecordedSkillIds(
  courseSkillIds: readonly string[],
  rewardedQuestSkillIds: readonly string[],
): string[] {
  return [...new Set([...courseSkillIds, ...rewardedQuestSkillIds])];
}

export function getResumeSkillNames(
  recordedSkillIds: readonly string[],
  missingTargetSkillIds: readonly string[],
  skillNameById: ReadonlyMap<string, string>,
): string[] {
  const missingTargetIds = new Set(missingTargetSkillIds);
  const seenNames = new Set<string>();
  const names: string[] = [];

  for (const skillId of recordedSkillIds) {
    if (missingTargetIds.has(skillId)) continue;
    const name = skillNameById.get(skillId);
    if (!name || seenNames.has(name)) continue;
    seenNames.add(name);
    names.push(name);
  }

  return names;
}
