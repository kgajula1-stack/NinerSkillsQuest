import type { Experience, ExperienceType, Skill } from "../types";

export interface ExperienceSummary {
  totalExperiences: number;
  uniqueRecordedSkills: number;
}

export function filterExperiences(
  experiences: readonly Experience[],
  skillsById: ReadonlyMap<string, Skill>,
  query: string,
  category: ExperienceType | "",
): Experience[] {
  const normalizedQuery = query.trim().toLowerCase();

  return experiences.filter((experience) => {
    if (category && experience.type !== category) return false;
    if (!normalizedQuery) return true;

    const skillNames = experience.skillIds
      .map((skillId) => skillsById.get(skillId)?.name ?? "")
      .join(" ");
    const searchableText = `${experience.title} ${experience.description} ${skillNames}`;
    return searchableText.toLowerCase().includes(normalizedQuery);
  });
}

export function summarizeExperiences(
  experiences: readonly Experience[],
): ExperienceSummary {
  const skillIds = new Set(experiences.flatMap((experience) => experience.skillIds));
  return {
    totalExperiences: experiences.length,
    uniqueRecordedSkills: skillIds.size,
  };
}

function csvCell(value: string): string {
  const spreadsheetSafeValue = /^\s*[=+\-@]/.test(value)
    ? `'${value}`
    : value;
  return `"${spreadsheetSafeValue.replaceAll('"', '""')}"`;
}

export function serializeExperiencesCsv(
  experiences: readonly Experience[],
  skillsById: ReadonlyMap<string, Skill>,
): string {
  const rows = [
    ["Title", "Category", "Description", "Portfolio URL", "Skills"],
    ...experiences.map((experience) => [
      experience.title,
      experience.type,
      experience.description,
      experience.portfolioUrl ?? "",
      experience.skillIds
        .map((skillId) => skillsById.get(skillId)?.name ?? skillId)
        .join("; "),
    ]),
  ];

  return `${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
