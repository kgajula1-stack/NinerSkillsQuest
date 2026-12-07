import { skills } from "../data/catalog";
import {
  experienceTypes,
  type Experience,
  type ExperienceInput,
  type ExperienceType,
  type ExperienceValidationErrors,
  type Skill,
} from "../types";

const STORAGE_KEY = "niner-skills-quest.experiences";

type StoragePort = Pick<Storage, "getItem" | "setItem">;

export interface ExperienceState {
  experiences: Experience[];
  skills: Skill[];
  persistenceMessage: string | null;
  isLoading: boolean;
  loaded: boolean;
}

type Listener = (state: ExperienceState) => void;

const validExperienceTypes = new Set<string>(experienceTypes);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isExperienceType(value: string): value is ExperienceType {
  return validExperienceTypes.has(value);
}

export function validateExperience(
  input: ExperienceInput,
  supportedSkillIds: ReadonlySet<string> = new Set(skills.map((skill) => skill.id)),
): ExperienceValidationErrors {
  const errors: ExperienceValidationErrors = {};

  if (!input.title.trim()) {
    errors.title = "Enter a project or experience name.";
  }
  if (!validExperienceTypes.has(input.type)) {
    errors.type = "Select a valid experience type.";
  }
  if (
    input.skillIds.length === 0 ||
    input.skillIds.some((skillId) => !supportedSkillIds.has(skillId))
  ) {
    errors.skillIds = "Select at least one supported skill.";
  }
  if (input.portfolioUrl.trim()) {
    try {
      const url = new URL(input.portfolioUrl.trim());
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        errors.portfolioUrl = "Enter a valid http or https link.";
      }
    } catch {
      errors.portfolioUrl = "Enter a valid http or https link.";
    }
  }

  return errors;
}

export class ExperienceStore {
  private readonly listeners = new Set<Listener>();
  private readonly skillById: Map<string, Skill>;
  private readonly storage: StoragePort | null;
  private readonly apiEnabled: boolean;
  private readonly request: typeof fetch;
  private experiences: Experience[] = [];
  private persistenceMessage: string | null = null;
  private isLoading = false;
  private loaded = false;

  constructor(storage?: StoragePort, skillCatalog: Skill[] = skills, request: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.skillById = new Map(skillCatalog.map((skill) => [skill.id, skill]));
    this.apiEnabled = storage === undefined && typeof window !== "undefined";
    this.storage = storage ?? null;
    this.request = request;
    if (this.apiEnabled) {
      void this.loadFromApi();
    } else {
      this.loadExperiences();
      this.loaded = true;
    }
  }

