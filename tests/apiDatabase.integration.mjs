import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createApiServer } from "../server/api.mjs";

const databaseUrl = process.env.DATABASE_URL_TEST;

if (!databaseUrl) {
  throw new Error("Set DATABASE_URL_TEST to a dedicated PostgreSQL test database.");
}

const prisma = new PrismaClient({
  datasources: { db: { url: databaseUrl } },
});

after(async () => {
  await prisma.$disconnect();
});

test("course API persists selections and validates database operations", async () => {
  const studentId = randomUUID();
  const email = `api-test-${studentId}@niner-skills-quest.local`;
  const courseId = "itcs-2214";
  let server;
  let baseUrl;

  async function startServer() {
    server = createApiServer({ prismaClient: prisma, studentId });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();
    assert.ok(address && typeof address === "object");
    baseUrl = `http://127.0.0.1:${address.port}`;
  }

  async function stopServer() {
    if (!server?.listening) return;
    const runningServer = server;
    await new Promise((resolve, reject) => {
      runningServer.close((error) => (error ? reject(error) : resolve()));
      runningServer.closeAllConnections();
    });
  }

  await prisma.student.create({
    data: { id: studentId, email, displayName: "API Integration Test" },
  });

  try {
    await startServer();

    const initialResponse = await fetch(`${baseUrl}/api/courses/completed`);
    assert.equal(initialResponse.status, 200);
    assert.deepEqual(await initialResponse.json(), []);

    const addResponse = await fetch(`${baseUrl}/api/courses/completed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId }),
    });
    assert.equal(addResponse.status, 201);
    assert.deepEqual(
      (await addResponse.json()).map((course) => course.id),
      [courseId],
    );

    const duplicateResponse = await fetch(`${baseUrl}/api/courses/completed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId }),
    });
    assert.equal(duplicateResponse.status, 409);

    const invalidCourseResponse = await fetch(`${baseUrl}/api/courses/completed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: "unknown-course" }),
    });
    assert.equal(invalidCourseResponse.status, 400);

    const recommendationIds = [
      "elective:java:ITCS 2214",
      "project:java:practice",
      "resource:java:Java Tutorials",
      "course:itcs-2214",
      "project:object-oriented-programming",
      "resource:networking:0",
    ];
    for (const recommendationId of recommendationIds) {
      const saveActivity = () => fetch(`${baseUrl}/api/itinerary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId }),
      });
      assert.equal((await saveActivity()).status, 200);
      assert.equal((await saveActivity()).status, 200);
    }
    assert.equal(await prisma.itineraryActivity.count({ where: { studentId } }), recommendationIds.length);
    const initialActivities = await (await fetch(`${baseUrl}/api/itinerary`)).json();
    assert.ok(initialActivities.every((activity) => activity.completed === false));
    const setCompleted = (recommendationId, completed) => fetch(
      `${baseUrl}/api/itinerary/${encodeURIComponent(recommendationId)}`,
      { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed }) },
    );
    assert.equal((await setCompleted(recommendationIds[0], true)).status, 200);
    const chosenOrder = [...recommendationIds].reverse();
    const reorderResponse = await fetch(`${baseUrl}/api/itinerary/order`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recommendationIds: chosenOrder }),
    });
    assert.equal(reorderResponse.status, 200);

    await stopServer();
    await startServer();

    const restoredResponse = await fetch(`${baseUrl}/api/courses/completed`);
    assert.equal(restoredResponse.status, 200);
    assert.deepEqual(
      (await restoredResponse.json()).map((course) => course.id),
      [courseId],
    );

    const restoredActivities = await (await fetch(`${baseUrl}/api/itinerary`)).json();
    assert.deepEqual(restoredActivities.map((activity) => activity.id), chosenOrder);
    assert.deepEqual(restoredActivities.map((activity) => activity.id).sort(), [...recommendationIds].sort());
    assert.ok(restoredActivities.every((activity) => activity.title && activity.type && activity.skillId && typeof activity.url === "string"));
    assert.equal(restoredActivities.filter((activity) => activity.completed).length, 1);
    assert.equal(restoredActivities.find((activity) => activity.id === recommendationIds[0]).completed, true);
    assert.equal((await setCompleted(recommendationIds[0], false)).status, 200);
    assert.equal(await prisma.itineraryActivity.count({ where: { studentId, completed: true } }), 0);
    for (const recommendationId of recommendationIds) {
      const removal = await fetch(`${baseUrl}/api/itinerary/${encodeURIComponent(recommendationId)}`, { method: "DELETE" });
      assert.equal(removal.status, 200);
    }
    assert.deepEqual(await (await fetch(`${baseUrl}/api/itinerary`)).json(), []);

    const removeResponse = await fetch(
      `${baseUrl}/api/courses/completed/${encodeURIComponent(courseId)}`,
      { method: "DELETE" },
    );
    assert.equal(removeResponse.status, 200);
    assert.deepEqual(await removeResponse.json(), []);

    const missingRemovalResponse = await fetch(
      `${baseUrl}/api/courses/completed/${encodeURIComponent(courseId)}`,
      { method: "DELETE" },
    );
    assert.equal(missingRemovalResponse.status, 404);
  } finally {
    await stopServer();
    await prisma.student.delete({ where: { id: studentId } });
  }
});

