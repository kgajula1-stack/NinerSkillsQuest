import type { SkillRecommendation } from "../types";
import { courses } from "./catalog";
import { roadmapSkills } from "./roadmapSkills";

function courseSuggestion(id: string) {
  const course = courses.find((item) => item.id === id);
  if (!course?.sourceUrl) throw new Error(`Missing sourced course: ${id}`);
  return { code: course.code, title: course.title, url: course.sourceUrl };
}

export const recommendationCatalog: SkillRecommendation[] = [
  {
    skillId: "java",
    skillName: "Java",
    electives: [courseSuggestion("itcs-2214")],
    resources: [{ title: "Java learning resources", url: "https://dev.java/learn/" }],
  },
  {
    skillId: "api-development",
    skillName: "API Development",
    electives: [courseSuggestion("itis-4166")],
    resources: [{ title: "API design roadmap", url: "https://roadmap.sh/api-design" }],
  },
  {
    skillId: "database-design",
    skillName: "Database Design",
    electives: [courseSuggestion("itsc-3160")],
    resources: [{ title: "SQL roadmap", url: "https://roadmap.sh/sql" }],
  },
  {
    skillId: "web-development",
    skillName: "Web Development",
    electives: [],
    resources: [{ title: "Frontend roadmap", url: "https://roadmap.sh/frontend" }],
  },
  {
    skillId: "agile",
    skillName: "Agile",
    electives: [courseSuggestion("itcs-3155")],
    resources: [{ title: "The Scrum Guide", url: "https://scrumguides.org/scrum-guide.html" }],
  },
  {
    skillId: "programming",
    skillName: "Programming",
    electives: [courseSuggestion("itsc-1212"), courseSuggestion("itsc-1213")],
    resources: [{ title: "Computer science roadmap", url: "https://roadmap.sh/computer-science" }],
  },
  {
    skillId: "data-structures",
    skillName: "Data Structures",
    electives: [courseSuggestion("itcs-2214")],
    resources: [{ title: "Computer science roadmap", url: "https://roadmap.sh/computer-science" }],
  },
  {
    skillId: "algorithms",
    skillName: "Algorithms",
    electives: [courseSuggestion("itsc-2175"), courseSuggestion("itcs-2214")],
    resources: [{ title: "Computer science roadmap", url: "https://roadmap.sh/computer-science" }],
  },
  {
    skillId: "operating-systems",
    skillName: "Operating Systems",
    electives: [courseSuggestion("itsc-3146")],
    resources: [{ title: "Computer science roadmap", url: "https://roadmap.sh/computer-science" }],
  },
  {
    skillId: "information-security",
    skillName: "InfoSec",
    electives: [courseSuggestion("itis-3200"), courseSuggestion("itis-4166")],
    resources: [{ title: "Backend roadmap", url: "https://roadmap.sh/backend" }],
  },
  ...roadmapSkills.map(({ id, name, roadmap }) => ({
    skillId: id,
    skillName: name,
    electives: courses.filter((course) => course.skillIds.includes(id)).map((course) => courseSuggestion(course.id)),
    resources: [{ title: "Explore a related roadmap", url: roadmap }],
  })),
];

export const recommendationsBySkillId = new Map(
  recommendationCatalog.map((recommendation) => [recommendation.skillId, recommendation]),
);

export function getRecommendationsForSkill(skillId: string): SkillRecommendation | null {
  return recommendationsBySkillId.get(skillId) ?? null;
}
