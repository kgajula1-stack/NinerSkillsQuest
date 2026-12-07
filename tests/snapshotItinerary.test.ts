import { describe, expect, it } from "vitest";
import { matchSnapshotActivity } from "../src/state/snapshotItinerary";
import type { ItineraryActivity } from "../src/state/demoProgressStore";
import type { ItineraryRecommendation } from "../src/data/itineraryRecommendations";

const snapshot: ItineraryActivity = {
  id: "resource:https://example.com/learn", title: "Learn",
  kind: "resource", skillId: "java", url: "https://example.com/learn", completed: true,
};
const resource: ItineraryRecommendation = {
  id: "resource:java:Learn", title: "Learn", type: "practice-resource",
  skillId: "java", url: "https://example.com/learn",
};

describe("snapshot itinerary matching", () => {
  it("maps a legacy resource only when its type, skill, and URL match uniquely", () => {
    expect(matchSnapshotActivity(snapshot, [resource])).toEqual(resource);
    expect(matchSnapshotActivity(snapshot, [resource, { ...resource, id: "other" }])).toBeNull();
    expect(matchSnapshotActivity({ ...snapshot, skillId: "other" }, [resource])).toBeNull();
  });

  it("preserves exact identifiers and leaves unknown activities unimported", () => {
    expect(matchSnapshotActivity({ ...snapshot, id: resource.id }, [resource])).toEqual(resource);
    expect(matchSnapshotActivity({ ...snapshot, id: "unknown", url: null }, [resource])).toBeNull();
  });
});
