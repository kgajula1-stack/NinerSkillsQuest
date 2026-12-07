import type { ProjectQuest } from "../data/quests";

const STORAGE_KEY = "niner-skills-quest.demo-progress";

export type ItineraryActivityKind = "course" | "project" | "resource";

export interface ItineraryActivity {
  id: string;
  title: string;
  kind: ItineraryActivityKind;
  skillId: string | null;
  url: string | null;
  completed: boolean;
}

export interface QuestProgress {
  completedTaskIds: string[];
  evidenceUrl: string | null;
  awardedAt: string | null;
}

export interface DemoProgressState {
  itinerary: ItineraryActivity[];
  quests: Record<string, QuestProgress>;
  persistenceMessage: string | null;
  feedbackMessage: string | null;
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;
type Listener = (state: DemoProgressState) => void;
type AwardResult =
  | "awarded"
  | "already-awarded"
  | "incomplete-tasks"
  | "missing-evidence"
  | "unknown-quest";

interface StoredProgress {
  version: 1;
  itinerary: ItineraryActivity[];
  quests: Record<string, QuestProgress>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidGitHubUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return false;
    }

    const segments = url.pathname.split("/").filter(Boolean);
    return (
      segments.length === 2 &&
      segments.every((segment) => /^[A-Za-z0-9_.-]+$/.test(segment)) &&
      !segments.some((segment) => segment === "." || segment === "..")
    );
  } catch {
    return false;
  }
}

function isActivity(value: unknown): value is ItineraryActivity {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.title === "string" &&
    value.title.length > 0 &&
    (value.kind === "course" || value.kind === "project" || value.kind === "resource") &&
    (typeof value.skillId === "string" || value.skillId === null) &&
    (typeof value.url === "string" || value.url === null) &&
    typeof value.completed === "boolean"
  );
}

export class DemoProgressStore {
  private readonly listeners = new Set<Listener>();
  private readonly questById: Map<string, ProjectQuest>;
  private readonly storage: StoragePort | null;
  private itinerary: ItineraryActivity[] = [];
  private quests: Record<string, QuestProgress> = {};
  private persistenceMessage: string | null = null;
  private feedbackMessage: string | null = null;
  private snapshotNeedsReview = false;

  constructor(storage?: StoragePort, quests: ProjectQuest[] = []) {
    this.questById = new Map(quests.map((quest) => [quest.id, quest]));
    this.storage = storage === undefined ? this.getBrowserStorage() : storage;
    this.load();
  }

