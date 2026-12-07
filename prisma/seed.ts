import { PrismaClient, type Prisma } from "@prisma/client";
import { courses, skills } from "../src/data/catalog";
import { careerRoadmaps, employerProfiles } from "../src/data/careerGoals";
import { recommendationCatalog } from "../src/data/recommendations";
import { roadmapSkills } from "../src/data/roadmapSkills";
import { itineraryRecommendations, legacyCatalogActivities } from "../src/data/itineraryRecommendations";

const prisma = new PrismaClient();
const DEMO_STUDENT_ID = "00000000-0000-0000-0000-000000000001";
const verifiedAt = new Date("2026-12-07T00:00:00Z");
const mappingBasis = "App-maintained suggestion; not a verified learning outcome.";
const catalogOnly = process.argv.includes("--catalog-only");
const newSkillIds = new Set(roadmapSkills.map(({ id }) => id));

async function seedReferenceData(tx: Prisma.TransactionClient): Promise<void> {
  if (!catalogOnly) {
    await tx.student.upsert({
      where: { id: DEMO_STUDENT_ID },
      update: { email: "demo@niner-skills-quest.local", displayName: "Demo Student" },
      create: {
        id: DEMO_STUDENT_ID,
        email: "demo@niner-skills-quest.local",
        displayName: "Demo Student",
      },
    });
  }

  for (const skill of skills) {
    await tx.skill.upsert({
      where: { id: skill.id },
      update: { name: skill.name },
      create: { id: skill.id, name: skill.name },
    });
  }

  for (const course of courses) {
    await tx.course.upsert({
      where: { id: course.id },
      update: { code: course.code, title: course.title, sourceUrl: course.sourceUrl, catalogYear: course.catalogYear, credits: course.credits, verifiedAt },
      create: { id: course.id, code: course.code, title: course.title, sourceUrl: course.sourceUrl, catalogYear: course.catalogYear, credits: course.credits, verifiedAt },
    });

    for (const skillId of course.skillIds) {
      await tx.courseSkill.upsert({
        where: { courseId_skillId: { courseId: course.id, skillId } },
        update: { basis: mappingBasis },
        create: { courseId: course.id, skillId, basis: mappingBasis },
      });
    }
  }

  for (const roadmap of careerRoadmaps) {
    await tx.careerRoadmap.upsert({
      where: { id: roadmap.id },
      update: { name: roadmap.name, description: roadmap.description, sourceUrl: roadmap.sourceUrl, verifiedAt },
      create: {
        id: roadmap.id,
        name: roadmap.name,
        description: roadmap.description,
        sourceUrl: roadmap.sourceUrl,
        verifiedAt,
      },
    });

    for (const skillId of roadmap.skillIds) {
      await tx.roadmapSkill.upsert({
        where: { roadmapId_skillId: { roadmapId: roadmap.id, skillId } },
        update: { basis: mappingBasis },
        create: { roadmapId: roadmap.id, skillId, basis: mappingBasis },
      });
    }
  }

  if (!catalogOnly) {
    for (const employer of employerProfiles) {
      await tx.employer.upsert({
        where: { id: employer.id },
        update: {
          name: employer.name,
          location: employer.location,
          industry: employer.industry,
        },
        create: employer,
      });
    }

    // The checked-in recommendation catalog is authoritative for the full seed.
    await tx.recommendation.updateMany({
      where: { active: true },
      data: { active: false },
    });
  }

  for (const recommendation of recommendationCatalog) {
    if (catalogOnly && !newSkillIds.has(recommendation.skillId)) continue;
    for (const elective of recommendation.electives) {
      await tx.recommendation.upsert({
        where: { id: `elective:${recommendation.skillId}:${elective.code}` },
        update: {
          skillId: recommendation.skillId,
          type: "elective",
          title: `${elective.code}: ${elective.title}`,
          url: elective.url,
          active: true,
          sourceUrl: elective.url,
          verifiedAt,
        },
        create: {
          id: `elective:${recommendation.skillId}:${elective.code}`,
          skillId: recommendation.skillId,
          type: "elective",
          title: `${elective.code}: ${elective.title}`,
          url: elective.url,
          active: true,
          sourceUrl: elective.url,
          verifiedAt,
        },
      });
    }

    for (const resource of recommendation.resources) {
      await tx.recommendation.upsert({
        where: { id: `resource:${recommendation.skillId}:${resource.title}` },
        update: {
          skillId: recommendation.skillId,
          type: "practice-resource",
          title: resource.title,
          url: resource.url,
          active: true,
          sourceUrl: resource.url,
          verifiedAt,
        },
        create: {
          id: `resource:${recommendation.skillId}:${resource.title}`,
          skillId: recommendation.skillId,
          type: "practice-resource",
          title: resource.title,
          url: resource.url,
          active: true,
          sourceUrl: resource.url,
          verifiedAt,
        },
      });
    }
  }

  for (const recommendation of itineraryRecommendations) {
    if (catalogOnly && !newSkillIds.has(recommendation.skillId)) continue;
    await tx.recommendation.upsert({
      where: { id: recommendation.id },
      update: { ...recommendation, active: true },
      create: { ...recommendation, active: true },
    });
  }

  if (!catalogOnly) {
    for (const recommendation of legacyCatalogActivities) {
      await tx.recommendation.upsert({
        where: { id: recommendation.id },
        update: {},
        create: { ...recommendation, active: false },
      });
    }
  }
}

async function main(): Promise<void> {
  await prisma.$transaction(seedReferenceData, { timeout: 30000 });
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
