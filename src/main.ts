import { courses, skills, skillsById } from "./data/catalog";
import { careerRoadmaps, employerProfiles } from "./data/careerGoals";
import { careerGoalStore } from "./state/careerGoalStore";
import { courseSelectionStore } from "./state/courseSelectionStore";
import { demoSessionStore } from "./state/demoSessionStore";
import { combineSkillIds, compareTargetSkills } from "./data/skillGap";
import { recommendationStore } from "./state/recommendationStore";
import { experienceStore, validateExperience } from "./state/experienceStore";
import { readLegacyExperiences, type LegacyExperience } from "./state/legacyExperiences";
import {
  experienceTypes,
  type ExperienceInput,
  type ExperienceValidationErrors,
} from "./types";
import { calculateReadiness } from "./data/readiness";
import { itineraryStore } from "./state/itineraryStore";
import { readLegacyItinerary } from "./state/legacyItinerary";
import { itineraryRecommendations, recommendationsForSkill, activityTypeLabels } from "./data/itineraryRecommendations";
import type { ItineraryRecommendation } from "./data/itineraryRecommendations";
import { parseTranscriptPdf, type TranscriptCourseCandidate } from "./data/transcript";
import "./style.css";

const coursePathArrow = new URL("./assets/course-prerequisite.svg", import.meta.url).href;
const readinessPathArrow = new URL("./assets/readiness-progression.svg", import.meta.url).href;

function getApplicationRoot(): HTMLDivElement {
  const element = document.querySelector<HTMLDivElement>("#root");
  if (!element) {
    throw new Error("Application root element was not found.");
  }
  return element;
}

const root = getApplicationRoot();
const announcer = document.querySelector<HTMLDivElement>("#announcer");
let searchQuery = "";
let draftCourseId = "";
let activeEntryTab: "course" | "experience" = "course";
let editingExperienceId: string | null = null;
let draftExperienceId: string | null = null;
let legacyExperiences: LegacyExperience[] | null = null;
let legacyExperienceIssues: string[] = [];
const selectedLegacyExperienceIds = new Set<string>();
let legacyExperienceMessage = "";
let legacyExperienceImporting = false;
let legacyItinerary: ItineraryRecommendation[] | null = null;
let legacyItineraryIssues: string[] = [];
let legacyItineraryMessage = "";
let legacyItineraryImporting = false;
const selectedLegacyActivityIds = new Set<string>();
let transcriptCandidates: TranscriptCourseCandidate[] | null = null;
const transcriptSelectedIds = new Set<string>();
let transcriptMessage = "";
let transcriptController: AbortController | null = null;
let transcriptImporting = false;
let copySkillsMessage = "";

let experienceDraft: ExperienceInput = {
  title: "",
  type: "",
  description: "",
  portfolioUrl: "",
  skillIds: [],
};

let experienceErrors: ExperienceValidationErrors = {};
type AppPage = "career-goal" | "courses" | "skill-review" | "dashboard";

function getActivePage(): AppPage {
  const page = window.location.hash.slice(1);
  return page === "dashboard" || page === "career-goal" || page === "skill-review" ? page : "courses";
}

function announce(message: string): void {
  if (announcer) {
    announcer.textContent = message;
  }
}

function getCareerGoalAnnouncementText(careerGoal: ReturnType<typeof careerGoalStore.getState>): string {
  if (!careerGoal.selectedRoadmapId && !careerGoal.selectedEmployerId) {
    return "Choose a career roadmap and a Charlotte employer to set your goal.";
  }

  if (!careerGoal.selectedRoadmapId) {
    return "Career employer selected. Choose a career roadmap to complete your goal.";
  }

  if (!careerGoal.selectedEmployerId) {
    return "Career roadmap selected. Choose a Charlotte employer to complete your goal.";
  }

  const roadmapName = careerGoal.selectedRoadmap?.name ?? "Selected roadmap";
  const employerName = careerGoal.selectedEmployer?.name ?? "Selected employer";
  const targetSkillNames =
    careerGoal.selectedRoadmap?.skillIds
      .map((skillId) => skillsById.get(skillId)?.name)
      .filter((skillName): skillName is string => Boolean(skillName)) ?? [];

  if (targetSkillNames.length === 0) {
    return `Career goal set to ${roadmapName} with ${employerName}. No target skills are mapped to this roadmap.`;
  }

  return `Career goal set to ${roadmapName} with ${employerName}. Target skills: ${targetSkillNames.join(", ")}.`;
}

function getSaveAnnouncementText(
  courseState: ReturnType<typeof courseSelectionStore.getState>,
  careerGoal: ReturnType<typeof careerGoalStore.getState>,
): string {
  const experienceState = experienceStore.getState();
  const courseMessage =
    courseState.persistenceMessage ??
    experienceState.persistenceMessage ??
    (!experienceState.loaded || experienceState.isLoading ? "Experience data has not been confirmed." : null) ??
    `${courseState.completedCourses.length} course${courseState.completedCourses.length === 1 ? "" : "s"} and ${experienceState.experiences.length} experience${experienceState.experiences.length === 1 ? "" : "s"} saved for the demo student.`;

  if (!careerGoal.selectedRoadmapId || !careerGoal.selectedEmployerId) {
    const goalPrompt = getCareerGoalAnnouncementText(careerGoal);
    return `${courseMessage} ${goalPrompt}`;
  }

  const goalMessage =
    careerGoal.persistenceMessage ??
    `Career goal saved: ${careerGoal.selectedRoadmap?.name ?? "Selected roadmap"} with ${careerGoal.selectedEmployer?.name ?? "Selected employer"}.`;

  return `${courseMessage} ${goalMessage}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function clearTranscript(): void {
  transcriptController?.abort();
  transcriptController = null;
  transcriptCandidates = null;
  transcriptSelectedIds.clear();
  transcriptMessage = "";
}

function renderTranscriptReview(): string {
  const completed = new Set(courseSelectionStore.getState().completedCourseIds);
  return `
    <section class="transcript-panel" aria-labelledby="transcript-title">
      <h2 id="transcript-title">Review a synthetic transcript</h2>
      <p class="transcript-privacy">Demo only: never upload a real transcript or personal information. The PDF is read in your browser; only course IDs you confirm are sent to the demo API. Demo data is shared and not private.</p>
      <p><a href="/synthetic-transcript.pdf" download>Download the synthetic sample PDF</a></p>
      <label class="transcript-picker-label" for="transcript-file">Choose a synthetic PDF (maximum 5 MB and 20 pages)</label>
      <input id="transcript-file" data-focus-target="transcript-file" type="file" accept=".pdf,application/pdf" ${transcriptImporting ? "disabled" : ""} />
      ${transcriptController ? `<p role="status">Reading synthetic PDF...</p><button type="button" class="text-button" data-discard-transcript>Cancel reading</button>` : ""}
      ${transcriptMessage ? `<p class="transcript-message" role="status">${escapeHtml(transcriptMessage)}</p>` : ""}
      ${transcriptCandidates ? `
        <h3>Review extracted courses</h3>
        <p>Nothing is saved until you select courses and confirm.</p>
        ${transcriptCandidates.length ? `<ul class="transcript-candidate-list">
          ${transcriptCandidates.map((candidate, index) => {
            const id = candidate.courseId;
            const alreadyAdded = id !== null && completed.has(id);
            const selectable = candidate.status === "candidate" && id !== null && !alreadyAdded;
            return `<li class="${selectable ? "transcript-candidate" : "transcript-excluded"}">
              ${selectable ? `<label><input type="checkbox" data-transcript-course="${escapeHtml(id)}" data-focus-target="transcript-course-${index}" ${transcriptSelectedIds.has(id) ? "checked" : ""} ${transcriptImporting ? "disabled" : ""} /> ` : ""}
              ${escapeHtml(candidate.code)} - ${escapeHtml(candidate.title)}${candidate.grade ? ` (${escapeHtml(candidate.grade)})` : ""}
              ${selectable ? "</label>" : ` - ${escapeHtml(alreadyAdded ? "Already added" : candidate.reason ?? "Not eligible")}`}
            </li>`;
          }).join("")}
        </ul>` : `<p>No course rows were recognized in this PDF.</p>`}
        <div class="transcript-actions">
          <button type="button" class="button button-secondary" data-confirm-transcript ${transcriptImporting || transcriptSelectedIds.size === 0 || courseSelectionStore.getState().isLoading ? "disabled" : ""}>${transcriptImporting ? "Saving courses..." : "Confirm selected courses"}</button>
          <button type="button" class="text-button" data-discard-transcript ${transcriptImporting ? "disabled" : ""}>Discard preview</button>
        </div>
      ` : ""}
    </section>
  `;
}

function resetExperienceDraft(): void {
  editingExperienceId = null;
  draftExperienceId = null;
  experienceDraft = {
    title: "",
    type: "",
    description: "",
    portfolioUrl: "",
    skillIds: [],
  };
  experienceErrors = {};
}

function clearExperienceFieldError(
  field: keyof ExperienceValidationErrors,
  control: HTMLElement,
): void {
  if (!experienceErrors[field]) {
    return;
  }

  delete experienceErrors[field];
  const errorId = `experience-${field}-error`;
  root.querySelector(`#${errorId}`)?.remove();
  control.removeAttribute("aria-invalid");
  const describedBy = control
    .getAttribute("aria-describedby")
    ?.split(/\s+/)
    .filter((id) => id !== errorId);
  if (describedBy?.length) {
    control.setAttribute("aria-describedby", describedBy.join(" "));
  } else {
    control.removeAttribute("aria-describedby");
  }
}