  getState(): ExperienceState {
    const seenSkillIds = new Set<string>();
    const derivedSkills: Skill[] = [];

    for (const experience of this.experiences) {
      for (const skillId of experience.skillIds) {
        const skill = this.skillById.get(skillId);
        if (skill && !seenSkillIds.has(skillId)) {
          seenSkillIds.add(skillId);
          derivedSkills.push(skill);
        }
      }
    }

    return {
      experiences: this.experiences.map((experience) => ({
        ...experience,
        skillIds: [...experience.skillIds],
      })),
      skills: derivedSkills,
      persistenceMessage: this.persistenceMessage,
      isLoading: this.isLoading,
      loaded: this.loaded,
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  addExperience(input: ExperienceInput, id: string = crypto.randomUUID()): Promise<boolean> {
    if (Object.keys(validateExperience(input, new Set(this.skillById.keys()))).length > 0) {
      this.persistenceMessage = "The experience contains invalid fields.";
      this.notify();
      return Promise.resolve(false);
    }
    if (this.apiEnabled) {
      return this.saveThroughApi("/api/experiences", "POST", id, input);
    }

    this.experiences = [...this.experiences, this.createExperience(id, input)];
    this.saveExperiences();
    this.notify();
    return Promise.resolve(this.persistenceMessage === null);
  }

  updateExperience(id: string, input: ExperienceInput): Promise<boolean> {
    if (
      !this.experiences.some((experience) => experience.id === id) ||
      Object.keys(validateExperience(input, new Set(this.skillById.keys()))).length > 0
    ) {
      this.persistenceMessage = "The experience is unavailable or contains invalid fields.";
      this.notify();
      return Promise.resolve(false);
    }
    if (this.apiEnabled) {
      return this.saveThroughApi(`/api/experiences/${encodeURIComponent(id)}`, "PUT", id, input);
    }

    this.experiences = this.experiences.map((experience) =>
      experience.id === id ? this.createExperience(id, input) : experience,
    );
    this.saveExperiences();
    this.notify();
    return Promise.resolve(this.persistenceMessage === null);
  }

  removeExperience(id: string): Promise<boolean> {
    if (!this.experiences.some((experience) => experience.id === id)) {
      this.persistenceMessage = "The experience is no longer available.";
      this.notify();
      return Promise.resolve(false);
    }
    if (this.apiEnabled) {
      return this.requestThroughApi(`/api/experiences/${encodeURIComponent(id)}`, { method: "DELETE" });
    }

    this.experiences = this.experiences.filter((experience) => experience.id !== id);
    this.saveExperiences();
    this.notify();
    return Promise.resolve(this.persistenceMessage === null);
  }

  private createExperience(id: string, input: ExperienceInput): Experience {
    if (!isExperienceType(input.type)) {
      throw new Error("Cannot create an experience with an unsupported type.");
    }

    return {
      id,
      title: input.title.trim(),
      type: input.type,
      description: input.description.trim(),
      portfolioUrl: input.portfolioUrl.trim() || null,
      skillIds: [...new Set(input.skillIds)],
    };
  }

  async loadFromApi(): Promise<boolean> {
    return this.requestThroughApi("/api/experiences", undefined, true);
  }

  private saveThroughApi(url: string, method: "POST" | "PUT", id: string, input: ExperienceInput): Promise<boolean> {
    return this.requestThroughApi(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, id }),
    });
  }

  private async requestThroughApi(url: string, options?: RequestInit, loading = false): Promise<boolean> {
    if (this.isLoading || (!loading && !this.loaded)) {
      this.persistenceMessage = "Wait for experiences to load before changing them.";
      this.notify();
      return false;
    }
    this.isLoading = true;
    this.notify();
    try {
      const response = await this.request(url, options);
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(isRecord(body) && typeof body.error === "string" ? body.error : "Experience request failed.");
      }
      if (!Array.isArray(body)) throw new Error("The experience API returned an invalid response.");
      const experiences = body.map((value: unknown) => {
        if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string"
          || typeof value.type !== "string" || typeof value.description !== "string"
          || (typeof value.portfolioUrl !== "string" && value.portfolioUrl !== null)
          || !Array.isArray(value.skillIds) || !value.skillIds.every((id: unknown) => typeof id === "string")) {
          throw new Error("The experience API returned an invalid response.");
        }
        const input = {
          title: value.title, type: value.type, description: value.description,
          portfolioUrl: value.portfolioUrl ?? "", skillIds: value.skillIds,
        };
        if (Object.keys(validateExperience(input, new Set(this.skillById.keys()))).length) {
          throw new Error("The experience API returned an invalid response.");
        }
        return this.createExperience(value.id, input);
      });
      this.experiences = experiences;
      this.loaded = true;
      this.persistenceMessage = null;
      return true;
    } catch (error) {
      this.loaded = false;
      this.persistenceMessage = error instanceof Error ? error.message : "The experience request failed.";
      return false;
    } finally {
      this.isLoading = false;
      this.notify();
    }
  }

  private loadExperiences(): void {
    if (!this.storage) {
      return;
    }

    let savedValue: string | null;
    try {
      savedValue = this.storage.getItem(STORAGE_KEY);
    } catch {
      this.persistenceMessage =
        "Your experiences will work for this session, but saved experiences could not be loaded.";
      return;
    }
    if (savedValue === null) {
      return;
    }

    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(savedValue);
    } catch {
      this.setInvalidSavedDataMessage();
      return;
    }
    if (!Array.isArray(parsedValue)) {
      this.setInvalidSavedDataMessage();
      return;
    }

    let skippedInvalidValues = false;
    const recovered: Experience[] = [];
    const seenIds = new Set<string>();
    for (const value of parsedValue) {
      if (!isRecord(value) || typeof value.id !== "string" || !value.id || seenIds.has(value.id)) {
        skippedInvalidValues = true;
        continue;
      }
      if (
        typeof value.title !== "string" ||
        typeof value.type !== "string" ||
        typeof value.description !== "string" ||
        (typeof value.portfolioUrl !== "string" && value.portfolioUrl !== null) ||
        !Array.isArray(value.skillIds) ||
        !value.skillIds.every((skillId) => typeof skillId === "string")
      ) {
        skippedInvalidValues = true;
        continue;
      }

      const supportedSkillIds = [
        ...new Set(value.skillIds.filter((id) => this.skillById.has(id))),
      ];
      if (supportedSkillIds.length !== value.skillIds.length) {
        skippedInvalidValues = true;
      }

      const input: ExperienceInput = {
        title: value.title,
        type: value.type,
        description: value.description,
        portfolioUrl: value.portfolioUrl ?? "",
        skillIds: supportedSkillIds,
      };
      if (Object.keys(validateExperience(input, new Set(this.skillById.keys()))).length > 0) {
        skippedInvalidValues = true;
        continue;
      }

      seenIds.add(value.id);
      recovered.push(this.createExperience(value.id, input));
    }

    this.experiences = recovered;
    if (skippedInvalidValues) {
      this.persistenceMessage =
        "Some saved experience data was invalid and has been skipped. Add, edit, or remove an experience to save a clean list.";
    }
  }

  private setInvalidSavedDataMessage(): void {
    this.persistenceMessage =
      "Saved experience data was invalid and has been ignored. Add an experience to save a fresh list.";
  }

  private saveExperiences(): void {
    if (!this.storage) {
      return;
    }

    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.experiences));
      this.persistenceMessage = null;
    } catch {
      this.persistenceMessage =
        "Your experiences are updated for this session, but could not be saved in this browser.";
    }
  }

  private notify(): void {
    const state = this.getState();
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}

export const experienceStore = new ExperienceStore();
