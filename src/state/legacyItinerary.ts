import { itineraryRecommendations, legacyCatalogActivities, type ItineraryRecommendation } from "../data/itineraryRecommendations";

const STORAGE_KEY = "niner-skills-quest.itinerary";

export function readLegacyItinerary(storage: Pick<Storage, "getItem">): {
  candidates: ItineraryRecommendation[];
  issues: string[];
} {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return { candidates: [], issues: [] };
  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    return { candidates: [], issues: ["The browser itinerary contains invalid JSON."] };
  }
  if (!Array.isArray(values)) return { candidates: [], issues: ["The browser itinerary is not a list."] };
  const catalog = new Map([...legacyCatalogActivities, ...itineraryRecommendations].map((activity) => [activity.id, activity]));
  const candidates: ItineraryRecommendation[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const value of values) {
    const activity = typeof value === "string" ? catalog.get(value) : undefined;
    if (typeof value !== "string" || seen.has(value) || !activity) {
      skipped += 1;
      continue;
    }
    seen.add(value);
    candidates.push(activity);
  }
  return {
    candidates,
    issues: skipped ? [`${skipped} unknown or duplicate browser activity ID(s) could not be imported.`] : [],
  };
}
