import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const port = Number(process.env.API_PORT ?? 3001);
const DEMO_STUDENT_ID = "00000000-0000-0000-0000-000000000001";
const EXPERIENCE_TYPES = new Set(["Project", "Internship", "Work Experience", "Research", "Volunteer", "Other"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "http://localhost:5173",
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 262144) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return bytes ? JSON.parse(Buffer.concat(chunks, bytes).toString("utf8")) : {};
}

function validateExperience(body) {
  if (!body || typeof body !== "object" || typeof body.id !== "string" || !UUID_PATTERN.test(body.id)
    || typeof body.title !== "string" || !body.title.trim()
    || typeof body.type !== "string" || !EXPERIENCE_TYPES.has(body.type)
    || typeof body.description !== "string" || typeof body.portfolioUrl !== "string"
    || !Array.isArray(body.skillIds) || body.skillIds.length === 0
    || !body.skillIds.every((id) => typeof id === "string" && id.length > 0)) {
    return null;
  }
  const portfolioUrl = body.portfolioUrl.trim();
  if (portfolioUrl) {
    try {
      if (!["http:", "https:"].includes(new URL(portfolioUrl).protocol)) return null;
    } catch {
      return null;
    }
  }
  return {
    id: body.id,
    title: body.title.trim(),
    type: body.type,
    description: body.description.trim(),
    portfolioUrl: portfolioUrl || null,
    skillIds: [...new Set(body.skillIds)],
  };
}

