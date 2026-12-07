function formatActivityCount(count: number): string {
  return `${count} ${count === 1 ? "activity" : "activities"}`;
}

export function dashboardItinerarySummary(total: number, completed: number): string {
  return `${formatActivityCount(total)} saved · ${completed} complete`;
}

export function itineraryProgressSummary(total: number, completed: number): string {
  return `${completed} of ${formatActivityCount(total)} complete.`;
}
