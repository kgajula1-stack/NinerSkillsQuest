import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseDemoStorage } from "../src/state/databaseDemoStorage";

const goalKey = "niner-skills-quest.career-goal";
const progressKey = "niner-skills-quest.demo-progress";

afterEach(() => vi.unstubAllGlobals());

describe("database demo storage", () => {
  it("serializes saves and advances each category's revision", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ revision: 3 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ revision: 4 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ revision: 1 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const status = vi.fn();
    const storage = new DatabaseDemoStorage([
      { category: "goal", data: { selectedRoadmapId: "backend" }, revision: 2 },
    ], status);
    expect(JSON.parse(storage.getItem(goalKey) ?? "")).toEqual({ selectedRoadmapId: "backend" });
    expect(storage.getItem(progressKey)).toBeNull();

    storage.setItem(goalKey, JSON.stringify({ selectedRoadmapId: "frontend" }));
    storage.setItem(goalKey, JSON.stringify({ selectedRoadmapId: "api" }));
    storage.setItem(progressKey, JSON.stringify({ version: 1, itinerary: [], quests: {} }));
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith(null));
    expect(fetchMock.mock.calls.map((call) => JSON.parse(call[1].body).revision)).toEqual([2, 3, 0]);
  });

  it("surfaces conflicts and blocks later writes rather than overwriting another tab", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: "Progress changed elsewhere. Reload before saving again." }),
      { status: 409 },
    ));
    vi.stubGlobal("fetch", fetchMock);
    const status = vi.fn();
    const storage = new DatabaseDemoStorage([], status);
    storage.setItem(goalKey, "{}");
    await vi.waitFor(() => expect(status.mock.lastCall?.[0]).toContain("not saved"));
    expect(() => storage.setItem(goalKey, "{}")).toThrow(/reload/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