export function createApiServer({
  prismaClient,
  studentId = DEMO_STUDENT_ID,
}) {
  async function getCatalog() {
    const [skills, courses, roadmaps, employers, recommendations] = await Promise.all([
      prismaClient.skill.findMany({ orderBy: { name: "asc" } }),
      prismaClient.course.findMany({
        include: { skillMappings: true },
        orderBy: { code: "asc" },
      }),
      prismaClient.careerRoadmap.findMany({
        include: { skillMappings: true },
        orderBy: { name: "asc" },
      }),
      prismaClient.employer.findMany({ orderBy: { name: "asc" } }),
      prismaClient.recommendation.findMany({
        where: { active: true },
        include: { skill: true },
        orderBy: [{ skillId: "asc" }, { type: "asc" }, { title: "asc" }],
      }),
    ]);

    const recommendationsBySkillId = new Map();
    for (const recommendation of recommendations) {
      let skillRecommendation = recommendationsBySkillId.get(recommendation.skillId);
      if (!skillRecommendation) {
        skillRecommendation = {
          skillId: recommendation.skillId,
          skillName: recommendation.skill.name,
          electives: [],
          resources: [],
        };
        recommendationsBySkillId.set(recommendation.skillId, skillRecommendation);
      }

      if (recommendation.type === "elective") {
        const separatorIndex = recommendation.title.indexOf(": ");
        skillRecommendation.electives.push({
          code: separatorIndex < 0 ? "" : recommendation.title.slice(0, separatorIndex),
          title: separatorIndex < 0
            ? recommendation.title
            : recommendation.title.slice(separatorIndex + 2),
          url: recommendation.url,
        });
      } else if (recommendation.type === "practice-resource") {
        skillRecommendation.resources.push({
          title: recommendation.title,
          url: recommendation.url,
        });
      }
    }

    return {
      skills: skills.map(({ id, name }) => ({ id, name })),
      courses: courses.map(({ id, code, title, skillMappings, sourceUrl, catalogYear, credits }) => ({
        id,
        code,
        title,
        skillIds: skillMappings.map(({ skillId }) => skillId),
        ...(sourceUrl ? { sourceUrl } : {}),
        ...(catalogYear ? { catalogYear } : {}),
        ...(credits != null ? { credits } : {}),
      })),
      careerRoadmaps: roadmaps.map(({ id, name, description, skillMappings, sourceUrl }) => ({
        id,
        name,
        description,
        skillIds: skillMappings.map(({ skillId }) => skillId),
        ...(sourceUrl ? { sourceUrl } : {}),
      })),
      employerProfiles: employers.map(({ id, name, location, industry }) => ({
        id,
        name,
        location,
        industry,
      })),
      recommendations: [...recommendationsBySkillId.values()],
      activities: recommendations
        .filter(({ type }) => ["elective", "project", "practice-resource"].includes(type))
        .map(({ id, title, type, skillId, url }) => ({ id, title, type, skillId, url })),
    };
  }

  async function getSelections() {
    const selections = await prismaClient.studentCourse.findMany({
      where: { studentId },
      include: { course: { include: { skillMappings: { include: { skill: true } } } } },
      orderBy: { createdAt: "asc" },
    });
    return selections.map(({ course }) => ({
      ...course,
      skillIds: course.skillMappings.map(({ skillId }) => skillId),
    }));
  }

  async function getItinerary() {
    const activities = await prismaClient.itineraryActivity.findMany({
      where: { studentId },
      include: { recommendation: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }, { recommendationId: "asc" }],
    });
    return activities.map(({ recommendation, completed }) => ({ ...recommendation, completed }));
  }

  async function getExperiences() {
    const experiences = await prismaClient.studentExperience.findMany({
      where: { studentId },
      include: { skillMappings: { orderBy: { skillId: "asc" } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return experiences.map(({ id, title, type, description, portfolioUrl, skillMappings }) => ({
      id, title, type, description, portfolioUrl,
      skillIds: skillMappings.map(({ skillId }) => skillId),
    }));
  }

  return createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "Access-Control-Allow-Origin": "http://localhost:5173",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      });
      response.end();
      return;
    }

    try {
      const url = new URL(request.url, `http://${request.headers.host}`);
      if (url.pathname === "/api/catalog" && request.method === "GET") {
        sendJson(response, 200, await getCatalog());
        return;
      }

      if (url.pathname === "/api/demo-progress" && request.method === "GET") {
        const student = await prismaClient.student.findUnique({ where: { id: studentId }, select: { id: true } });
        if (!student) {
          sendJson(response, 409, { error: "The shared demo student is missing. See the database setup instructions." });
          return;
        }
        const rows = await prismaClient.demoProgress.findMany({
          where: { studentId },
          select: { category: true, data: true, revision: true },
        });
        sendJson(response, 200, rows);
        return;
      }

      const progressMatch = url.pathname.match(/^\/api\/demo-progress\/(goal|progress)$/);
      if (progressMatch && request.method === "PUT") {
        if (!request.headers["content-type"]?.startsWith("application/json")) {
          sendJson(response, 415, { error: "Content-Type must be application/json." });
          return;
        }
        const { data, revision } = await readJson(request);
        if (!data || typeof data !== "object" || Array.isArray(data) ||
            !Number.isSafeInteger(revision) || revision < 0) {
          sendJson(response, 400, { error: "A progress object and valid revision are required." });
          return;
        }
        const category = progressMatch[1];
        if (revision === 0) {
          try {
            await prismaClient.demoProgress.create({
              data: { studentId, category, data },
            });
          } catch (error) {
            if (error?.code === "P2002") {
              sendJson(response, 409, { error: "Progress changed elsewhere. Reload before saving again." });
              return;
            }
            throw error;
          }
        } else {
          const result = await prismaClient.demoProgress.updateMany({
            where: { studentId, category, revision },
            data: { data, revision: { increment: 1 } },
          });
          if (result.count !== 1) {
            sendJson(response, 409, { error: "Progress changed elsewhere. Reload before saving again." });
            return;
          }
        }
        sendJson(response, 200, { revision: revision + 1 });
        return;
      }

      if (url.pathname === "/api/experiences" && request.method === "GET") {
        sendJson(response, 200, await getExperiences());
        return;
      }
      const experienceMatch = url.pathname.match(/^\/api\/experiences\/([^/]+)$/);
      if ((url.pathname === "/api/experiences" && request.method === "POST")
        || (experienceMatch && request.method === "PUT")) {
        const input = validateExperience(await readJson(request));
        if (!input || (experienceMatch && input.id !== decodeURIComponent(experienceMatch[1]))) {
          sendJson(response, 400, { error: "Provide a valid experience with supported skills and an HTTP(S) portfolio link." });
          return;
        }
        const foundSkills = await prismaClient.skill.findMany({
          where: { id: { in: input.skillIds } },
          select: { id: true },
        });
        if (foundSkills.length !== input.skillIds.length) {
          sendJson(response, 400, { error: "One or more experience skills are unsupported." });
          return;
        }
        const { id, skillIds, ...data } = input;
        if (request.method === "POST") {
          try {
            await prismaClient.studentExperience.create({
              data: { id, studentId, ...data, skillMappings: { create: skillIds.map((skillId) => ({ skillId })) } },
            });
          } catch (error) {
            if (error?.code !== "P2002") throw error;
            const existing = await prismaClient.studentExperience.findFirst({
              where: { id, studentId },
              include: { skillMappings: true },
            });
            if (existing && existing.title === data.title && existing.type === data.type
              && existing.description === data.description && existing.portfolioUrl === data.portfolioUrl
              && existing.skillMappings.length === skillIds.length
              && existing.skillMappings.every(({ skillId }) => skillIds.includes(skillId))) {
              sendJson(response, 200, await getExperiences());
              return;
            }
            sendJson(response, 409, { error: "That experience ID is already in use. Review it before retrying." });
            return;
          }
        } else {
          const updated = await prismaClient.$transaction(async (transaction) => {
            const result = await transaction.studentExperience.updateMany({ where: { id, studentId }, data });
            if (!result.count) return false;
            await transaction.experienceSkill.deleteMany({ where: { experienceId: id } });
            await transaction.experienceSkill.createMany({
              data: skillIds.map((skillId) => ({ experienceId: id, skillId })),
            });
            return true;
          });
          if (!updated) {
            sendJson(response, 404, { error: "That experience was not found." });
            return;
          }
        }
        sendJson(response, request.method === "POST" ? 201 : 200, await getExperiences());
        return;
      }
      if (experienceMatch && request.method === "DELETE") {
        const id = decodeURIComponent(experienceMatch[1]);
        if (!UUID_PATTERN.test(id)) {
          sendJson(response, 400, { error: "Invalid experience ID." });
          return;
        }
        const removed = await prismaClient.studentExperience.deleteMany({ where: { id, studentId } });
        if (!removed.count) {
          sendJson(response, 404, { error: "That experience was not found." });
          return;
        }
        sendJson(response, 200, await getExperiences());
        return;
      }
      if (url.pathname === "/api/itinerary" && request.method === "GET") {
        sendJson(response, 200, await getItinerary());
        return;
      }
      if (url.pathname === "/api/itinerary/order" && request.method === "PATCH") {
        const body = await readJson(request);
        const ids = body?.recommendationIds;
        if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string") || new Set(ids).size !== ids.length) {
          sendJson(response, 400, { error: "Provide each saved activity exactly once." });
          return;
        }
        const saved = await prismaClient.$transaction(async (transaction) => {
          const activities = await transaction.itineraryActivity.findMany({ where: { studentId } });
          if (activities.length !== ids.length || activities.some((activity) => !ids.includes(activity.recommendationId))) return false;
          for (const [position, recommendationId] of ids.entries()) {
            await transaction.itineraryActivity.updateMany({ where: { studentId, recommendationId }, data: { position } });
          }
          return true;
        }, { isolationLevel: "Serializable" });
        if (!saved) {
          sendJson(response, 409, { error: "Saved activities changed. Reload your itinerary before reordering." });
          return;
        }
        sendJson(response, 200, await getItinerary());
        return;
      }
      if (url.pathname === "/api/itinerary" && request.method === "POST") {
        const body = await readJson(request);
        const recommendationId = body?.recommendationId;
        if (typeof recommendationId !== "string" || !recommendationId) {
          sendJson(response, 400, { error: "Choose a recommendation to save." });
          return;
        }
        const recommendation = await prismaClient.recommendation.findUnique({
          where: { id: recommendationId },
        });
        if (!recommendation) {
          sendJson(response, 400, { error: "Recommendation unavailable. Refresh and choose another activity." });
          return;
        }
        // Idempotent saves also handle retries after a lost response.
        const last = await prismaClient.itineraryActivity.aggregate({ where: { studentId }, _max: { position: true } });
        await prismaClient.itineraryActivity.upsert({
          where: { studentId_recommendationId: { studentId, recommendationId } },
          update: {},
          create: { studentId, recommendationId, position: (last._max.position ?? -1) + 1 },
        });
        sendJson(response, 200, await getItinerary());
        return;
      }
      const itineraryMatch = url.pathname.match(/^\/api\/itinerary\/([^/]+)$/);
      if (itineraryMatch && request.method === "PATCH") {
        const body = await readJson(request);
        if (typeof body?.completed !== "boolean") {
          sendJson(response, 400, { error: "completed must be true or false." });
          return;
        }
        const result = await prismaClient.itineraryActivity.updateMany({
          where: { studentId, recommendationId: decodeURIComponent(itineraryMatch[1]) },
          data: { completed: body.completed },
        });
        if (result.count === 0) {
          sendJson(response, 404, { error: "Saved activity not found. Reload your itinerary." });
          return;
        }
        sendJson(response, 200, await getItinerary());
        return;
      }
      if (itineraryMatch && request.method === "DELETE") {
        await prismaClient.itineraryActivity.deleteMany({
          where: { studentId, recommendationId: decodeURIComponent(itineraryMatch[1]) },
        });
        sendJson(response, 200, await getItinerary());
        return;
      }
      if (url.pathname === "/api/courses/completed" && request.method === "GET") {
        sendJson(response, 200, await getSelections());
        return;
      }

      if (url.pathname === "/api/courses/completed" && request.method === "POST") {
        const { courseId } = await readJson(request);
        if (typeof courseId !== "string" || !courseId) {
          sendJson(response, 400, { error: "courseId is required." });
          return;
        }
        const course = await prismaClient.course.findUnique({ where: { id: courseId } });
        if (!course) {
          sendJson(response, 400, { error: "That course does not exist." });
          return;
        }
        await prismaClient.studentCourse.create({
          data: { studentId, courseId, completedAt: new Date() },
        });
        sendJson(response, 201, await getSelections());
        return;
      }

      const match = url.pathname.match(/^\/api\/courses\/completed\/([^/]+)$/);
      if (match && request.method === "DELETE") {
        await prismaClient.studentCourse.delete({
          where: { studentId_courseId: { studentId, courseId: match[1] } },
        });
        sendJson(response, 200, await getSelections());
        return;
      }

      sendJson(response, 404, { error: "Not found." });
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof URIError) {
        sendJson(response, 400, { error: "Invalid request. Refresh and try again." });
        return;
      }
      if (error?.status === 413) {
        sendJson(response, 413, { error: error.message });
        return;
      }
      if (error?.code === "P2002") {
        sendJson(response, 409, { error: "That course is already selected." });
        return;
      }
      if (error?.code === "P2025") {
        sendJson(response, 404, { error: "That course selection was not found." });
        return;
      }
      console.error("API request failed.", error);
      sendJson(response, 500, { error: "The database request failed." });
    }
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const prisma = new PrismaClient();
  const server = createApiServer({ prismaClient: prisma });

  server.listen(port, "127.0.0.1", () => {
    console.log(`Course API listening on http://127.0.0.1:${port}`);
  });

  process.on("SIGINT", async () => {
    await prisma.$disconnect();
    server.close();
  });
}