test("experience API persists, validates, and scopes records to the student", async () => {
  const protection = await prisma.$queryRaw`
    SELECT c.relname, c.relrowsecurity,
      EXISTS (SELECT 1 FROM aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) acl
              WHERE acl.grantee = 0) AS public_grants,
      EXISTS (SELECT 1 FROM pg_roles r
              WHERE r.rolname IN ('anon', 'authenticated', 'service_role')
                AND (has_table_privilege(r.oid, c.oid, 'SELECT')
                  OR has_table_privilege(r.oid, c.oid, 'INSERT')
                  OR has_table_privilege(r.oid, c.oid, 'UPDATE')
                  OR has_table_privilege(r.oid, c.oid, 'DELETE')
                  OR has_table_privilege(r.oid, c.oid, 'TRUNCATE'))) AS api_grants
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema() AND c.relname IN ('student_experiences', 'experience_skills')
  `;
  assert.equal(protection.length, 2);
  assert.ok(protection.every((table) => table.relrowsecurity && !table.public_grants && !table.api_grants));
  const studentId = randomUUID();
  const otherStudentId = randomUUID();
  const id = randomUUID();
  const record = {
    id, title: "Synthetic project", type: "Project", description: "Sample only",
    portfolioUrl: "https://example.com/project", skillIds: ["java", "communication"],
  };
  await prisma.student.createMany({
    data: [studentId, otherStudentId].map((student) => ({
      id: student, email: `experience-test-${student}@niner-skills-quest.local`, displayName: "API Integration Test",
    })),
  });
  const server = createApiServer({ prismaClient: prisma, studentId });
  const otherServer = createApiServer({ prismaClient: prisma, studentId: otherStudentId });
  async function listen(target) {
    await new Promise((resolve, reject) => {
      target.once("error", reject);
      target.listen(0, "127.0.0.1", resolve);
    });
    const address = target.address();
    assert.ok(address && typeof address === "object");
    return `http://127.0.0.1:${address.port}`;
  }
  async function close(target) {
    if (!target.listening) return;
    await new Promise((resolve, reject) => {
      target.close((error) => (error ? reject(error) : resolve()));
      target.closeAllConnections();
    });
  }
  const send = (base, method, body, suffix = "") => fetch(`${base}/api/experiences${suffix}`, {
    method, headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  try {
    const base = await listen(server);
    const other = await listen(otherServer);
    assert.deepEqual(await (await fetch(`${base}/api/experiences`)).json(), []);
    assert.equal((await send(base, "POST", { ...record, portfolioUrl: "javascript:alert(1)" })).status, 400);
    assert.equal((await send(base, "POST", { ...record, skillIds: ["unknown"] })).status, 400);
    assert.equal((await send(base, "POST", record)).status, 201);
    assert.equal((await send(base, "POST", record)).status, 200);
    assert.equal((await send(other, "POST", record)).status, 409);
    assert.equal((await send(other, "PUT", record, `/${id}`)).status, 404);
    assert.equal((await send(other, "DELETE", null, `/${id}`)).status, 404);
    assert.deepEqual(await (await fetch(`${other}/api/experiences`)).json(), []);

    const changed = { ...record, title: "Updated project", skillIds: ["teamwork"] };
    assert.equal((await send(base, "PUT", changed, `/${id}`)).status, 200);
    const restored = await (await fetch(`${base}/api/experiences`)).json();
    assert.equal(restored[0].title, changed.title);
    assert.deepEqual(restored[0].skillIds, ["teamwork"]);
    assert.equal((await send(base, "DELETE", null, `/${id}`)).status, 200);
    assert.equal(await prisma.experienceSkill.count({ where: { experienceId: id } }), 0);
    assert.deepEqual(await (await fetch(`${base}/api/experiences`)).json(), []);
  } finally {
    await close(server);
    await close(otherServer);
    await prisma.student.deleteMany({ where: { id: { in: [studentId, otherStudentId] } } });
  }
});