function renderExperienceForm(): string {
  const selectedSkillIds = new Set(experienceDraft.skillIds);
  const availableSkills = skills.filter((skill) => !selectedSkillIds.has(skill.id));
  const renderError = (field: keyof ExperienceValidationErrors) =>
    experienceErrors[field]
      ? `<p class="field-error" id="experience-${field}-error" role="alert">${escapeHtml(experienceErrors[field] ?? "")}</p>`
      : "";
  const describedBy = (field: keyof ExperienceValidationErrors, helpId?: string) =>
    [helpId, experienceErrors[field] ? `experience-${field}-error` : ""]
      .filter(Boolean)
      .join(" ");

  return `
    <form id="experience-form" class="course-form" novalidate>
      <div class="field">
        <label for="experience-title">Project or experience name</label>
        <input
          id="experience-title"
          data-focus-target="experience-title"
          name="title"
          type="text"
          value="${escapeHtml(experienceDraft.title)}"
          aria-required="true"
          ${experienceErrors.title ? 'aria-invalid="true"' : ""}
          ${describedBy("title") ? `aria-describedby="${describedBy("title")}"` : ""}
        />
        ${renderError("title")}
      </div>

      <div class="field">
        <label for="experience-type">Type</label>
        <select
          id="experience-type"
          data-focus-target="experience-type"
          name="type"
          aria-required="true"
          ${experienceErrors.type ? 'aria-invalid="true"' : ""}
          ${describedBy("type") ? `aria-describedby="${describedBy("type")}"` : ""}
        >
          <option value="">Select a type</option>
          ${experienceTypes
            .map(
              (type) =>
                `<option value="${escapeHtml(type)}" ${experienceDraft.type === type ? "selected" : ""}>${escapeHtml(type)}</option>`,
            )
            .join("")}
        </select>
        ${renderError("type")}
      </div>

      <div class="field">
        <label for="experience-description">What did you build or do?</label>
        <textarea
          id="experience-description"
          data-focus-target="experience-description"
          name="description"
          rows="3"
        >${escapeHtml(experienceDraft.description)}</textarea>
      </div>

      <div class="field">
        <label for="experience-portfolio-url">Repository or portfolio link · optional</label>
        <input
          id="experience-portfolio-url"
          data-focus-target="experience-portfolio-url"
          name="portfolioUrl"
          type="url"
          value="${escapeHtml(experienceDraft.portfolioUrl)}"
          ${experienceErrors.portfolioUrl ? 'aria-invalid="true"' : ""}
          ${describedBy("portfolioUrl", "experience-portfolio-help") ? `aria-describedby="${describedBy("portfolioUrl", "experience-portfolio-help")}"` : ""}
        />
        <p id="experience-portfolio-help" class="field-help">Add a valid http or https link, if available.</p>
        ${renderError("portfolioUrl")}
      </div>

      <div class="field experience-skills-field">
        <label for="experience-skill-select">Skills practiced</label>
        <div class="skill-picker">
          <select
            id="experience-skill-select"
            data-focus-target="experience-skill-select"
            aria-required="true"
            ${experienceErrors.skillIds ? 'aria-invalid="true"' : ""}
            ${describedBy("skillIds") ? `aria-describedby="${describedBy("skillIds")}"` : ""}
          >
            <option value="">Select a supported skill</option>
            ${availableSkills
              .map(
                (skill) =>
                  `<option value="${escapeHtml(skill.id)}">${escapeHtml(skill.name)}</option>`,
              )
              .join("")}
          </select>
          <button class="text-button" type="button" data-add-experience-skill ${
            availableSkills.length === 0 ? "disabled" : ""
          }>Add skill</button>
        </div>
        ${
          experienceDraft.skillIds.length > 0
            ? `<ul class="skill-tags selected-experience-skills" aria-label="Selected skills">
                ${experienceDraft.skillIds
                  .map((skillId) => {
                    const skill = skills.find((candidate) => candidate.id === skillId);
                    return skill
                      ? `<li>
                          <span>${escapeHtml(skill.name)}</span>
                          <button
                            class="skill-remove-button"
                            type="button"
                            data-remove-experience-skill="${escapeHtml(skill.id)}"
                            aria-label="Remove ${escapeHtml(skill.name)} skill"
                          >×</button>
                        </li>`
                      : "";
                  })
                  .join("")}
              </ul>`
            : ""
        }
        ${renderError("skillIds")}
      </div>

      <div class="experience-form-actions">
        <button class="button button-secondary" type="submit" ${experienceStore.getState().isLoading || !experienceStore.getState().loaded || legacyExperienceImporting ? "disabled" : ""}>
          ${editingExperienceId ? "Save changes" : "Add project to list"}
        </button>
        ${
          editingExperienceId
            ? `<button class="text-button" type="button" data-cancel-experience-edit>Cancel edit</button>`
            : ""
        }
      </div>
    </form>
  `;
}

function renderLegacyExperienceReview(): string {
  const state = experienceStore.getState();
  const existing = new Set(state.experiences.map((experience) => experience.id));
  return `
    <section class="transcript-panel" aria-labelledby="legacy-experiences-title">
      <h2 id="legacy-experiences-title">Import previous browser experiences</h2>
      <p class="transcript-privacy">Demo data is shared. Do not import real personal information. Review each record before sending selected records to the demo database. The old browser data is not deleted.</p>
      <button class="text-button" type="button" data-review-legacy-experiences ${legacyExperienceImporting ? "disabled" : ""}>Review browser records</button>
      ${legacyExperienceMessage ? `<p role="status">${escapeHtml(legacyExperienceMessage)}</p>` : ""}
      ${legacyExperienceIssues.map((issue) => `<p role="status">${escapeHtml(issue)}</p>`).join("")}
      ${legacyExperiences ? `
        ${legacyExperiences.length ? `<ul class="selected-list">
          ${legacyExperiences.map((record, index) => {
            const alreadySaved = existing.has(record.id);
            return `<li class="selected-course"><div>
              ${alreadySaved ? "" : `<label><input type="checkbox" data-legacy-experience="${escapeHtml(record.id)}" data-focus-target="legacy-experience-${index}" ${selectedLegacyExperienceIds.has(record.id) ? "checked" : ""} ${legacyExperienceImporting ? "disabled" : ""} /> `}
              ${escapeHtml(record.input.title)} · ${escapeHtml(record.input.type)}${alreadySaved ? " — ID already in database" : "</label>"}
              <p>${escapeHtml(record.source)}</p>
              <p>${escapeHtml(record.input.description || "No description")}</p>
              <p>${escapeHtml(record.input.portfolioUrl || "No portfolio link")}</p>
              <p>Skills: ${record.input.skillIds.map((id) => escapeHtml(skillsById.get(id)?.name ?? id)).join(", ")}</p>
            </div></li>`;
          }).join("")}
        </ul>` : `<p>No compatible browser experiences were found.</p>`}
        <button class="button button-secondary" type="button" data-import-legacy-experiences ${legacyExperienceImporting || state.isLoading || !state.loaded || selectedLegacyExperienceIds.size === 0 ? "disabled" : ""}>${legacyExperienceImporting ? "Importing..." : "Import selected experiences"}</button>
        <button class="text-button" type="button" data-discard-legacy-experiences ${legacyExperienceImporting ? "disabled" : ""}>Discard review</button>
      ` : ""}
    </section>
  `;
}

