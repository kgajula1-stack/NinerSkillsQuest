import { describe, expect, it } from "vitest";
import {
  filterExperiences,
  serializeExperiencesCsv,
  summarizeExperiences,
} from "../src/data/experienceInventory";
import { experienceTypes, type Experience, type Skill } from "../src/types";

const skillCatalog: Skill[] = [
  { id: "typescript", name: "TypeScript" },
  { id: "communication", name: "Communication" },
  { id: "teamwork", name: "Teamwork" },
];
const skillsById = new Map(skillCatalog.map((skill) => [skill.id, skill]));

function createExperience(
  id: string,
  overrides: Partial<Experience> = {},
): Experience {
  return {
    id,
    title: "Campus events tracker",
    type: "Project",
    description: "Built a tool for campus event listings.",
    portfolioUrl: "https://example.com/events",
    skillIds: ["typescript", "communication"],
    ...overrides,
  };
}

describe("experience inventory helpers", () => {
  const experiences = [
    createExperience("project"),
    createExperience("internship", {
      title: "Student developer",
      type: "Internship",
      description: "Worked with the campus IT team.",
      skillIds: ["teamwork"],
    }),
  ];

  it("searches case-insensitively by title, description, and associated skill name", () => {
    expect(filterExperiences(experiences, skillsById, "CAMPUS EVENTS", "")).toEqual([
      experiences[0],
    ]);
    expect(filterExperiences(experiences, skillsById, "CAMPUS IT", "")).toEqual([
      experiences[1],
    ]);
    expect(filterExperiences(experiences, skillsById, "cOmMuNiCaTiOn", "")).toEqual([
      experiences[0],
    ]);
    expect(filterExperiences(experiences, skillsById, "TEAMWORK", "")).toEqual([
      experiences[1],
    ]);
  });

  it("trims the query and returns all matching categories when the query is empty", () => {
    expect(filterExperiences(experiences, skillsById, "  ", "")).toEqual(experiences);
    expect(filterExperiences(experiences, skillsById, " student ", "")).toEqual([
      experiences[1],
    ]);
  });

  it("filters each supported category without changing the saved collection", () => {
    const records = experienceTypes.map((type, index) =>
      createExperience(`experience-${index}`, { type }),
    );
    const originalRecords = structuredClone(records);

    for (const type of experienceTypes) {
      expect(filterExperiences(records, skillsById, "", type)).toEqual([
        records.find((experience) => experience.type === type),
      ]);
    }

    expect(records).toEqual(originalRecords);
  });

  it("combines category and text filters", () => {
    expect(filterExperiences(experiences, skillsById, "student", "Project")).toEqual([]);
    expect(filterExperiences(experiences, skillsById, "student", "Internship")).toEqual([
      experiences[1],
    ]);
  });

  it("summarizes all experiences and distinct skill IDs", () => {
    expect(summarizeExperiences([
      experiences[0],
      createExperience("second-project", { skillIds: ["communication", "teamwork"] }),
      experiences[1],
    ])).toEqual({
      totalExperiences: 3,
      uniqueRecordedSkills: 3,
    });
    expect(summarizeExperiences([])).toEqual({
      totalExperiences: 0,
      uniqueRecordedSkills: 0,
    });
  });

  it("serializes every experience with a header and CRLF line endings", () => {
    const csv = serializeExperiencesCsv(experiences, skillsById);

    expect(csv).toBe([
      '"Title","Category","Description","Portfolio URL","Skills"',
      '"Campus events tracker","Project","Built a tool for campus event listings.","https://example.com/events","TypeScript; Communication"',
      '"Student developer","Internship","Worked with the campus IT team.","https://example.com/events","Teamwork"',
      "",
    ].join("\r\n"));
  });

  it("escapes quotes, commas, and newlines in CSV cells", () => {
    const csv = serializeExperiencesCsv([
      createExperience("quoted", {
        title: 'Planning, "building" events',
        description: "First line\nSecond line\r\nThird line",
      }),
    ], skillsById);

    expect(csv).toContain('"Planning, ""building"" events"');
    expect(csv).toContain('"First line\nSecond line\r\nThird line"');
  });

  it.each(["=1+1", "+SUM(A1:A2)", "-1+2", "@SUM(A1:A2)", " \t=1+1"])(
    "prefixes spreadsheet formula-like values with a text marker: %s",
    (title) => {
      const csv = serializeExperiencesCsv([
        createExperience("formula", { title }),
      ], skillsById);

      expect(csv).toContain(`"'${title}"`);
    },
  );

  it("exports all supplied records, including records that would not match an inventory filter", () => {
    const csv = serializeExperiencesCsv(experiences, skillsById);

    expect(csv).toContain('"Campus events tracker"');
    expect(csv).toContain('"Student developer"');
  });
});
