import { describe, expect, it } from "vitest";
import { projectQuests } from "../src/data/quests";
import { DemoProgressStore } from "../src/state/demoProgressStore";

function createStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set("niner-skills-quest.demo-progress", initial);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("demo progress store", () => {
  it("does not overwrite unsupported saved quest data", () => {
    const original = JSON.stringify({ version: 1, itinerary: [], quests: { "unknown-quest": { extra: true } } });
    const storage = createStorage(original);
    const store = new DemoProgressStore(storage, projectQuests);
    store.toggleQuestTask(projectQuests[0].id, projectQuests[0].tasks[0].id);
    expect(storage.getItem("niner-skills-quest.demo-progress")).toBe(original);
    expect(store.getState().persistenceMessage).toMatch(/cannot be saved/i);
  });

  it("does not overwrite saved quest data when reading it fails", () => {
    let writes = 0;
    const store = new DemoProgressStore({
      getItem: () => { throw new Error("read failed"); },
      setItem: () => { writes += 1; },
    }, projectQuests);
    store.toggleQuestTask(projectQuests[0].id, projectQuests[0].tasks[0].id);
    expect(writes).toBe(0);
    expect(store.getState().persistenceMessage).toMatch(/cannot be saved/i);
  });

  it("prevents duplicate itinerary entries, reorders them, and persists completion", () => {
    const storage = createStorage();
    const store = new DemoProgressStore(storage, projectQuests);
    store.addActivity({
      id: "course:itcs-2214",
      title: "ITCS 2214 — Data Structures",
      kind: "course",
      skillId: "java",
      url: null,
      completed: false,
    });
    store.addActivity({
      id: "resource:java-docs",
      title: "Java documentation",
      kind: "resource",
      skillId: "java",
      url: "https://dev.java/learn/",
      completed: false,
    });
    store.addActivity({
      id: "course:itcs-2214",
      title: "ITCS 2214 — Data Structures",
      kind: "course",
      skillId: "java",
      url: null,
      completed: false,
    });
    store.moveActivity("resource:java-docs", -1);
    store.setActivityCompleted("resource:java-docs", true);

    const restored = new DemoProgressStore(storage, projectQuests).getState();
    expect(restored.itinerary.map((activity) => activity.id)).toEqual([
      "resource:java-docs",
      "course:itcs-2214",
    ]);
    expect(restored.itinerary[0].completed).toBe(true);

    const restoredStore = new DemoProgressStore(storage, projectQuests);
    restoredStore.setActivityCompleted("resource:java-docs", false);
    expect(restoredStore.getState().itinerary[0].completed).toBe(false);
    restoredStore.removeActivity("course:itcs-2214");
    restoredStore.moveActivity("resource:java-docs", 1);
    expect(restoredStore.getState().itinerary.map((activity) => activity.id)).toEqual([
      "resource:java-docs",
    ]);
  });

  it("validates GitHub evidence and awards a self-reported quest reward only once", () => {
    const storage = createStorage();
    const store = new DemoProgressStore(storage, projectQuests);
    const quest = projectQuests[0];

    expect(store.awardQuest(quest.id)).toBe("incomplete-tasks");
    for (const task of quest.tasks) store.toggleQuestTask(quest.id, task.id);
    expect(store.awardQuest(quest.id)).toBe("missing-evidence");
    expect(store.submitEvidence(quest.id, "http://github.com/student/project")).toBe(false);
    expect(store.submitEvidence(quest.id, "https://github.com/student/project/extra")).toBe(false);
    expect(store.submitEvidence(quest.id, "https://github.com.attacker.test/student/project")).toBe(false);
    expect(store.submitEvidence(quest.id, "https://github.com/student/old-project")).toBe(true);
    expect(store.submitEvidence(quest.id, "https://github.com/student/project.git")).toBe(true);
    expect(store.awardQuest(quest.id)).toBe("awarded");
    const awardedAt = store.getState().quests[quest.id].awardedAt;
    expect(awardedAt).not.toBeNull();
    expect(store.submitEvidence(quest.id, "https://github.com/student/replacement")).toBe(true);
    expect(store.awardQuest(quest.id)).toBe("already-awarded");
    expect(store.getRewardedSkillIds()).toEqual([quest.skillId]);

    const restored = new DemoProgressStore(storage, projectQuests);
    expect(restored.getState().quests[quest.id].awardedAt).toBe(awardedAt);
    expect(restored.getState().quests[quest.id].evidenceUrl).toBe("https://github.com/student/replacement");
    expect(restored.getRewardedSkillIds()).toEqual([quest.skillId]);
  });

  it("rejects malformed or unavailable activities with actionable feedback", () => {
    const store = new DemoProgressStore(createStorage(), projectQuests);
    store.addActivity({
      id: "",
      title: "",
      kind: "course",
      skillId: null,
      url: null,
      completed: false,
    });
    expect(store.getState().itinerary).toHaveLength(0);
    expect(store.getState().feedbackMessage).toContain("not valid");
  });

  it("reports failed persistence without claiming the save succeeded", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("storage unavailable");
      },
    };
    const store = new DemoProgressStore(storage, projectQuests);
    store.addActivity({
      id: "course:itcs-2214",
      title: "ITCS 2214 — Data Structures",
      kind: "course",
      skillId: "java",
      url: null,
      completed: false,
    });

    expect(store.getState().feedbackMessage).toContain("could not be saved");
    expect(store.getState().persistenceMessage).toContain("could not be saved");
  });
});
