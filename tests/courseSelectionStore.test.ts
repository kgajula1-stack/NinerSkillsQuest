import { afterEach, describe, expect, it, vi } from "vitest";
import { courses, skills } from "../src/data/catalog";
import { CourseSelectionStore } from "../src/state/courseSelectionStore";
import type { Course, Skill } from "../src/types";

function createStorage(initialValue: string | null = null) {
  let value = initialValue;
  return {
    getItem: (_key: string) => value,
    setItem: (_key: string, nextValue: string) => {
      value = nextValue;
    },
    get value() {
      return value;
    },
  };
}

function createStore(storage: Pick<Storage, "getItem" | "setItem">) {
  return new CourseSelectionStore(storage, courses, skills);
}

describe("course selection state", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("adds supported courses once and derives each mapped skill once", () => {
    const store = createStore(createStorage());

    store.addCourse("itcs-2214");
    store.addCourse("itcs-2214");

    expect(store.getState().completedCourseIds).toEqual(["itcs-2214"]);
    expect(store.getState().skills.map((skill) => skill.id)).toEqual([
      "java",
      "object-oriented-programming",
      "data-structures",
      "algorithms",
      "version-control",
      "software-testing",
    ]);
  });

  it("adds confirmed transcript courses without duplicating existing IDs", async () => {
    const storage = createStorage();
    const store = new CourseSelectionStore(storage);
    store.addCourse("itcs-2214");

    expect(await store.addCourses(["itcs-2214", "itis-3200", "itis-3200"])).toEqual({
      addedIds: ["itis-3200"], error: null,
    });
    expect(store.getState().completedCourseIds).toEqual(["itcs-2214", "itis-3200"]);
    expect(storage.value).toBe(JSON.stringify(["itcs-2214", "itis-3200"]));
    expect(storage.value).not.toContain("Data Structures");
  });

  it("rejects unsupported transcript courses without saving any of them", async () => {
    const store = new CourseSelectionStore(createStorage());
    expect(await store.addCourses(["itcs-2214", "unknown-course"])).toEqual({
      addedIds: [], error: expect.stringMatching(/supported catalog/i),
    });

    expect(store.getState().completedCourseIds).toEqual([]);
  });

  it("reports partial API failures and sends only deduplicated course IDs", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify([courses.find((course) => course.id === "itcs-2214")])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Save failed" }), { status: 500 }));
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", fetchMock);
    const store = new CourseSelectionStore();
    await vi.waitFor(() => expect(store.getState().isLoading).toBe(false));

    expect(await store.addCourses(["itcs-2214", "itcs-2214", "itis-3200"])).toEqual({
      addedIds: ["itcs-2214"], error: "Save failed",
    });
    expect(store.getState().completedCourseIds).toEqual(["itcs-2214"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][1].body).toBe(JSON.stringify({ courseId: "itcs-2214" }));
    expect(fetchMock.mock.calls[2][1].body).toBe(JSON.stringify({ courseId: "itis-3200" }));
  });

  it("keeps a shared skill until every selected course providing it is removed", () => {
    const firstCourse: Course = {
      id: "first-course",
      code: "TEST 1000",
      title: "First Course",
      skillIds: ["java", "object-oriented-programming"],
    };
    const secondCourse: Course = {
      id: "second-course",
      code: "TEST 2000",
      title: "Second Course",
      skillIds: ["java"],
    };
    const testSkills: Skill[] = [
      { id: "java", name: "Java" },
      { id: "object-oriented-programming", name: "OOP" },
    ];
    const store = new CourseSelectionStore(
      createStorage(),
      [firstCourse, secondCourse],
      testSkills,
    );

    store.addCourse(firstCourse.id);
    store.addCourse(secondCourse.id);
    store.removeCourse(firstCourse.id);

    expect(store.getState().skills.map((skill) => skill.id)).toEqual(["java"]);
    store.removeCourse(secondCourse.id);
    expect(store.getState().skills).toEqual([]);
  });

  it("supports selected courses with no mapped skills", () => {
    const courseWithoutSkills: Course = {
      id: "unmapped-course",
      code: "TEST 3000",
      title: "Unmapped Course",
      skillIds: [],
    };
    const store = new CourseSelectionStore(createStorage(), [courseWithoutSkills], []);

    store.addCourse(courseWithoutSkills.id);

    expect(store.getState().completedCourses).toEqual([courseWithoutSkills]);
    expect(store.getState().skills).toEqual([]);
  });

  it("persists course IDs and restores them on a new store", () => {
    const storage = createStorage();
    const firstStore = createStore(storage);
    firstStore.addCourse("itcs-2214");
    firstStore.addCourse("itis-3200");

    const restoredStore = createStore(storage);

    expect(JSON.parse(storage.value ?? "null")).toEqual(["itcs-2214", "itis-3200"]);
    expect(restoredStore.getState().completedCourseIds).toEqual(["itcs-2214", "itis-3200"]);
    expect(restoredStore.getState().skills.map((skill) => skill.id)).toEqual([
      "java",
      "object-oriented-programming",
      "data-structures",
      "algorithms",
      "version-control",
      "software-testing",
      "information-security",
      "networking",
    ]);
  });

  it("recovers valid saved IDs and reports skipped invalid data", () => {
    const storage = createStorage(
      JSON.stringify(["itcs-2214", "unknown-course", 4, "itcs-2214"]),
    );
    const store = createStore(storage);

    expect(store.getState().completedCourseIds).toEqual(["itcs-2214"]);
    expect(store.getState().persistenceMessage).toMatch(/invalid and have been skipped/i);

    store.addCourse("itis-3200");
    expect(store.getState().persistenceMessage).toBeNull();
    expect(JSON.parse(storage.value ?? "null")).toEqual(["itcs-2214", "itis-3200"]);
  });

  it("keeps session selections and reports storage write failures", () => {
    const storage = {
      getItem: (_key: string) => null,
      setItem: (_key: string, _value: string) => {
        throw new Error("storage is full");
      },
    };
    const store = createStore(storage);

    store.addCourse("itcs-2214");

    expect(store.getState().completedCourseIds).toEqual(["itcs-2214"]);
    expect(store.getState().persistenceMessage).toMatch(/could not be saved/i);
  });

  it("reports malformed saved data without preventing new selections", () => {
    const store = createStore(createStorage("{not json"));

    expect(store.getState().completedCourseIds).toEqual([]);
    expect(store.getState().persistenceMessage).toMatch(/saved course data was invalid/i);

    store.addCourse(courses[0].id);
    expect(store.getState().persistenceMessage).toBeNull();
    expect(store.getState().skills).toHaveLength(courses[0].skillIds.length);
  });

  it("reports failures reading saved selections", () => {
    const storage = {
      getItem: (_key: string) => {
        throw new Error("storage is blocked");
      },
      setItem: (_key: string, _value: string) => undefined,
    };
    const store = createStore(storage);

    expect(store.getState().persistenceMessage).toMatch(/could not be loaded/i);
    store.addCourse("itcs-2214");
    expect(store.getState().completedCourseIds).toEqual(["itcs-2214"]);
  });
});
