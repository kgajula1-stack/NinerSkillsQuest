import { describe, expect, it } from "vitest";
import { RecommendationStore } from "../src/state/recommendationStore";

describe("recommendation store", () => {
  it("selects the first available missing skill when initialized", () => {
    const store = new RecommendationStore(["java", "api-development"]);

    expect(store.getState().availableSkillIds).toEqual(["java", "api-development"]);
    expect(store.getState().selectedSkillId).toBe("java");
  });

  it("allows selecting a missing skill without curated recommendations", () => {
    const store = new RecommendationStore(["java", "information-security"]);

    store.setSelectedSkillId("information-security");
    expect(store.getState().selectedSkillId).toBe("information-security");
  });

  it("clears the current selection when no missing skill remains", () => {
    const store = new RecommendationStore(["java"]);

    store.setMissingSkillIds([]);
    expect(store.getState().availableSkillIds).toEqual([]);
    expect(store.getState().selectedSkillId).toBeNull();
  });
});