  getState(): DemoProgressState {
    return {
      itinerary: this.itinerary.map((activity) => ({ ...activity })),
      quests: Object.fromEntries(
        Object.entries(this.quests).map(([questId, progress]) => [
          questId,
          { ...progress, completedTaskIds: [...progress.completedTaskIds] },
        ]),
      ),
      persistenceMessage: this.persistenceMessage,
      feedbackMessage: this.feedbackMessage,
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  addActivity(activity: ItineraryActivity): void {
    if (!isActivity(activity)) {
      this.feedbackMessage = "That itinerary activity is not valid.";
      this.notify();
      return;
    }
    if (this.itinerary.some((item) => item.id === activity.id)) {
      this.feedbackMessage = "That activity is already in your itinerary.";
      this.notify();
      return;
    }
    this.itinerary = [...this.itinerary, { ...activity, completed: false }];
    this.save(`${activity.title} added to your itinerary.`);
    this.notify();
  }

  removeActivity(activityId: string): void {
    if (!this.itinerary.some((activity) => activity.id === activityId)) return;
    this.itinerary = this.itinerary.filter((activity) => activity.id !== activityId);
    this.save("Activity removed from your itinerary.");
    this.notify();
  }

  moveActivity(activityId: string, direction: -1 | 1): void {
    const currentIndex = this.itinerary.findIndex((activity) => activity.id === activityId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= this.itinerary.length) return;
    const updated = [...this.itinerary];
    [updated[currentIndex], updated[nextIndex]] = [updated[nextIndex], updated[currentIndex]];
    this.itinerary = updated;
    this.save("Itinerary order updated.");
    this.notify();
  }

  setActivityCompleted(activityId: string, completed: boolean): void {
    const activity = this.itinerary.find((item) => item.id === activityId);
    if (!activity || activity.completed === completed) return;
    this.itinerary = this.itinerary.map((item) =>
      item.id === activityId ? { ...item, completed } : item,
    );
    this.save(completed ? "Activity marked complete." : "Activity marked incomplete.");
    this.notify();
  }

  toggleQuestTask(questId: string, taskId: string): void {
    const quest = this.questById.get(questId);
    if (!quest?.tasks.some((task) => task.id === taskId)) return;
    const progress = this.getQuestProgress(questId);
    if (progress.awardedAt) return;
    const completedTaskIds = progress.completedTaskIds.includes(taskId)
      ? progress.completedTaskIds.filter((id) => id !== taskId)
      : [...progress.completedTaskIds, taskId];
    this.quests = { ...this.quests, [questId]: { ...progress, completedTaskIds } };
    this.save("Quest task progress saved.");
    this.notify();
  }

  submitEvidence(questId: string, evidenceUrl: string): boolean {
    const quest = this.questById.get(questId);
    if (!quest) {
      this.feedbackMessage = "This quest is not available.";
      this.notify();
      return false;
    }
    if (this.getQuestProgress(questId).awardedAt) {
      this.feedbackMessage = "Evidence cannot be changed after this quest reward is recorded.";
      this.notify();
      return false;
    }
    const value = evidenceUrl.trim();
    if (!value) {
      this.feedbackMessage = "Enter a GitHub repository URL.";
      this.notify();
      return false;
    }
    if (!isValidGitHubUrl(value)) {
      this.feedbackMessage = "Enter an HTTPS GitHub repository URL in the form github.com/owner/repository.";
      this.notify();
      return false;
    }

    const url = new URL(value);
    const repositoryPath = url.pathname.replace(/\/+$/, "").replace(/\.git$/, "");
    const normalizedUrl = `https://github.com${repositoryPath}`;
    const progress = this.getQuestProgress(questId);
    this.quests = { ...this.quests, [questId]: { ...progress, evidenceUrl: normalizedUrl } };
    this.save("Evidence link saved as submitted and unverified.");
    this.notify();
    return true;
  }

  awardQuest(questId: string): AwardResult {
    const quest = this.questById.get(questId);
    if (!quest) return "unknown-quest";
    const progress = this.getQuestProgress(questId);
    if (progress.awardedAt) return "already-awarded";
    if (quest.tasks.some((task) => !progress.completedTaskIds.includes(task.id))) {
      this.feedbackMessage = "Complete every quest task before claiming the reward.";
      this.notify();
      return "incomplete-tasks";
    }
    if (!progress.evidenceUrl) {
      this.feedbackMessage = "Submit a GitHub project link before claiming the reward.";
      this.notify();
      return "missing-evidence";
    }

    this.quests = {
      ...this.quests,
      [questId]: { ...progress, awardedAt: new Date().toISOString() },
    };
    this.save(`${quest.xp} XP and the ${quest.badgeName} badge recorded as self-reported.`);
    this.notify();
    return "awarded";
  }

  getRewardedSkillIds(): string[] {
    return [...new Set(
      Object.entries(this.quests)
        .filter(([, progress]) => progress.awardedAt !== null)
        .map(([questId]) => this.questById.get(questId)?.skillId)
        .filter((skillId): skillId is string => Boolean(skillId)),
    )];
  }

  private getQuestProgress(questId: string): QuestProgress {
    return this.quests[questId] ?? { completedTaskIds: [], evidenceUrl: null, awardedAt: null };
  }

  private getBrowserStorage(): StoragePort | null {
    try {
      return typeof window === "undefined" ? null : window.localStorage;
    } catch {
      this.persistenceMessage =
        "Quest and itinerary data is available for this session, but browser storage cannot be accessed.";
      return null;
    }
  }

  private load(): void {
    if (!this.storage) return;
    let value: string | null;
    try {
      value = this.storage.getItem(STORAGE_KEY);
    } catch {
      this.snapshotNeedsReview = true;
      this.persistenceMessage = "Saved quest and itinerary data could not be loaded. Changes cannot be saved; reload to try again.";
      return;
    }
    if (value === null) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      this.persistenceMessage = "Saved quest and itinerary data was invalid and has been ignored.";
      this.snapshotNeedsReview = true;
      return;
    }
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.itinerary) || !isRecord(parsed.quests)) {
      this.persistenceMessage = "Saved quest and itinerary data was invalid and has been ignored.";
      this.snapshotNeedsReview = true;
      return;
    }

