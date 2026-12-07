type Category = "goal" | "progress";

interface StoredRow {
  category: Category;
  data: unknown;
  revision: number;
}

const storageKeys: Record<string, Category> = {
  "niner-skills-quest.career-goal": "goal",
  "niner-skills-quest.demo-progress": "progress",
};

export class DatabaseDemoStorage {
  private readonly values = new Map<Category, string>();
  private readonly revisions = new Map<Category, number>();
  private pending = 0;
  private failed = false;
  private queue = Promise.resolve();

  constructor(rows: StoredRow[], private readonly onStatus: (message: string | null) => void) {
    for (const row of rows) {
      if ((row.category !== "goal" && row.category !== "progress") ||
          !Number.isSafeInteger(row.revision) || row.revision < 1 ||
          !row.data || typeof row.data !== "object" || Array.isArray(row.data)) {
        throw new Error("Saved demo progress is invalid. No changes were made.");
      }
      this.values.set(row.category, JSON.stringify(row.data));
      this.revisions.set(row.category, row.revision);
    }
  }

  getItem(key: string): string | null {
    const category = storageKeys[key];
    if (!category) throw new Error("Unsupported demo storage key.");
    return this.values.get(category) ?? null;
  }

  setItem(key: string, value: string): void {
    const category = storageKeys[key];
    if (!category || this.failed) {
      throw new Error("Demo progress cannot be saved. Reload the page.");
    }
    const data: unknown = JSON.parse(value);
    this.values.set(category, value);
    this.pending += 1;
    this.onStatus("Saving shared demo progress to the local database...");
    this.queue = this.queue.then(async () => {
      try {
        if (this.failed) return;
        const revision = this.revisions.get(category) ?? 0;
        const response = await fetch(`/api/demo-progress/${category}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, revision }),
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message = result && typeof result === "object" && "error" in result &&
            typeof result.error === "string" ? result.error : "The database rejected the save.";
          throw new Error(message);
        }
        if (!result || typeof result !== "object" || !("revision" in result) ||
            result.revision !== revision + 1) {
          throw new Error("The database returned an invalid save confirmation.");
        }
        this.revisions.set(category, revision + 1);
      } catch (error) {
        this.failed = true;
        const detail = error instanceof Error ? error.message : "The database request failed.";
        this.onStatus(`Demo progress was not saved: ${detail} Reload to restore the saved state.`);
      } finally {
        this.pending -= 1;
        if (!this.pending && !this.failed) this.onStatus(null);
      }
    });
  }
}
