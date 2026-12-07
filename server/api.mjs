import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const port = Number(process.env.API_PORT ?? 3001);
const DEMO_STUDENT_ID = "00000000-0000-0000-0000-000000000001";

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "http://localhost:5173",
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 262144) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
  }
  return body ? JSON.parse(body) : {};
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
      } else {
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

  return createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "Access-Control-Allow-Origin": "http://localhost:5173",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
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
      if (error instanceof SyntaxError) {
        sendJson(response, 400, { error: "Request body must be valid JSON." });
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