    const seenActivityIds = new Set<string>();
    this.itinerary = parsed.itinerary.filter((activity): activity is ItineraryActivity => {
      if (!isActivity(activity) || seenActivityIds.has(activity.id)) return false;
      seenActivityIds.add(activity.id);
      return true;
    });
    if (this.itinerary.length !== parsed.itinerary.length
      || Object.keys(parsed).some((key) => !["version", "itinerary", "quests"].includes(key))
      || parsed.itinerary.some((activity) => isRecord(activity)
        && Object.keys(activity).some((key) => !["id", "title", "kind", "skillId", "url", "completed"].includes(key)))) {
      this.snapshotNeedsReview = true;
    }

    for (const [questId, value] of Object.entries(parsed.quests)) {
      const quest = this.questById.get(questId);
      if (!quest || !isRecord(value) || !Array.isArray(value.completedTaskIds)) {
        this.snapshotNeedsReview = true;
        continue;
      }
      const completedTaskIds = [...new Set(value.completedTaskIds.filter(
        (id): id is string => typeof id === "string" && quest.tasks.some((task) => task.id === id),
      ))];
      const evidenceUrl =
        typeof value.evidenceUrl === "string" && isValidGitHubUrl(value.evidenceUrl)
          ? value.evidenceUrl
          : null;
      const awardedAt =
        typeof value.awardedAt === "string" &&
        Number.isFinite(Date.parse(value.awardedAt)) &&
        evidenceUrl !== null &&
        quest.tasks.every((task) => completedTaskIds.includes(task.id))
          ? value.awardedAt
          : null;
      this.quests[questId] = { completedTaskIds, evidenceUrl, awardedAt };
      if (completedTaskIds.length !== value.completedTaskIds.length
        || (value.evidenceUrl !== null && value.evidenceUrl !== evidenceUrl)
        || (value.awardedAt !== null && value.awardedAt !== awardedAt)
        || Object.keys(value).some((key) => !["completedTaskIds", "evidenceUrl", "awardedAt"].includes(key))) {
        this.snapshotNeedsReview = true;
      }
    }
    if (this.snapshotNeedsReview) {
      this.persistenceMessage = "Saved quest data could not be fully loaded or contains unsupported details. Changes cannot be saved; reload or restore compatible data.";
    }
  }

  private save(successMessage: string): void {
    if (this.snapshotNeedsReview) {
      this.persistenceMessage = "Saved quest data could not be fully loaded or contains unsupported details. Changes cannot be saved; reload or restore compatible data.";
      this.feedbackMessage = "No changes were saved.";
      return;
    }
    if (!this.storage) {
      this.feedbackMessage = "Your changes are available only for this session because browser storage is unavailable.";
      return;
    }
    const stored: StoredProgress = {
      version: 1,
      itinerary: this.itinerary,
      quests: this.quests,
    };
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(stored));
      this.persistenceMessage = null;
      this.feedbackMessage = successMessage;
    } catch {
      this.persistenceMessage =
        "Your changes are available in this session, but could not be saved.";
      this.feedbackMessage = "Your changes could not be saved. Please try again.";
    }
  }

  private notify(): void {
    const state = this.getState();
    for (const listener of this.listeners) listener(state);
  }
}
