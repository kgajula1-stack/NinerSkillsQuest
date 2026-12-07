import { recommendationCatalog } from "./recommendations";
import { courses } from "./catalog";
import { courseCatalogUrl, learningOptionsBySkillId } from "./learningOptions";
import { projectQuests } from "./quests";
import { legacyRecommendations } from "./legacyRecommendations";

export interface ItineraryRecommendation {
  id: string;
  title: string;
  type: "elective" | "project" | "practice-resource";
  skillId: string;
  url: string;
}

// Adapt the existing recommendations to stable IDs already used by the seed.
const existingRecommendations: ItineraryRecommendation[] = recommendationCatalog.flatMap(
  (recommendation) => [
    ...recommendation.electives.map((course) => ({
      id: `elective:${recommendation.skillId}:${course.code}`,
      title: `${course.code}: ${course.title}`,
      type: "elective" as const,
      skillId: recommendation.skillId,
      url: course.url,
    })),
    ...recommendation.resources.map((resource) => ({
      id: `resource:${recommendation.skillId}:${resource.title}`,
      title: resource.title,
      type: "practice-resource" as const,
      skillId: recommendation.skillId,
      url: resource.url,
    })),
    {
      id: `project:${recommendation.skillId}:practice`,
      title: `Build a ${recommendation.skillName} practice project`,
      type: "project" as const,
      skillId: recommendation.skillId,
      url: recommendation.resources[0]?.url ?? "",
    },
  ],
);

const projectIdeas: Record<string, string> = {
  java: "Build a command-line study planner in Java",
  "object-oriented-programming": "Model a campus event system with object-oriented classes",
  "information-security": "Review a sample web app with the OWASP Top 10",
  networking: "Plan a small campus network and document its subnets",
  agile: "Plan and review a one-week sprint for a sample campus app",
  "api-development": "Build a REST API for a course planner",
  "database-design": "Design a relational database for campus events",
  "web-development": "Create an accessible student portfolio page",
};

const courseRecommendations: ItineraryRecommendation[] = courses.filter((course) => course.skillIds.length > 0).map((course) => ({
  id: `course:${course.id}`,
  title: `${course.code} — ${course.title}`,
  type: "elective",
  skillId: course.skillIds[0],
  url: courseCatalogUrl,
}));

const legacyProjects: ItineraryRecommendation[] = Object.entries(projectIdeas).map(([skillId, title]) => ({
  id: `project:${skillId}`, title, type: "project", skillId, url: "",
}));

const legacyResources: ItineraryRecommendation[] = Object.entries(learningOptionsBySkillId)
  .flatMap(([skillId, options]) => options.resources.map((resource, index) => ({
    id: `resource:${skillId}:${index}`,
    title: resource.title,
    type: "practice-resource" as const,
    skillId,
    url: resource.url,
  })));

const questRecommendations: ItineraryRecommendation[] = projectQuests.flatMap((quest) => [
  { id: `quest:${quest.id}`, title: quest.title, type: "project" as const, skillId: quest.skillId, url: "" },
  ...quest.resources.map((resource, index) => ({
    id: `quest-resource:${quest.id}:${index}`, title: resource.title,
    type: "practice-resource" as const, skillId: quest.skillId, url: resource.url,
  })),
]);

export const legacyCatalogActivities: ItineraryRecommendation[] = legacyRecommendations.flatMap(
  (recommendation) => [
    ...recommendation.electives.map((course) => ({
      id: `elective:${recommendation.skillId}:${course.code}`,
      title: `${course.code}: ${course.title}`, type: "elective" as const,
      skillId: recommendation.skillId, url: course.url,
    })),
    ...recommendation.resources.map((resource) => ({
      id: `resource:${recommendation.skillId}:${resource.title}`,
      title: resource.title, type: "practice-resource" as const,
      skillId: recommendation.skillId, url: resource.url,
    })),
  ],
);

export const itineraryRecommendations: ItineraryRecommendation[] = [
  ...existingRecommendations, ...courseRecommendations, ...legacyProjects, ...legacyResources, ...questRecommendations,
];

export function recommendationsForSkill(
  skillId: string,
  completedCourseIds: readonly string[],
  catalog: readonly ItineraryRecommendation[] = itineraryRecommendations,
  courseCatalog = courses,
): ItineraryRecommendation[] {
  const completed = new Set(completedCourseIds);
  return catalog.filter((activity) => {
    if (activity.id.startsWith("course:")) {
      const course = courseCatalog.find((item) => activity.id === `course:${item.id}`);
      return !!course && !completed.has(course.id) && course.skillIds.includes(skillId);
    }
    if (activity.type === "elective") {
      const completedCourse = courseCatalog.find((course) => activity.id === `elective:${activity.skillId}:${course.code}`);
      if (completedCourse && completed.has(completedCourse.id)) return false;
    }
    return activity.skillId === skillId;
  });
}

export const activityTypeLabels = {
  elective: "Course",
  project: "Project",
  "practice-resource": "Practice resource",
};