function renderExperienceInventory(
  experienceState: ReturnType<typeof experienceStore.getState>,
): string {
  if (!experienceState.loaded) {
    return experienceState.isLoading
      ? `<p role="status">Loading experiences...</p>`
      : `<p role="status">Experiences are unavailable.</p><button class="text-button" type="button" data-reload-experiences>Reload experiences</button>`;
  }
  if (experienceState.experiences.length === 0) {
    return `<p class="mapped-empty">No projects or experiences added yet.</p>`;
  }

  return `
    <ul class="selected-list">
      ${experienceState.experiences
        .map(
          (experience) => `
            <li class="selected-course experience-card">
              <div class="selected-course-copy">
                <h3>${escapeHtml(experience.title)}</h3>
                <p>${escapeHtml(experience.type)} · <span class="self-reported-label">Self-reported</span></p>
                ${
                  experience.description
                    ? `<p class="experience-description">${escapeHtml(experience.description)}</p>`
                    : ""
                }
                ${
                  experience.portfolioUrl
                    ? `<p><a href="${escapeHtml(experience.portfolioUrl)}" target="_blank" rel="noopener noreferrer">Repository or portfolio</a></p>`
                    : ""
                }
                <ul class="skill-tags" aria-label="Skills for ${escapeHtml(experience.title)}">
                  ${experience.skillIds
                    .map((skillId) => {
                      const skill = skillsById.get(skillId);
                      return skill ? `<li>${escapeHtml(skill.name)}</li>` : "";
                    })
                    .join("")}
                </ul>
              </div>
              <div class="experience-item-actions">
                <button
                  class="text-button"
                  type="button"
                  data-edit-experience="${escapeHtml(experience.id)}"
                  aria-label="Edit ${escapeHtml(experience.title)}"
                  ${experienceState.isLoading || legacyExperienceImporting ? "disabled" : ""}
                >Edit</button>
                <button
                  class="text-button remove-button"
                  type="button"
                  data-remove-experience="${escapeHtml(experience.id)}"
                  aria-label="Remove ${escapeHtml(experience.title)}"
                  ${experienceState.isLoading || legacyExperienceImporting ? "disabled" : ""}
                >Remove</button>
              </div>
            </li>`,
        )
        .join("")}
    </ul>
  `;
}

function renderActivity(activity: ItineraryRecommendation, saved: boolean): string {
  const itinerary = itineraryStore.getState();
  const alreadySaved = itinerary.activities.some((item) => item.id === activity.id);
  const actionId = itineraryRecommendations.findIndex((item) => item.id === activity.id);
  const completed = itinerary.activities.find((item) => item.id === activity.id)?.completed ?? false;
  const index = itinerary.activities.findIndex((item) => item.id === activity.id);
  const next = itinerary.activities.find((item) => !item.completed);
  const course = courses.find((item) => activity.id === `course:${item.id}`);
  const skillNames = (course?.skillIds ?? [activity.skillId]).map((id) => skillsById.get(id)?.name ?? id).join(", ");
  return `<li class="itinerary-activity ${saved && completed ? "is-complete" : ""}">
    <div><h3>${escapeHtml(activity.title)}</h3>
      <p>${activityTypeLabels[activity.type]} · ${escapeHtml(skillNames)}</p>
      ${saved ? `<p class="activity-status">${completed ? "Complete" : "Incomplete"}</p>` : ""}
      ${saved && next?.id === activity.id ? `<p class="activity-status">Next activity</p>` : ""}
      ${activity.url ? `<a href="${escapeHtml(activity.url)}" target="_blank" rel="noreferrer">Open resource<span class="sr-only"> for ${escapeHtml(activity.title)}</span></a>` : "<p>No resource link available.</p>"}
    </div>
    ${saved && itinerary.activities.length > 1 ? `<div class="activity-order-controls">
      <button class="button button-secondary" type="button" data-move-activity="${escapeHtml(activity.id)}" data-direction="-1"
        data-focus-target="earlier-activity-${actionId}" aria-label="Move ${escapeHtml(activity.title)} earlier"
        ${itinerary.busy || legacyItineraryImporting || index === 0 ? "disabled" : ""}>Move earlier</button>
      <button class="button button-secondary" type="button" data-move-activity="${escapeHtml(activity.id)}" data-direction="1"
        data-focus-target="later-activity-${actionId}" aria-label="Move ${escapeHtml(activity.title)} later"
        ${itinerary.busy || legacyItineraryImporting || index === itinerary.activities.length - 1 ? "disabled" : ""}>Move later</button>
    </div>` : ""}
    ${saved ? `<button class="button button-secondary" type="button"
      data-complete-activity="${escapeHtml(activity.id)}" data-completed="${!completed}"
      data-focus-target="complete-activity-${actionId}"
      aria-label="Mark ${escapeHtml(activity.title)} ${completed ? "incomplete" : "complete"}"
      ${itinerary.busy || legacyItineraryImporting ? "disabled" : ""}>Mark ${completed ? "incomplete" : "complete"}</button>` : ""}
    <button class="button button-secondary" type="button"
      ${saved ? 'data-remove-activity' : 'data-save-activity'}="${escapeHtml(activity.id)}"
      data-focus-target="${saved ? 'remove' : 'save'}-activity-${actionId}"
      aria-label="${saved ? 'Remove' : 'Save'} ${escapeHtml(activity.title)}"
      ${itinerary.busy || legacyItineraryImporting || (!saved && (!itinerary.loaded || alreadySaved)) ? "disabled" : ""}>
      ${saved ? "Remove" : alreadySaved ? "Saved" : "Save to itinerary"}
    </button>
  </li>`;
}

function renderLegacyItineraryReview(): string {
  const state = itineraryStore.getState();
  const existing = new Set(state.activities.map((activity) => activity.id));
  return `<section class="transcript-panel" aria-labelledby="legacy-itinerary-title">
    <h2 id="legacy-itinerary-title">Import previous browser itinerary</h2>
    <p>Demo data is shared. Review and select activities before importing them to the demo database. Browser data is not deleted.</p>
    <button class="text-button" type="button" data-review-legacy-itinerary ${legacyItineraryImporting ? "disabled" : ""}>Review browser itinerary</button>
    ${legacyItineraryMessage ? `<p role="status">${escapeHtml(legacyItineraryMessage)}</p>` : ""}
    ${legacyItineraryIssues.map((issue) => `<p role="status">${escapeHtml(issue)}</p>`).join("")}
    ${legacyItinerary ? `
      ${legacyItinerary.length ? `<ul class="selected-list">${legacyItinerary.map((activity, index) => {
        const saved = existing.has(activity.id);
        const course = courses.find((item) => activity.id === `course:${item.id}`);
        const skillNames = (course?.skillIds ?? [activity.skillId]).map((id) => skillsById.get(id)?.name ?? id).join(", ");
        return `<li class="selected-course"><div>
          ${saved ? "" : `<label><input type="checkbox" data-legacy-activity="${escapeHtml(activity.id)}" data-focus-target="legacy-activity-${index}" ${selectedLegacyActivityIds.has(activity.id) ? "checked" : ""} ${legacyItineraryImporting ? "disabled" : ""} /> `}
          ${escapeHtml(activity.title)} · ${activityTypeLabels[activity.type]}${saved ? " — already saved" : "</label>"}
          <p>Skills: ${escapeHtml(skillNames)}</p>
          <p>${escapeHtml(activity.url || "No resource link")}</p>
        </div></li>`;
      }).join("")}</ul>` : "<p>No compatible browser activities were found.</p>"}
      <button class="button button-secondary" type="button" data-import-legacy-itinerary ${legacyItineraryImporting || state.busy || !state.loaded || !selectedLegacyActivityIds.size ? "disabled" : ""}>${legacyItineraryImporting ? "Importing..." : "Import selected activities"}</button>
      <button class="text-button" type="button" data-discard-legacy-itinerary ${legacyItineraryImporting ? "disabled" : ""}>Discard review</button>
    ` : ""}
  </section>`;
}

