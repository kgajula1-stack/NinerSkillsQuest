import { afterEach, describe, expect, it, vi } from "vitest";
import { skills } from "../src/data/catalog";
import { ExperienceStore, validateExperience } from "../src/state/experienceStore";
import { readLegacyExperiences } from "../src/state/legacyExperiences";
import { experienceTypes, type ExperienceInput } from "../src/types";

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

const validExperience: ExperienceInput = {
  title: "Campus events tracker",
  type: "Project",
  description: "Built a tool for campus event listings.",
  portfolioUrl: "https://example.com/events",
  skillIds: ["java", "communication"],
};

describe("experience state", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the approved experience type options", () => {
    expect(experienceTypes).toEqual([
      "Project",
      "Internship",
      "Work Experience",
      "Research",
      "Volunteer",
      "Other",
    ]);
  });

  it("validates the required title, type, and at least one supported skill", () => {
    expect(
      validateExperience({
        ...validExperience,
        title: " ",
        type: "Course",
        skillIds: [],
      }),
    ).toEqual({
      title: "Enter a project or experience name.",
      type: "Select a valid experience type.",
      skillIds: "Select at least one supported skill.",
    });
  });

  it("accepts supported skills and rejects unsupported portfolio protocols", () => {
    expect(validateExperience(validExperience)).toEqual({});
    expect(
      validateExperience({
        ...validExperience,
        portfolioUrl: "javascript:alert(1)",
      }).portfolioUrl,
    ).toMatch(/http or https/i);
  });

  it("adds, edits, and removes entries and derives their unique skills", () => {
    const store = new ExperienceStore(createStorage());
    store.addExperience(validExperience);
    const added = store.getState();

    expect(added.experiences).toHaveLength(1);
    expect(added.experiences[0]).toMatchObject({
      title: validExperience.title,
      type: "Project",
      portfolioUrl: validExperience.portfolioUrl,
      skillIds: ["java", "communication"],
    });
    expect(added.skills.map((skill) => skill.id)).toEqual(["java", "communication"]);

    const entryId = added.experiences[0].id;
    store.updateExperience(entryId, {
      ...validExperience,
      title: "Updated campus tracker",
      type: "Internship",
      skillIds: ["teamwork"],
    });
    expect(store.getState().experiences[0]).toMatchObject({
      title: "Updated campus tracker",
      type: "Internship",
      skillIds: ["teamwork"],
    });

    store.removeExperience(entryId);
    expect(store.getState().experiences).toEqual([]);
    expect(store.getState().skills).toEqual([]);
    expect(skills.map((skill) => skill.id)).toContain("communication");
  });

  it("keeps a skill represented by another experience after removal", () => {
    const store = new ExperienceStore(createStorage());
    store.addExperience(validExperience);
    store.addExperience({
      ...validExperience,
      title: "Team events",
      skillIds: ["communication"],
    });

    store.removeExperience(store.getState().experiences[0].id);

    expect(store.getState().skills.map((skill) => skill.id)).toEqual(["communication"]);
    expect(store.getState().experiences).toHaveLength(1);
  });

  it("persists and restores entries while reporting invalid stored data", () => {
    const storage = createStorage();
    const store = new ExperienceStore(storage);
    store.addExperience(validExperience);

    const restored = new ExperienceStore(storage);
    expect(restored.getState().experiences).toEqual(store.getState().experiences);

    const invalidStorage = createStorage(
      JSON.stringify([
        { id: "valid", ...validExperience },
        { id: "invalid", ...validExperience, type: "Unknown" },
        { id: "partial-skills", ...validExperience, skillIds: ["java", "unknown-skill"] },
      ]),
    );
    const recovered = new ExperienceStore(invalidStorage);
    expect(recovered.getState().experiences.map((entry) => entry.id)).toEqual([
      "valid",
      "partial-skills",
    ]);
    expect(recovered.getState().experiences[1].skillIds).toEqual(["java"]);
    expect(recovered.getState().persistenceMessage).toMatch(/invalid and has been skipped/i);
  });

  it("reports storage read and write failures while keeping current-session entries usable", () => {
    const readFailureStore = new ExperienceStore({
      getItem: (_key: string) => {
        throw new Error("storage is blocked");
      },
      setItem: (_key: string, _value: string) => undefined,
    });
    expect(readFailureStore.getState().persistenceMessage).toMatch(/could not be loaded/i);

    const writeFailureStore = new ExperienceStore({
      getItem: (_key: string) => null,
      setItem: (_key: string, _value: string) => {
        throw new Error("storage is full");
      },
    });
    writeFailureStore.addExperience(validExperience);
    expect(writeFailureStore.getState().experiences).toHaveLength(1);
    expect(writeFailureStore.getState().persistenceMessage).toMatch(/could not be saved/i);
  });

  it("loads database experiences, preserves failed saves, and retries with the same ID", async () => {
    const id = "4936c053-1dc4-4198-9011-564009ce5fd0";
    const record = { id, ...validExperience };
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Save failed" }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify([record])))
      .mockResolvedValueOnce(new Response(JSON.stringify([record])));
    vi.stubGlobal("window", {});
    const store = new ExperienceStore(undefined, skills, request);
    await vi.waitFor(() => expect(store.getState().loaded).toBe(true));
    expect(await store.addExperience(validExperience, id)).toBe(false);
    expect(store.getState().persistenceMessage).toBe("Save failed");
    expect(store.getState().experiences).toEqual([]);
    expect(store.getState().loaded).toBe(false);
    expect(await store.loadFromApi()).toBe(true);
    expect(await store.addExperience(validExperience, id)).toBe(true);
    expect(store.getState().skills.map((skill) => skill.id)).toEqual(["java", "communication"]);
    const reopened = new ExperienceStore(undefined, skills, request);
    await vi.waitFor(() => expect(reopened.getState().loaded).toBe(true));
    expect(reopened.getState().experiences[0].id).toBe(id);
    expect(JSON.parse(String(request.mock.calls[1][1]?.body)).id).toBe(id);
    expect(JSON.parse(String(request.mock.calls[3][1]?.body)).id).toBe(id);
  });

  it("keeps experiences unavailable when the API fails to load", async () => {
    vi.stubGlobal("window", {});
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    const store = new ExperienceStore(undefined, skills, request);
    await vi.waitFor(() => expect(store.getState().isLoading).toBe(false));
    expect(store.getState().loaded).toBe(false);
    expect(store.getState().persistenceMessage).toBe("offline");
  });

  it("uses the global receiver for the browser's default fetch", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", function (this: unknown) {
      if (this !== globalThis) throw new Error("Illegal invocation");
      return Promise.resolve(new Response("[]"));
    });
    const store = new ExperienceStore();
    await vi.waitFor(() => expect(store.getState().isLoading).toBe(false));
    expect(store.getState().loaded).toBe(true);
  });

  it("previews compatible legacy records without modifying browser storage", () => {
    const id = "4936c053-1dc4-4198-9011-564009ce5fd0";
    const entries: Record<string, string> = {
      "niner-skills-quest.custom-experiences": JSON.stringify([
        { id, title: "Demo job", type: "Employment", skillIds: ["java"] },
        { id: "invalid", title: "Bad entry", type: "Project", skillIds: ["java"] },
      ]),
    };
    const result = readLegacyExperiences({ getItem: (key) => entries[key] ?? null });
    expect(result.candidates).toEqual([{
      id, source: "Older browser experiences",
      input: { title: "Demo job", type: "Work Experience", description: "", portfolioUrl: "", skillIds: ["java"] },
    }]);
    expect(result.issues).toEqual([expect.stringMatching(/1 invalid or duplicate/)]);
    expect(JSON.parse(entries["niner-skills-quest.custom-experiences"])).toHaveLength(2);
  });
});
