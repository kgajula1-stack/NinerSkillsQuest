import { validateExperience } from "./experienceStore";
import type { ExperienceInput } from "../types";

const SOURCES = [
  { key: "niner-skills-quest.experiences", label: "Recent browser experiences" },
  { key: "niner-skills-quest.custom-experiences", label: "Older browser experiences" },
];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LegacyExperience {
  id: string;
  source: string;
  input: ExperienceInput;
}

export function readLegacyExperiences(storage: Pick<Storage, "getItem">): {
  candidates: LegacyExperience[];
  issues: string[];
} {
  const candidates: LegacyExperience[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const source of SOURCES) {
    let raw: string | null;
    try {
      raw = storage.getItem(source.key);
    } catch {
      issues.push(`${source.label} could not be read.`);
      continue;
    }
    if (raw === null) continue;
    let values: unknown;
    try {
      values = JSON.parse(raw);
    } catch {
      issues.push(`${source.label} contains invalid JSON.`);
      continue;
    }
    if (!Array.isArray(values)) {
      issues.push(`${source.label} is not a list.`);
      continue;
    }
    let skipped = 0;
    for (const value of values) {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        skipped += 1;
        continue;
      }
      const record = value as Record<string, unknown>;
      if (typeof record.id !== "string" || !UUID_PATTERN.test(record.id) || seen.has(record.id)
        || typeof record.title !== "string" || typeof record.type !== "string"
        || (record.description !== undefined && typeof record.description !== "string")
        || (record.portfolioUrl !== undefined && record.portfolioUrl !== null && typeof record.portfolioUrl !== "string")
        || !Array.isArray(record.skillIds) || !record.skillIds.every((id: unknown) => typeof id === "string")) {
        skipped += 1;
        continue;
      }
      const input: ExperienceInput = {
        title: record.title,
        type: record.type === "Employment" ? "Work Experience" : record.type,
        description: record.description ?? "",
        portfolioUrl: record.portfolioUrl ?? "",
        skillIds: record.skillIds,
      };
      if (Object.keys(validateExperience(input)).length) {
        skipped += 1;
        continue;
      }
      seen.add(record.id);
      candidates.push({ id: record.id, source: source.label, input });
    }
    if (skipped) issues.push(`${source.label}: ${skipped} invalid or duplicate record(s) could not be imported.`);
  }
  return { candidates, issues };
}
