import { describe, expect, it } from "vitest";
import { dashboardItinerarySummary, itineraryProgressSummary } from "../src/data/itinerarySummary";

describe("itinerary count summaries", () => {
  it.each([
    [0, 0, "0 activities saved · 0 complete", "0 of 0 activities complete."],
    [1, 0, "1 activity saved · 0 complete", "0 of 1 activity complete."],
    [1, 1, "1 activity saved · 1 complete", "1 of 1 activity complete."],
    [2, 1, "2 activities saved · 1 complete", "1 of 2 activities complete."],
  ])("formats %i saved and %i completed activities", (total, completed, dashboard, itinerary) => {
    expect(dashboardItinerarySummary(total, completed)).toBe(dashboard);
    expect(itineraryProgressSummary(total, completed)).toBe(itinerary);
  });
});
