import type { ItineraryRecommendation } from "../data/itineraryRecommendations";
import type { ItineraryActivity } from "./demoProgressStore";

export function matchSnapshotActivity(
  activity: ItineraryActivity,
  catalog: readonly ItineraryRecommendation[],
): ItineraryRecommendation | null {
  const type = activity.kind === "course" ? "elective"
    : activity.kind === "resource" ? "practice-resource" : "project";
  const exact = catalog.find((item) => item.id === activity.id && item.type === type);
  if (exact) return exact;
  if (!activity.url || !activity.skillId) return null;
  const matches = catalog.filter((item) =>
    item.type === type && item.url === activity.url && item.skillId === activity.skillId,
  );
  const sameTitle = matches.filter((item) => item.title === activity.title);
  if (sameTitle.length === 1) return sameTitle[0];
  return matches.length === 1 ? matches[0] : null;
}