function render(focusTarget?: string): void {
  const session = demoSessionStore.getState();
  if (!session.signedIn) {
    root.innerHTML = `
      <main class="app-shell sign-in-shell" aria-labelledby="page-title">
        <header class="panel-heading">
          <div>
            <h1 id="page-title">Niner Skills Quest</h1>
            <p>Start a local demo session to explore the course and career-goal prototype.</p>
          </div>
          <span class="demo-badge">Local demo</span>
        </header>
        <section class="sign-in-card" aria-labelledby="sign-in-title">
          <h2 id="sign-in-title">Demo access</h2>
          <p>This prototype does not authenticate identities or protect personal data. Use sample information only.</p>
          <button class="button button-primary demo-sign-in" type="button">Start local demo</button>
          ${session.message ? `<p class="storage-message" role="alert">${escapeHtml(session.message)}</p>` : ""}
        </section>
      </main>
    `;
    root.querySelector<HTMLButtonElement>(".demo-sign-in")?.addEventListener("click", () => {
      demoSessionStore.startDemoSession();
    });
    return;
  }

  const activePage = getActivePage();
  const itinerary = itineraryStore.getState();
  const pageHeading = {
    dashboard: { title: "Your career itinerary", description: "Reopen the next steps you saved." },
    "career-goal": {
      title: "Choose your career goal",
      description: "Choose a direction to compare your recorded skills against.",
    },
    courses: {
      title: "Add what you already know",
      description: "Add completed courses and review their suggested skills.",
    },
    "skill-review": {
      title: "Review your skills",
      description: "Compare recorded skills with your career goal.",
    },
  }[activePage];
  const state = courseSelectionStore.getState();
  const careerGoal = careerGoalStore.getState();
  const experienceState = experienceStore.getState();
  const skillsReady = !state.isLoading && !state.persistenceMessage
    && experienceState.loaded && !experienceState.isLoading;
  const selectedIds = new Set(state.completedCourseIds);
  const availableCourses = courses.filter((course) => !selectedIds.has(course.id));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingCourses = availableCourses.filter((course) =>
    `${course.code} ${course.title}`.toLowerCase().includes(normalizedQuery),
  );
  const exactMatch = matchingCourses.find(
    (course) =>
      course.code.toLowerCase() === normalizedQuery ||
      course.title.toLowerCase() === normalizedQuery,
  );
  if (exactMatch) {
    draftCourseId = exactMatch.id;
  } else if (draftCourseId && !matchingCourses.some((course) => course.id === draftCourseId)) {
    draftCourseId = "";
  }

  const draftCourse = courses.find((course) => course.id === draftCourseId);
  const hasSearchResults = Boolean(
    normalizedQuery && !draftCourse && matchingCourses.length > 0,
  );
  const draftSkills =
    draftCourse?.skillIds
      .map((skillId) => skillsById.get(skillId))
      .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill)) ?? [];
  const targetSkills =
    careerGoal.selectedRoadmap?.skillIds
      .map((skillId) => skillsById.get(skillId))
      .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill)) ?? [];
  const recordedSkillIds = combineSkillIds(
    state.skills.map((skill) => skill.id),
    experienceState.skills.map((skill) => skill.id),
  );
  const skillComparison = compareTargetSkills(recordedSkillIds, careerGoal.targetProfile?.skillIds ?? null);
  const recentCourse = state.completedCourses.at(-1);
  const matchedSkills = skillComparison.matchedSkillIds.map((id) => skillsById.get(id)?.name ?? id);
  const unmatchedSkills = skillComparison.unmatchedTargetSkillIds.map((id) => ({
    id, name: skillsById.get(id)?.name ?? id,
  }));
  const nextTarget = unmatchedSkills.find((skill) => recommendationsForSkill(skill.id, state.completedCourseIds).length > 0);
  const readiness = calculateReadiness(
    recordedSkillIds,
    careerGoal.targetProfile?.skillIds ?? null,
  );
  recommendationStore.setMissingSkillIds(skillComparison.unmatchedTargetSkillIds);
  const recommendationState = recommendationStore.getState();
  const selectedMissingSkillId = recommendationState.selectedSkillId;
  const selectedRecommendations = selectedMissingSkillId
    ? recommendationsForSkill(selectedMissingSkillId, state.completedCourseIds) : [];
  const getSkillNames = (skillIds: string[]) =>
    skillIds.map((skillId) => skillsById.get(skillId)?.name ?? skillId);
  const careerGoalPrompt =
    !careerGoal.selectedRoadmapId && !careerGoal.selectedEmployerId
      ? "Choose a career roadmap and a Charlotte employer to set your goal."
      : !careerGoal.selectedRoadmapId
        ? "Choose a career roadmap to complete your goal."
        : !careerGoal.selectedEmployerId
          ? "Choose a Charlotte employer to complete your goal."
          : "";
  const searchHelp =
    courses.length === 0
      ? "No supported courses are available in this demo yet."
      : availableCourses.length === 0
        ? "You have added every supported demo course."
        : normalizedQuery && matchingCourses.length === 0
          ? "No matching courses. Try another code or name."
          : normalizedQuery && !draftCourse
            ? `${matchingCourses.length} matching course${matchingCourses.length === 1 ? "" : "s"}.`
            : "";
  const activeElement = document.activeElement;
  const activeFocusTarget =
    focusTarget ??
    (activeElement instanceof HTMLElement ? activeElement.dataset.focusTarget : undefined);
  const selectionStart =
    activeElement instanceof HTMLInputElement ? activeElement.selectionStart : null;
  const selectionEnd =
    activeElement instanceof HTMLInputElement ? activeElement.selectionEnd : null;

  root.innerHTML = `
    <main class="app-shell" aria-labelledby="page-title">
      <header class="panel-heading">
        <div>
          <h1 id="page-title">${pageHeading.title}</h1>
          <p>${
            activePage === "courses" && activeEntryTab === "experience"
              ? "Projects and experience count as practice, too."
              : pageHeading.description
          }</p>
        </div>
        <div class="session-controls">
          <span class="demo-badge">Local demo session</span>
          <button class="text-button sign-out-button" type="button">Sign out</button>
        </div>
      </header>

      <nav class="page-navigation" aria-label="Main navigation">
        <a href="#dashboard" data-focus-target="page-dashboard" ${activePage === "dashboard" ? 'aria-current="page"' : ""}>Dashboard</a>
        <a
          href="#career-goal"
          data-focus-target="page-career-goal"
          ${activePage === "career-goal" ? 'aria-current="page"' : ""}
        >
          Career goal
        </a>
        <a
          href="#courses"
          data-focus-target="page-courses"
          ${activePage === "courses" ? 'aria-current="page"' : ""}
        >
          Courses
        </a>
        <a
          href="#skill-review"
          data-focus-target="page-skill-review"
          ${activePage === "skill-review" ? 'aria-current="page"' : ""}
        >
          Skill review
        </a>
      </nav>

      <section
        class="career-goal feature-page"
        aria-labelledby="career-goal-title"
        ${activePage !== "career-goal" ? "hidden" : ""}
      >
        <div class="career-goal-heading">
          <h2 id="career-goal-title">Choose your career goal</h2>
          <p>Pick a roadmap and a Charlotte employer to define your target profile.</p>
        </div>
        <div class="goal-fields">
          <div class="field">
            <label for="career-roadmap">Career roadmap</label>
            <select
              id="career-roadmap"
              data-focus-target="career-roadmap"
              aria-describedby="career-goal-prompt"
            >
              <option value="">Select a roadmap</option>
              ${careerRoadmaps
                .map(
                  (roadmap) => `
                    <option
                      value="${escapeHtml(roadmap.id)}"
                      ${careerGoal.selectedRoadmapId === roadmap.id ? "selected" : ""}
                    >
                      ${escapeHtml(roadmap.name)}
                    </option>`,
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label for="career-employer">Charlotte employer</label>
            <select
              id="career-employer"
              data-focus-target="career-employer"
              aria-describedby="career-goal-prompt"
            >
              <option value="">Select an employer</option>
              ${employerProfiles
                .map(
                  (employer) => `
                    <option
                      value="${escapeHtml(employer.id)}"
                      ${careerGoal.selectedEmployerId === employer.id ? "selected" : ""}
                    >
                      ${escapeHtml(employer.name)}
                    </option>`,
                )
                .join("")}
            </select>
          </div>
        </div>
        ${
          careerGoalPrompt
            ? `<p id="career-goal-prompt" class="goal-prompt" role="status">${escapeHtml(careerGoalPrompt)}</p>`
            : `<p id="career-goal-prompt" class="sr-only" role="status">Career goal selected.</p>`
        }
        ${
          careerGoal.targetProfile && careerGoal.selectedRoadmap && careerGoal.selectedEmployer
            ? `<div class="goal-summary" aria-live="polite">
                <p class="goal-summary-label">Current goal</p>
                <h3>${escapeHtml(careerGoal.selectedRoadmap.name)} · ${escapeHtml(careerGoal.selectedEmployer.name)}</h3>
                <p class="goal-employer-details">
                  ${escapeHtml(careerGoal.selectedEmployer.industry)} · ${escapeHtml(careerGoal.selectedEmployer.location)}
                </p>
                <h4>Roadmap skill targets</h4>
                ${
                  targetSkills.length > 0
                    ? `<ul class="skill-tags goal-skill-tags" aria-label="Target skills for ${escapeHtml(careerGoal.selectedRoadmap.name)}">
                        ${targetSkills.map((skill) => `<li>${escapeHtml(skill.name)}</li>`).join("")}
                      </ul>`
                    : `<p class="goal-prompt">No target skills are currently mapped to this roadmap.</p>`
                }
              </div>`
            : ""
        }
        ${
          careerGoal.targetProfile
            ? `<p class="goal-status" aria-live="polite">${escapeHtml(getCareerGoalAnnouncementText(careerGoal))}</p>`
            : ""
        }
        <p class="goal-demo-note">
          Employer profiles and target skill mappings are illustrative local-demo data.
        </p>
      </section>

      <section
        class="course-workflow feature-page"
        aria-label="Add completed courses"
        ${activePage !== "courses" ? "hidden" : ""}
      >
      <nav class="entry-tabs" aria-label="Experience type">
        <button
          class="entry-tab ${activeEntryTab === "course" ? "is-active" : ""}"
          type="button"
          data-entry-tab="course"
          ${activeEntryTab === "course" ? 'aria-current="page"' : ""}
        >Course</button>
        <button
          class="entry-tab ${activeEntryTab === "experience" ? "is-active" : ""}"
          type="button"
          data-entry-tab="experience"
          ${activeEntryTab === "experience" ? 'aria-current="page"' : ""}
        >
          Project or experience
        </button>
      </nav>

      ${
        activeEntryTab === "course"
          ? `
      <form id="course-form" class="course-form">
        <div class="field search-field">
          <label for="course-search">Search by course code or name</label>
          <input
            id="course-search"
            data-focus-target="course-search"
            type="search"
            value="${escapeHtml(searchQuery)}"
            placeholder="Search supported courses"
            autocomplete="off"
            ${hasSearchResults ? 'aria-controls="course-search-results"' : ""}
            aria-describedby="course-search-help"
          />
          ${
            searchHelp
              ? `<p id="course-search-help" class="field-help">${escapeHtml(searchHelp)}</p>`
              : ""
          }
          ${
            hasSearchResults
              ? `<ul id="course-search-results" class="search-results" aria-label="Matching supported courses">
                  ${matchingCourses
                    .map(
                      (course) => `
                        <li>
                          <button
                            class="search-result"
                            type="button"
                            data-select-course="${escapeHtml(course.id)}"
                          >
                            <span class="search-result-code">${escapeHtml(course.code)}</span>
                            <span>${escapeHtml(course.title)}</span>
                          </button>
                        </li>`,
                    )
                    .join("")}
                </ul>`
              : ""
          }
        </div>

        ${
          draftCourse
            ? `<section class="course-preview" aria-label="Selected course">
                <h2>${escapeHtml(draftCourse.code)} — ${escapeHtml(draftCourse.title)}</h2>
                <p>UNC Charlotte · course label from your existing pathway</p>
                <span class="selected-tag">✓ Selected course</span>
              </section>`
            : ""
        }

        ${
          draftCourse
            ? `<section class="course-status" aria-labelledby="status-title">
                <h2 id="status-title">Course status</h2>
                <div class="status-tags">
                  <span class="status-tag is-completed">● Completed</span>
                  <span
                    class="status-tag is-unavailable"
                    aria-label="In progress status is outside this completed-course demo"
                    title="This feature only tracks completed courses."
                  >
                    ○ In progress
                  </span>
                </div>
              </section>`
            : ""
        }

        ${
          draftCourse
            ? `<section class="suggested-skills" aria-labelledby="suggested-title">
                <h2 id="suggested-title">Review suggested skills</h2>
                <p>Suggested skills are based on the course mapping, not verified mastery.</p>
                ${
                  draftSkills.length > 0
                    ? `<ul class="skill-tags" aria-label="Skills suggested by this course">
                        ${draftSkills.map((skill) => `<li>${escapeHtml(skill.name)}</li>`).join("")}
                      </ul>`
                    : `<p class="skill-empty">No mapped skills are available for this course yet.</p>`
                }
                <p class="skill-source-note">Mapped from the supported course catalog.</p>
              </section>`
            : ""
        }

        <button class="button button-secondary add-button" type="submit" ${
          draftCourse && !transcriptImporting ? "" : "disabled"
        }>
          Add course to list
        </button>
      </form>

      ${renderTranscriptReview()}

      <section class="added-items" aria-labelledby="added-title">
        <h2 id="added-title">Added items · ${state.completedCourses.length}</h2>
        ${
          state.completedCourses.length > 0
            ? `<ul class="selected-list">
                ${state.completedCourses
                  .map((course) => {
                    const courseSkills = course.skillIds
                      .map((skillId) => skillsById.get(skillId)?.name)
                      .filter((name): name is string => Boolean(name));
                    return `
                      <li class="selected-course">
                        <div class="selected-course-copy">
                          <h3>${escapeHtml(course.code)} — ${escapeHtml(course.title)}</h3>
                          <p>Completed${courseSkills.length > 0
                            ? ` · ${courseSkills.map(escapeHtml).join(", ")}`
                            : ""}</p>
                        </div>
                        <button
                          class="text-button remove-button"
                          type="button"
                          data-remove-course="${escapeHtml(course.id)}"
                          aria-label="Remove ${escapeHtml(course.code)} — ${escapeHtml(course.title)}"
                          ${transcriptImporting ? "disabled" : ""}
                        >
                          Remove
                        </button>
                      </li>`;
                  })
                  .join("")}
              </ul>
              <div class="added-skills" aria-labelledby="mapped-title">
                <h3 id="mapped-title">Mapped skills · ${state.skills.length}</h3>
                ${
                  state.skills.length > 0
                    ? `<ul class="skill-tags" aria-label="Mapped skills from completed courses">
                        ${state.skills.map((skill) => `<li>${escapeHtml(skill.name)}</li>`).join("")}
                      </ul>`
                    : `<p class="mapped-empty">No mapped skills are available for the selected courses.</p>`
                }
              </div>`
            : draftCourse
              ? ""
              : `<p class="mapped-empty">No courses selected yet. Add a supported course to see its mapped skills.</p>`
        }
      </section>
          `
          : `
      ${renderExperienceForm()}
      ${renderLegacyExperienceReview()}
      <section class="added-items" aria-labelledby="experience-added-title">
        <h2 id="experience-added-title">Added items · ${experienceState.experiences.length}</h2>
        ${renderExperienceInventory(experienceState)}
      </section>
      <p class="disclaimer">
        Your description and selected skills are self-reported. A portfolio link provides context, not automatic skill verification.
      </p>
          `
      }
      </section>

      <section
        class="skill-review-workflow feature-page"
        aria-label="Skill comparison and recommendations"
        ${activePage !== "skill-review" ? "hidden" : ""}
      >
      ${!skillsReady ? `<p role="status">Recorded skills cannot be compared until courses and experiences are loaded. ${!experienceState.loaded && !experienceState.isLoading ? `<button class="text-button" type="button" data-reload-experiences>Reload experiences</button>` : ""}</p>` : ""}
      <section class="skill-gap" aria-labelledby="skill-gap-title" aria-live="polite" ${skillsReady ? "" : "hidden"}>
        <h2 id="skill-gap-title">Compare your skills with your goal</h2>
        ${
          skillComparison.status === "missing-goal"
            ? `<p class="goal-prompt">Choose a career roadmap and employer to compare your recorded skills.</p>`
            : skillComparison.status === "empty-target"
              ? `<p class="goal-prompt">This career goal has no target skills to compare yet.</p>`
              : `
                <p class="skill-gap-note">
                  Course mappings and self-reported experience show possible exposure only. A target skill not recorded here does not mean you lack it.
                </p>
                <div class="skill-gap-group">
                  <h3>Matches · ${skillComparison.matchedSkillIds.length}</h3>
                  ${
                    skillComparison.matchedSkillIds.length > 0
                      ? `<ul class="skill-tags" aria-label="Target skills matched by recorded skills">
                          ${getSkillNames(skillComparison.matchedSkillIds).map((name) => `<li>${escapeHtml(name)}</li>`).join("")}
                        </ul>`
                      : `<p class="mapped-empty">No target skills match the currently recorded skills.</p>`
                  }
                </div>
                <div class="skill-gap-group">
                  <h3>Not recorded · ${skillComparison.unmatchedTargetSkillIds.length}</h3>
                  ${
                    skillComparison.unmatchedTargetSkillIds.length > 0
                      ? `<ul class="skill-tags goal-skill-tags" aria-label="Target skills not recorded">
                          ${getSkillNames(skillComparison.unmatchedTargetSkillIds).map((name) => `<li>${escapeHtml(name)}</li>`).join("")}
                        </ul>`
                      : `<p class="mapped-empty">Every target skill is represented in the current recorded skills.</p>`
                  }
                </div>
              `
        }
      </section>

      ${
        skillsReady && skillComparison.status === "ready" && recommendationState.availableSkillIds.length > 0
          ? `
            <section class="recommendations" aria-labelledby="recommendations-title">
              <h2 id="recommendations-title">Missing-skill recommendations</h2>
              <div class="field">
                <label for="recommendation-skill">Choose a missing skill</label>
                <select id="recommendation-skill" data-focus-target="recommendation-skill">
                  ${recommendationState.availableSkillIds
                    .map(
                      (skillId) => `
                        <option value="${escapeHtml(skillId)}" ${selectedMissingSkillId === skillId ? "selected" : ""}>
                          ${escapeHtml(skillsById.get(skillId)?.name ?? skillId)}
                        </option>`,
                    )
                    .join("")}
                </select>
              </div>
              ${
                selectedRecommendations.length
                  ? `
                    <p>Illustrative course and project suggestions. Check current catalog availability and prerequisites.</p>
                    <ul class="itinerary-list">
                      ${selectedRecommendations.map((activity) => renderActivity(activity, false)).join("")}
                    </ul>
                  `
                  : `<p class="mapped-empty">No course or resource is available for this selected skill.</p>`
              }
            </section>
          `
          : skillsReady && skillComparison.status === "ready"
            ? `
              <section class="recommendations" aria-labelledby="recommendations-title">
                <h2 id="recommendations-title">Missing-skill recommendations</h2>
                <p class="mapped-empty">No missing skills are available for recommendations right now.</p>
              </section>
            `
            : ""
      }
      </section>

      <section class="feature-page readiness-summary" aria-labelledby="readiness-title" ${activePage !== "dashboard" ? "hidden" : ""}>
        <h2 id="readiness-title">Career readiness · recorded skill coverage</h2>
        ${careerGoal.targetProfile ? `<p>Selected goal: ${escapeHtml(careerGoal.selectedRoadmap?.name ?? "")} · ${escapeHtml(careerGoal.selectedEmployer?.name ?? "")}</p>` : ""}
        ${state.isLoading || experienceState.isLoading ? `<p role="status">Loading recorded skills before calculating your score…</p>`
          : !experienceState.loaded ? `<p role="status">Readiness is unavailable because experiences could not be loaded. <button class="text-button" type="button" data-reload-experiences>Reload experiences</button></p>`
          : state.persistenceMessage ? `<p role="status">Readiness is unavailable because recorded courses could not be confirmed. Check that the API and database are running, then refresh.</p>`
          : readiness.status === "missing-goal" ? `<p>Choose a career roadmap and employer to see your readiness score. <a href="#career-goal">Choose your goal</a></p>`
          : readiness.status === "empty-target" ? `<p>This goal has no target skills yet. Choose another roadmap to see a readiness score. <a href="#career-goal">Change your goal</a></p>`
          : `<div aria-live="polite">
              <p class="readiness-score">${readiness.percent}%</p>
              <meter min="0" max="100" value="${readiness.percent}" aria-label="Recorded target-skill coverage">${readiness.percent}%</meter>
              <p>${readiness.matchedCount} of ${readiness.targetCount} distinct target skills matched.</p>
            </div>`}
        <p>Score = distinct matched target skills ÷ distinct target skills × 100, rounded to a whole percent. Repeated evidence counts once.</p>
        <p>This measures recorded skill coverage, not verified mastery or hiring probability. Self-reported itinerary completion does not increase this score.</p>
        ${skillsReady && skillComparison.status === "ready" ? `
          <div class="readiness-skill-columns">
            <section aria-labelledby="dashboard-matches-title">
              <h3 id="dashboard-matches-title">Recorded target skills</h3>
              ${matchedSkills.length ? `<ul>${matchedSkills.map((name) => `<li>${escapeHtml(name)}</li>`).join("")}</ul>` : "<p>None recorded yet.</p>"}
            </section>
            <section aria-labelledby="dashboard-unmatched-title">
              <h3 id="dashboard-unmatched-title">Target skills not recorded</h3>
              ${unmatchedSkills.length ? `<ul>${unmatchedSkills.map((skill) => `<li><a href="#skill-review" data-missing-skill="${escapeHtml(skill.id)}">${escapeHtml(skill.name)}</a></li>`).join("")}</ul>` : "<p>All target skills are represented.</p>"}
            </section>
          </div>
          <section aria-labelledby="pathway-title">
            <h3 id="pathway-title">Suggested pathway</h3>
            <div class="pathway-flow">
              <div class="pathway-node"><span>Most recent course</span><strong>${recentCourse ? escapeHtml(recentCourse.code) : "None yet"}</strong><small>${recentCourse ? escapeHtml(recentCourse.skillIds.map((id) => skillsById.get(id)?.name ?? id).join(", ")) : "No course-mapped skills"}</small></div>
              <img src="${coursePathArrow}" alt="" />
              ${nextTarget ? `<a class="pathway-node" href="#skill-review" data-missing-skill="${escapeHtml(nextTarget.id)}"><span>Next unrecorded target</span><strong>${escapeHtml(nextTarget.name)}</strong></a>` : `<div class="pathway-node"><span>No unrecorded target with suggestions</span></div>`}
              <img src="${readinessPathArrow}" alt="" />
              <div class="pathway-node"><span>Readiness validation unavailable</span></div>
            </div>
            <p>This is not a course prerequisite sequence or a readiness assessment.</p>
          </section>
        ` : ""}
        <button class="button button-secondary copy-skills-button" type="button" ${skillsReady ? "" : "disabled"}>Copy skills to clipboard</button>
        ${copySkillsMessage ? `<p role="status">${escapeHtml(copySkillsMessage)}</p>` : ""}
        <a href="#skill-review">Review matched and unmatched skills</a>
      </section>
      <section class="feature-page" aria-labelledby="itinerary-title" ${activePage !== "dashboard" ? "hidden" : ""}>
        <h2 id="itinerary-title">Saved activities · ${itinerary.activities.length}</h2>
        ${itinerary.loaded ? `<p class="itinerary-progress">${itinerary.completedCount} of ${itinerary.activities.length} activities complete</p>` : ""}
        <p>Completion is self-reported. It does not verify skill mastery or award a quest badge.</p>
        <p>Saved for the demo student in the database. This prototype uses a shared demo account.</p>
        ${itinerary.activities.length ? `<ul class="itinerary-list">${itinerary.activities.map((activity) => renderActivity(activity, true)).join("")}</ul>`
          : `<p>${itinerary.busy ? "Loading saved activities…" : itinerary.loaded ? "No saved activities yet. Choose a recommendation in Skill review to start your itinerary." : "Load your itinerary to see saved activities."}</p>`}
        <a href="#skill-review">Find recommendations</a>
        ${renderLegacyItineraryReview()}
      </section>
      <div class="itinerary-feedback">
        <p role="status" aria-live="polite">${escapeHtml(itinerary.message ?? "")}</p>
        ${itinerary.failed || !itinerary.loaded ? `<button class="button button-secondary reload-itinerary" data-focus-target="reload-itinerary" type="button" ${itinerary.busy || legacyItineraryImporting ? "disabled" : ""}>Reload itinerary</button>` : ""}
      </div>
      ${activePage !== "dashboard" ? `<button class="button button-primary save-button" type="button" ${state.isLoading || experienceState.isLoading || transcriptController || transcriptImporting || legacyExperienceImporting ? "disabled" : ""}>
        Save and continue →
      </button><p class="disclaimer">Add course or experience drafts to the list before continuing.</p>` : ""}

      <p class="disclaimer">
        Coursework suggests exposure, not verified mastery. Course availability and
        requirements must be checked in the official catalog.
      </p>
      ${[session.message, state.persistenceMessage, experienceState.persistenceMessage, careerGoal.persistenceMessage]
        .filter((message): message is string => message !== null)
        .map((message) => `<p class="storage-message" role="status">${escapeHtml(message)}</p>`)
        .join("")}
    </main>
  `;

  if (activeFocusTarget) {
    const nextFocus = root.querySelector<HTMLElement>(
      `[data-focus-target="${activeFocusTarget}"]`,
    );
    nextFocus?.focus();
    if (
      nextFocus instanceof HTMLInputElement &&
      ["text", "search", "url", "tel", "password"].includes(nextFocus.type) &&
      activeElement instanceof HTMLElement &&
      activeElement.dataset.focusTarget === activeFocusTarget &&
      selectionStart !== null &&
      selectionEnd !== null
    ) {
      nextFocus.setSelectionRange(selectionStart, selectionEnd);
    }
  }

  root.querySelectorAll<HTMLButtonElement>("[data-entry-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      const tab = button.dataset.entryTab;
      if (tab === "course" || tab === "experience") {
        if (tab !== "course") clearTranscript();
        activeEntryTab = tab;
        render();
      }
    });
  });

  root.querySelector<HTMLButtonElement>(".reload-itinerary")?.addEventListener("click", () => {
    void itineraryStore.load();
  });
  root.querySelector<HTMLButtonElement>("[data-review-legacy-itinerary]")?.addEventListener("click", () => {
    selectedLegacyActivityIds.clear();
    legacyItineraryMessage = "";
    try {
      const review = readLegacyItinerary(window.localStorage);
      legacyItinerary = review.candidates;
      legacyItineraryIssues = review.issues;
    } catch {
      legacyItinerary = null;
      legacyItineraryIssues = ["Browser storage is unavailable; the previous itinerary could not be reviewed."];
    }
    render();
  });
  root.querySelectorAll<HTMLInputElement>("[data-legacy-activity]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.legacyActivity;
      if (!id) return;
      if (input.checked) selectedLegacyActivityIds.add(id);
      else selectedLegacyActivityIds.delete(id);
      render(input.dataset.focusTarget);
    });
  });
  root.querySelector<HTMLButtonElement>("[data-discard-legacy-itinerary]")?.addEventListener("click", () => {
    legacyItinerary = null;
    legacyItineraryIssues = [];
    selectedLegacyActivityIds.clear();
    legacyItineraryMessage = "Browser itinerary review discarded; nothing was imported.";
    render();
  });
  root.querySelector<HTMLButtonElement>("[data-import-legacy-itinerary]")?.addEventListener("click", async () => {
    if (legacyItineraryImporting || !legacyItinerary || !selectedLegacyActivityIds.size) return;
    const selected = legacyItinerary.filter((activity) => selectedLegacyActivityIds.has(activity.id));
    legacyItineraryImporting = true;
    legacyItineraryMessage = "";
    render();
    let imported = 0;
    for (const activity of selected) {
      await itineraryStore.add(activity.id);
      if (itineraryStore.getState().failed || !itineraryStore.getState().activities.some((saved) => saved.id === activity.id)) {
        legacyItineraryMessage = `${imported} activity(s) imported before an error: ${itineraryStore.getState().message ?? "Save failed."} Review the remaining activities and retry.`;
        break;
      }
      selectedLegacyActivityIds.delete(activity.id);
      imported += 1;
    }
    legacyItineraryImporting = false;
    if (imported === selected.length) {
      legacyItinerary = null;
      legacyItineraryIssues = [];
      legacyItineraryMessage = `${imported} activity(s) imported. Browser records were not deleted.`;
    }
    render();
    announce(legacyItineraryMessage);
  });
  root.querySelectorAll<HTMLButtonElement>("[data-reload-experiences]").forEach((button) => {
    button.addEventListener("click", () => { void experienceStore.loadFromApi(); });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-complete-activity]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.completeActivity;
      if (!id) return;
      await itineraryStore.setCompleted(id, button.dataset.completed === "true");
      render(button.dataset.focusTarget);
      announce(itineraryStore.getState().message ?? "Itinerary updated.");
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-move-activity]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.moveActivity;
      if (!id) return;
      await itineraryStore.move(id, button.dataset.direction === "-1" ? -1 : 1);
      // The move button may now be disabled at a boundary; keep focus on this activity.
      render(`complete-activity-${itineraryRecommendations.findIndex((activity) => activity.id === id)}`);
      announce(itineraryStore.getState().message ?? "Itinerary updated.");
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-save-activity], [data-remove-activity]").forEach((button) => {
    button.addEventListener("click", async () => {
      const saveId = button.dataset.saveActivity;
      if (saveId) await itineraryStore.add(saveId);
      else if (button.dataset.removeActivity) await itineraryStore.remove(button.dataset.removeActivity);
      render(saveId ? "recommendation-skill" : "page-dashboard");
      announce(itineraryStore.getState().message ?? "Itinerary updated.");
    });
  });

  const searchInput = root.querySelector<HTMLInputElement>("#course-search");
  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    draftCourseId = "";
    render("course-search");
  });

  root.querySelector<HTMLInputElement>("#transcript-file")?.addEventListener("change", async (event) => {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement) || !input.files?.[0]) return;
    const file = input.files[0];
    clearTranscript();
    const controller = new AbortController();
    transcriptController = controller;
    render();
    try {
      const candidates = await parseTranscriptPdf(file, courses, controller.signal);
      if (transcriptController !== controller) return;
      transcriptCandidates = candidates;
      transcriptMessage = "Review the extracted courses before confirming.";
    } catch (error) {
      if (transcriptController !== controller) return;
      transcriptMessage = error instanceof Error ? error.message : "The PDF could not be read.";
    } finally {
      if (transcriptController === controller) {
        transcriptController = null;
        render("transcript-file");
      }
    }
  });

  root.querySelectorAll<HTMLInputElement>("[data-transcript-course]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.transcriptCourse;
      if (!id) return;
      if (input.checked) transcriptSelectedIds.add(id);
      else transcriptSelectedIds.delete(id);
      render(input.dataset.focusTarget);
    });
  });

  root.querySelector<HTMLButtonElement>("[data-discard-transcript]")?.addEventListener("click", () => {
    clearTranscript();
    render("transcript-file");
    announce("Transcript preview discarded.");
  });

  root.querySelector<HTMLButtonElement>("[data-confirm-transcript]")?.addEventListener("click", async () => {
    if (transcriptImporting || transcriptSelectedIds.size === 0) return;
    transcriptImporting = true;
    transcriptMessage = "";
    render();
    const result = await courseSelectionStore.addCourses([...transcriptSelectedIds]);
    transcriptImporting = false;
    for (const id of result.addedIds) transcriptSelectedIds.delete(id);
    if (result.error) {
      transcriptMessage = `${result.addedIds.length} course${result.addedIds.length === 1 ? "" : "s"} saved before an error: ${result.error} Review the remaining selections and retry.`;
    } else {
      clearTranscript();
      transcriptMessage = `${result.addedIds.length} course${result.addedIds.length === 1 ? "" : "s"} saved.`;
    }
    render("transcript-file");
    announce(transcriptMessage);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-select-course]").forEach((button) => {
    button.addEventListener("click", () => {
      const courseId = button.dataset.selectCourse;
      if (courseId) {
        draftCourseId = courseId;
        render("course-search");
      }
    });
  });

  root.querySelector<HTMLFormElement>("#course-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const course = courses.find((candidate) => candidate.id === draftCourseId);
    if (!course) {
      return;
    }

    searchQuery = "";
    draftCourseId = "";
    courseSelectionStore.addCourse(course.id);
    announce(`Added ${course.code} — ${course.title}.`);
  });

  const experienceTitle = root.querySelector<HTMLInputElement>("#experience-title");
  experienceTitle?.addEventListener("input", () => {
    experienceDraft.title = experienceTitle.value;
    clearExperienceFieldError("title", experienceTitle);
  });
  const experienceType = root.querySelector<HTMLSelectElement>("#experience-type");
  experienceType?.addEventListener("change", () => {
    experienceDraft.type = experienceType.value;
    clearExperienceFieldError("type", experienceType);
  });
  const experienceDescription = root.querySelector<HTMLTextAreaElement>(
    "#experience-description",
  );
  experienceDescription?.addEventListener("input", () => {
    experienceDraft.description = experienceDescription.value;
  });
  const experiencePortfolioUrl = root.querySelector<HTMLInputElement>(
    "#experience-portfolio-url",
  );
  experiencePortfolioUrl?.addEventListener("input", () => {
    experienceDraft.portfolioUrl = experiencePortfolioUrl.value;
    clearExperienceFieldError("portfolioUrl", experiencePortfolioUrl);
  });

  root.querySelector<HTMLButtonElement>("[data-add-experience-skill]")?.addEventListener(
    "click",
    () => {
      const select = root.querySelector<HTMLSelectElement>("#experience-skill-select");
      const skillId = select?.value;
      if (!select || !skillId || experienceDraft.skillIds.includes(skillId)) {
        return;
      }

      experienceDraft.skillIds = [...experienceDraft.skillIds, skillId];
      clearExperienceFieldError("skillIds", select);
      render("experience-skill-select");
    },
  );

  root.querySelectorAll<HTMLButtonElement>("[data-remove-experience-skill]").forEach((button) => {
    button.addEventListener("click", () => {
      const skillId = button.dataset.removeExperienceSkill;
      const select = root.querySelector<HTMLSelectElement>("#experience-skill-select");
      if (skillId) {
        experienceDraft.skillIds = experienceDraft.skillIds.filter((id) => id !== skillId);
        if (select) {
          clearExperienceFieldError("skillIds", select);
        }
        render("experience-skill-select");
      }
    });
  });

  root.querySelector<HTMLFormElement>("#experience-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    experienceErrors = validateExperience(experienceDraft);
    if (Object.keys(experienceErrors).length > 0) {
      const firstInvalidField: Record<keyof ExperienceValidationErrors, string> = {
        title: "experience-title",
        type: "experience-type",
        skillIds: "experience-skill-select",
        portfolioUrl: "experience-portfolio-url",
      };
      const firstInvalidKey = (
        ["title", "type", "skillIds", "portfolioUrl"] as const
      ).find((field) => experienceErrors[field]);
      render(firstInvalidKey ? firstInvalidField[firstInvalidKey] : "experience-title");
      return;
    }

    const experienceId = editingExperienceId;
    const title = experienceDraft.title.trim();
    const submittedExperience: ExperienceInput = {
      ...experienceDraft,
      skillIds: [...experienceDraft.skillIds],
    };
    draftExperienceId ??= crypto.randomUUID();
    const saved = experienceId
      ? await experienceStore.updateExperience(experienceId, submittedExperience)
      : await experienceStore.addExperience(submittedExperience, draftExperienceId);
    if (saved) {
      resetExperienceDraft();
      render("experience-title");
      announce(experienceId ? `Updated ${title}.` : `Added ${title} as a self-reported experience.`);
    } else {
      announce(experienceStore.getState().persistenceMessage ?? "The experience could not be saved.");
    }
  });

  root.querySelector<HTMLButtonElement>("[data-review-legacy-experiences]")?.addEventListener("click", () => {
    selectedLegacyExperienceIds.clear();
    legacyExperienceMessage = "";
    try {
      const review = readLegacyExperiences(window.localStorage);
      legacyExperiences = review.candidates;
      legacyExperienceIssues = review.issues;
    } catch {
      legacyExperiences = null;
      legacyExperienceIssues = ["Browser storage is unavailable; previous experiences could not be reviewed."];
    }
    render();
  });

  root.querySelectorAll<HTMLInputElement>("[data-legacy-experience]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.legacyExperience;
      if (!id) return;
      if (input.checked) selectedLegacyExperienceIds.add(id);
      else selectedLegacyExperienceIds.delete(id);
      render(input.dataset.focusTarget);
    });
  });

  root.querySelector<HTMLButtonElement>("[data-discard-legacy-experiences]")?.addEventListener("click", () => {
    legacyExperiences = null;
    legacyExperienceIssues = [];
    selectedLegacyExperienceIds.clear();
    legacyExperienceMessage = "Browser experience review discarded; nothing was imported.";
    render();
  });

  root.querySelector<HTMLButtonElement>("[data-import-legacy-experiences]")?.addEventListener("click", async () => {
    if (legacyExperienceImporting || !legacyExperiences || !selectedLegacyExperienceIds.size) return;
    const selected = legacyExperiences.filter((record) => selectedLegacyExperienceIds.has(record.id));
    legacyExperienceImporting = true;
    legacyExperienceMessage = "";
    render();
    let imported = 0;
    for (const record of selected) {
      if (!(await experienceStore.addExperience(record.input, record.id))) {
        legacyExperienceMessage = `${imported} experience(s) imported before an error: ${experienceStore.getState().persistenceMessage ?? "Save failed."} Review the remaining records and retry.`;
        break;
      }
      selectedLegacyExperienceIds.delete(record.id);
      imported += 1;
    }
    legacyExperienceImporting = false;
    if (imported === selected.length) {
      legacyExperiences = null;
      legacyExperienceIssues = [];
      legacyExperienceMessage = `${imported} experience(s) imported. Browser records were not deleted.`;
    }
    render();
    announce(legacyExperienceMessage);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-edit-experience]").forEach((button) => {
    button.addEventListener("click", () => {
      const experience = experienceStore
        .getState()
        .experiences.find((entry) => entry.id === button.dataset.editExperience);
      if (!experience) {
        return;
      }

      editingExperienceId = experience.id;
      activeEntryTab = "experience";
      experienceDraft = {
        title: experience.title,
        type: experience.type,
        description: experience.description,
        portfolioUrl: experience.portfolioUrl ?? "",
        skillIds: [...experience.skillIds],
      };
      experienceErrors = {};
      render("experience-title");
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-remove-experience]").forEach((button) => {
    button.addEventListener("click", async () => {
      const experienceId = button.dataset.removeExperience;
      const experience = experienceStore
        .getState()
        .experiences.find((entry) => entry.id === experienceId);
      if (!experienceId || !experience) {
        return;
      }

      if (await experienceStore.removeExperience(experienceId)) {
        if (editingExperienceId === experienceId) {
          resetExperienceDraft();
          render();
        }
        announce(`Removed ${experience.title}.`);
      } else {
        announce(experienceStore.getState().persistenceMessage ?? "The experience could not be removed.");
      }
    });
  });

  root.querySelector<HTMLButtonElement>("[data-cancel-experience-edit]")?.addEventListener(
    "click",
    () => {
      resetExperienceDraft();
      render("experience-title");
    },
  );

  root.querySelector<HTMLSelectElement>("#recommendation-skill")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (select instanceof HTMLSelectElement) {
      recommendationStore.setSelectedSkillId(select.value || null);
      render("recommendation-skill");
    }
  });

  root.querySelectorAll<HTMLAnchorElement>("[data-missing-skill]").forEach((link) => {
    link.addEventListener("click", () => {
      const skillId = link.dataset.missingSkill;
      if (skillId) recommendationStore.setSelectedSkillId(skillId);
    });
  });

  root.querySelector<HTMLButtonElement>(".copy-skills-button")?.addEventListener("click", async () => {
    const goal = careerGoal.selectedRoadmap && careerGoal.selectedEmployer
      ? `${careerGoal.selectedRoadmap.name} at ${careerGoal.selectedEmployer.name}` : "No career goal selected";
    const recorded = recordedSkillIds.map((id) => skillsById.get(id)?.name ?? id);
    const lines = [
      `Career goal: ${goal}`,
      `Recorded course and self-reported experience skills: ${recorded.join(", ") || "None recorded"}`,
      `Recorded target skills: ${skillComparison.status === "ready" ? matchedSkills.join(", ") || "None" : "Unavailable"}`,
      `Target skills not recorded: ${skillComparison.status === "ready" ? unmatchedSkills.map((skill) => skill.name).join(", ") || "None" : "Unavailable"}`,
    ];
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(lines.join("\n"));
      copySkillsMessage = "Career goal and recorded skills copied to the clipboard.";
    } catch (error) {
      copySkillsMessage = `Could not copy skills: ${error instanceof Error ? error.message : "Clipboard access failed."}`;
    }
    render();
    announce(copySkillsMessage);
  });

  root.querySelector<HTMLSelectElement>("#career-roadmap")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (select instanceof HTMLSelectElement) {
      careerGoalStore.selectRoadmap(select.value || null);
      const updatedGoal = careerGoalStore.getState();
      const selectedRoadmap = updatedGoal.selectedRoadmap?.name ?? "selected roadmap";
      const employerStatus = updatedGoal.selectedEmployer
        ? ` with ${updatedGoal.selectedEmployer.name} selected.`
        : ".";
      announce(`Career roadmap changed to ${selectedRoadmap}${employerStatus}`);
    }
  });

  root.querySelector<HTMLSelectElement>("#career-employer")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (select instanceof HTMLSelectElement) {
      careerGoalStore.selectEmployer(select.value || null);
      const updatedGoal = careerGoalStore.getState();
      const employerName = updatedGoal.selectedEmployer?.name ?? "selected employer";
      const roadmapStatus = updatedGoal.selectedRoadmap
        ? ` for ${updatedGoal.selectedRoadmap.name}.`
        : ".";
      announce(`Career employer changed to ${employerName}${roadmapStatus}`);
    }
  });

  root.querySelectorAll<HTMLButtonElement>("[data-remove-course]").forEach((button) => {
    button.addEventListener("click", () => {
      const courseId = button.dataset.removeCourse;
      const course = courses.find((candidate) => candidate.id === courseId);
      if (courseId) {
        courseSelectionStore.removeCourse(courseId);
        if (course) {
          announce(`Removed ${course.code} — ${course.title}.`);
        }
      }
    });
  });

  root.querySelector<HTMLButtonElement>(".save-button")?.addEventListener("click", () => {
    if (activePage === "courses" && transcriptCandidates) {
      transcriptMessage = "Confirm or discard the transcript review before continuing.";
      render();
      announce(transcriptMessage);
      return;
    }
    if (state.persistenceMessage || experienceState.persistenceMessage || careerGoal.persistenceMessage || !experienceState.loaded) {
      announce(careerGoal.persistenceMessage ?? getSaveAnnouncementText(state, careerGoal));
      return;
    }
    const nextPage: Record<Exclude<AppPage, "dashboard">, AppPage> = {
      "career-goal": "courses",
      courses: "skill-review",
      "skill-review": "dashboard",
    };
    if (activePage !== "dashboard") {
      announce(`Continuing to ${nextPage[activePage].replace("-", " ")}.`);
      window.location.hash = `#${nextPage[activePage]}`;
    }
  });

  root.querySelector<HTMLButtonElement>(".sign-out-button")?.addEventListener("click", () => {
    clearTranscript();
    legacyExperiences = null;
    legacyExperienceIssues = [];
    selectedLegacyExperienceIds.clear();
    legacyExperienceMessage = "";
    legacyItinerary = null;
    legacyItineraryIssues = [];
    selectedLegacyActivityIds.clear();
    legacyItineraryMessage = "";
    copySkillsMessage = "";
    demoSessionStore.signOut();
  });
}

itineraryStore.subscribe(() => render());
void itineraryStore.load();
courseSelectionStore.subscribe(() => render("course-search"));
experienceStore.subscribe(() => render());
careerGoalStore.subscribe(() => render());
demoSessionStore.subscribe(() => render());
window.addEventListener("hashchange", () => {
  if (getActivePage() !== "courses") clearTranscript();
  render();
});
render();
