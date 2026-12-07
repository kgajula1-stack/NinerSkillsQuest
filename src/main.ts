import type {
  CareerRoadmap,
  Course,
  EmployerProfile,
  Skill,
  SkillRecommendation,
} from "./types";
import { CareerGoalStore } from "./state/careerGoalStore";
import { CourseSelectionStore } from "./state/courseSelectionStore";
import { DemoSessionStore } from "./state/demoSessionStore";
import { compareTargetSkills } from "./data/skillGap";
import { RecommendationStore } from "./state/recommendationStore";
import { calculateReadinessScore } from "./data/readinessScore";
import { getRecordedSkillIds, getResumeSkillNames } from "./data/recordedSkills";
import { DemoProgressStore, type ItineraryActivity } from "./state/demoProgressStore";
import { DatabaseDemoStorage } from "./state/databaseDemoStorage";
import { projectQuests, questsById, questsBySkillId } from "./data/quests";
import "./style.css";

interface ApplicationCatalog {
  skills: Skill[];
  courses: Course[];
  careerRoadmaps: CareerRoadmap[];
  employerProfiles: EmployerProfile[];
  recommendations: SkillRecommendation[];
}

let courses: Course[] = [];
let careerRoadmaps: CareerRoadmap[] = [];
let employerProfiles: EmployerProfile[] = [];
let skillsById = new Map<string, Skill>();
let courseSelectionStore: CourseSelectionStore;
let careerGoalStore: CareerGoalStore;
let recommendationStore: RecommendationStore;
let demoProgressStore: DemoProgressStore;
let databaseProgressMessage: string | null = null;
const demoSessionStore = new DemoSessionStore();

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

type AppPage =
  | "dashboard"
  | "career-goal"
  | "courses"
  | "skill-review"
  | "itinerary"
  | "quests"
  | "quest-detail"
  | "profile"
  | "not-found";

function getCurrentRoute(): { page: AppPage; questId: string | null } {
  const path = window.location.hash.slice(1);
  const questMatch = path.match(/^quest\/([a-z0-9-]+)$/);
  if (questMatch) {
    return { page: "quest-detail", questId: questMatch[1] };
  }
  const validPages: AppPage[] = [
    "dashboard",
    "career-goal",
    "courses",
    "skill-review",
    "itinerary",
    "quests",
    "profile",
  ];
  const page = validPages.find((candidate) => candidate === path);
  return page
    ? { page, questId: null }
    : { page: path ? "not-found" : "dashboard", questId: null };
}

function getQuestProgress(questId: string) {
  return demoProgressStore.getState().quests[questId] ?? {
    completedTaskIds: [],
    evidenceUrl: null,
    awardedAt: null,
  };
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
  const courseMessage =
    courseState.persistenceMessage ??
    `${courseState.completedCourses.length} course${courseState.completedCourses.length === 1 ? "" : "s"} saved to the database.`;

  if (!careerGoal.selectedRoadmapId || !careerGoal.selectedEmployerId) {
    const goalPrompt = getCareerGoalAnnouncementText(careerGoal);
    return `${courseMessage} ${goalPrompt}`;
  }

  const goalMessage =
    careerGoal.persistenceMessage ??
    `Career goal selected: ${careerGoal.selectedRoadmap?.name ?? "Selected roadmap"} with ${careerGoal.selectedEmployer?.name ?? "Selected employer"}.`;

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

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString() : "Date unavailable";
}

function formatActivityCount(count: number): string {
  return `${count} ${count === 1 ? "activity" : "activities"}`;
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
          <p>This prototype does not authenticate identities or protect personal data. Progress is shared by everyone using this local demo. Use sample information only.</p>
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

  const route = getCurrentRoute();
  const activePage = route.page;
  const selectedQuest = route.questId ? questsById.get(route.questId) ?? null : null;
  const pageHeading = {
    dashboard: {
      title: "Your dashboard",
      description: "Review your recorded learning and choose a next step.",
    },
    "career-goal": {
      title: "Choose your career goal",
      description: "Choose a direction to compare your course skills against.",
    },
    courses: {
      title: "Add what you already know",
      description: "Add completed courses and review their suggested skills.",
    },
    "skill-review": {
      title: "Review your skills",
      description: "Compare course-mapped skills with your career goal.",
    },
    itinerary: {
      title: "Your career itinerary",
      description: "Prioritize and track the learning activities you saved.",
    },
    quests: {
      title: "Project quests",
      description: "Choose a hands-on project to build portfolio evidence.",
    },
    "quest-detail": {
      title: selectedQuest?.title ?? "Quest not found",
      description: selectedQuest?.objective ?? "Choose an available quest or return to your dashboard.",
    },
    profile: {
      title: "Your profile",
      description: "Review self-reported quest rewards and recorded skills.",
    },
    "not-found": {
      title: "Page unavailable",
      description: "This destination is not available in the local demo.",
    },
  }[activePage];
  const state = courseSelectionStore.getState();
  const careerGoal = careerGoalStore.getState();
  const progressState = demoProgressStore.getState();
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
  const recordedSkillIds = getRecordedSkillIds(
    state.skills.map((skill) => skill.id),
    demoProgressStore.getRewardedSkillIds(),
  );
  const skillComparison = compareTargetSkills(
    recordedSkillIds,
    careerGoal.targetProfile?.skillIds ?? null,
  );
  const readinessScore = calculateReadinessScore(
    recordedSkillIds,
    careerGoal.targetProfile?.skillIds ?? null,
  );
  recommendationStore.setMissingSkillIds(skillComparison.unmatchedTargetSkillIds);
  const recommendationState = recommendationStore.getState();
  const selectedMissingSkillId = recommendationState.selectedSkillId;
  const selectedRecommendation =
    selectedMissingSkillId !== null
      ? recommendationStore.getRecommendation(selectedMissingSkillId)
      : null;
  const getSkillNames = (skillIds: string[]) =>
    skillIds.map((skillId) => skillsById.get(skillId)?.name ?? skillId);
  const resumeSkillNames = getResumeSkillNames(
    recordedSkillIds,
    skillComparison.unmatchedTargetSkillIds,
    new Map([...skillsById].map(([skillId, skill]) => [skillId, skill.name])),
  );
  const selectedQuestProgress = selectedQuest ? getQuestProgress(selectedQuest.id) : null;
  const selectedQuestSkillName = selectedQuest
    ? skillsById.get(selectedQuest.skillId)?.name ?? selectedQuest.skillId
    : "";
  const questSkillMatchesGoal = Boolean(
    selectedQuest && careerGoal.targetProfile?.skillIds.includes(selectedQuest.skillId),
  );
  const awardedQuests = projectQuests.filter(
    (quest) => progressState.quests[quest.id]?.awardedAt,
  );
  const totalAwardedXp = awardedQuests.reduce((total, quest) => total + quest.xp, 0);
  const nextItineraryActivityId =
    progressState.itinerary.find((activity) => !activity.completed)?.id ?? null;
  const renderItineraryAction = (activity: ItineraryActivity) => `
    <button
      class="text-button itinerary-add-button"
      type="button"
      data-add-itinerary="${escapeHtml(activity.id)}"
      data-activity-title="${escapeHtml(activity.title)}"
      data-activity-kind="${activity.kind}"
      data-activity-skill="${escapeHtml(activity.skillId ?? "")}"
      data-activity-url="${escapeHtml(activity.url ?? "")}"
    >
      Add to itinerary
    </button>`;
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
          <p>${pageHeading.description}</p>
        </div>
        <div class="session-controls">
          <span class="demo-badge">Local demo session</span>
          <button class="text-button sign-out-button" type="button">Sign out</button>
        </div>
      </header>

      <nav class="page-navigation" aria-label="Main navigation">
        <a
          href="#dashboard"
          data-focus-target="page-dashboard"
          ${activePage === "dashboard" ? 'aria-current="page"' : ""}
        >
          Dashboard
        </a>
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
        <a
          href="#itinerary"
          data-focus-target="page-itinerary"
          ${activePage === "itinerary" ? 'aria-current="page"' : ""}
        >
          Itinerary
        </a>
        <a
          href="#quests"
          data-focus-target="page-quests"
          ${activePage === "quests" || activePage === "quest-detail" ? 'aria-current="page"' : ""}
        >
          Quests
        </a>
        <a
          href="#profile"
          data-focus-target="page-profile"
          ${activePage === "profile" ? 'aria-current="page"' : ""}
        >
          Profile
        </a>
      </nav>

      <section
        class="dashboard feature-page"
        aria-label="Career readiness dashboard"
        ${activePage !== "dashboard" ? "hidden" : ""}
      >
        <section class="dashboard-card readiness-card" aria-labelledby="readiness-title">
          <div class="section-heading-row">
            <div>
              <h2 id="readiness-title">Career readiness</h2>
              <p>
                ${careerGoal.targetProfile && careerGoal.selectedRoadmap
                  ? `Goal: ${escapeHtml(careerGoal.selectedRoadmap.name)}`
                  : "Set a career goal to calculate your recorded skill coverage."}
              </p>
            </div>
            ${readinessScore.percentage !== null
              ? `<strong class="readiness-value">${readinessScore.percentage}%</strong>`
              : ""}
          </div>
          ${
            readinessScore.status === "ready"
              ? `<progress
                  class="readiness-progress"
                  max="100"
                  value="${readinessScore.percentage ?? 0}"
                  aria-label="Recorded skill coverage"
                ></progress>
                <p class="field-help">
                  ${readinessScore.matchedSkillCount} of ${readinessScore.targetSkillCount} distinct target skills are recorded.
                  Score = matched target skills ÷ distinct target skills × 100, rounded to a whole percent.
                </p>`
              : `<p class="goal-prompt">
                  ${readinessScore.status === "missing-goal"
                    ? "Choose a roadmap and employer before a readiness score can be shown."
                    : "This roadmap has no target skills, so a readiness score is unavailable."}
                </p>`
          }
          <p class="skill-gap-note">
            Recorded coursework and completed, evidence-submitted quests count as progress. These records are self-reported and do not verify mastery or predict hiring outcomes.
          </p>
          <a class="text-link" href="#skill-review">Review recorded and target skills</a>
        </section>
        <div class="dashboard-actions">
          <a class="dashboard-card dashboard-action" href="#itinerary">
            <h2>Career itinerary</h2>
            <p>${formatActivityCount(progressState.itinerary.length)} saved · ${progressState.itinerary.filter((activity) => activity.completed).length} complete</p>
            <span>Open itinerary →</span>
          </a>
          <a class="dashboard-card dashboard-action" href="#quests">
            <h2>Project quests</h2>
            <p>${projectQuests.filter((quest) => progressState.quests[quest.id]?.awardedAt).length} of ${projectQuests.length} rewards earned</p>
            <span>Explore quests →</span>
          </a>
        </div>
        <a class="text-link" href="#profile">View profile and resume-ready skills</a>
      </section>

      <section
        class="empty-state feature-page"
        aria-labelledby="unavailable-title"
        ${activePage !== "not-found" ? "hidden" : ""}
      >
        <h2 id="unavailable-title">This destination is unavailable</h2>
        <p>Your saved demo progress has not been changed.</p>
        <a class="text-link" href="#dashboard">Return to dashboard</a>
        <a class="text-link" href="#quests">Browse available quests</a>
      </section>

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
                ${careerGoal.selectedRoadmap.sourceUrl
                  ? `<p><a href="${escapeHtml(careerGoal.selectedRoadmap.sourceUrl)}" target="_blank" rel="noopener noreferrer">Explore the source roadmap on roadmap.sh</a></p>`
                  : ""}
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
        <button class="entry-tab is-active" type="button" aria-current="page">Course</button>
        <button
          class="entry-tab"
          type="button"
          disabled
          aria-label="Project or experience entry is not included in this demo"
        >
          Project or experience
        </button>
      </nav>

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
          draftCourse ? "" : "disabled"
        }>
          Add course to list
        </button>
      </form>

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
                        ${renderItineraryAction({
                          id: `course:${course.id}`,
                          title: `${course.code} — ${course.title}`,
                          kind: "course",
                          skillId: course.skillIds[0] ?? null,
                          url: null,
                          completed: false,
                        })}
                        <button
                          class="text-button remove-button"
                          type="button"
                          data-remove-course="${escapeHtml(course.id)}"
                          aria-label="Remove ${escapeHtml(course.code)} — ${escapeHtml(course.title)}"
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
      </section>

      <section
        class="skill-review-workflow feature-page"
        aria-label="Skill comparison and recommendations"
        ${activePage !== "skill-review" ? "hidden" : ""}
      >
      <section class="skill-gap" aria-labelledby="skill-gap-title" aria-live="polite">
        <h2 id="skill-gap-title">Compare your skills with your goal</h2>
        ${
          skillComparison.status === "missing-goal"
            ? `<p class="goal-prompt">Choose a career roadmap and employer to see how recorded course skills compare.</p>`
            : skillComparison.status === "empty-target"
              ? `<p class="goal-prompt">This career goal has no target skills to compare yet.</p>`
              : `
                <p class="skill-gap-note">
                  Course mappings show possible exposure only. Completed quests count as self-reported progress only; a target skill not recorded here does not mean you lack it.
                </p>
                <div class="skill-gap-group">
                  <h3>Matches · ${skillComparison.matchedSkillIds.length}</h3>
                  ${
                    skillComparison.matchedSkillIds.length > 0
                      ? `                      <ul class="skill-tags" aria-label="Target skills matched by recorded learning">
                          ${getSkillNames(skillComparison.matchedSkillIds).map((name) => `<li>${escapeHtml(name)}</li>`).join("")}
                        </ul>`
                      : `<p class="mapped-empty">No target skills match the currently recorded learning.</p>`
                  }
                </div>
                <div class="skill-gap-group">
                  <h3>Not yet recorded · ${skillComparison.unmatchedTargetSkillIds.length}</h3>
                  ${
                    skillComparison.unmatchedTargetSkillIds.length > 0
                      ? `<ul class="skill-tags goal-skill-tags" aria-label="Target skills not yet recorded">
                          ${skillComparison.unmatchedTargetSkillIds.map((skillId) => {
                            const quest = questsBySkillId.get(skillId);
                            const skillName = skillsById.get(skillId)?.name ?? skillId;
                            return `<li>
                              ${quest
                                ? `<button
                                    class="skill-quest-link"
                                    type="button"
                                    data-open-quest="${escapeHtml(quest.id)}"
                                    aria-label="Open ${escapeHtml(quest.title)} for ${escapeHtml(skillName)}"
                                  >
                                    ${escapeHtml(skillName)} · Open project quest
                                  </button>`
                                : `${escapeHtml(skillName)} · No curated quest is available; review the learning recommendations.`}
                            </li>`;
                          }).join("")}
                        </ul>`
                      : `<p class="mapped-empty">Every target skill is represented in the current recorded learning.</p>`
                  }
                </div>
              `
        }
      </section>

      ${
        skillComparison.status === "ready" && recommendationState.availableSkillIds.length > 0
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
                selectedRecommendation
                  ? `
                    <div class="recommendation-panel">
                      <div class="recommendation-group">
                        <h3>UNC Charlotte course suggestions</h3>
                        ${
                          selectedRecommendation.electives.length > 0
                            ? `<ul class="skill-tags">
                                ${selectedRecommendation.electives
                                  .map(
                                    (course) => `
                                      <li>
                                        <a href="${escapeHtml(course.url)}" target="_blank" rel="noreferrer">${escapeHtml(course.code)} — ${escapeHtml(course.title)}</a>
                                        ${renderItineraryAction({
                                          id: `elective:${course.url}`,
                                          title: `${course.code} — ${course.title}`,
                                          kind: "course",
                                          skillId: selectedMissingSkillId,
                                          url: course.url,
                                          completed: false,
                                        })}
                                      </li>`,
                                  )
                                  .join("")}
                              </ul>`
                            : `<p class="mapped-empty">No UNC Charlotte course suggestions are available for this skill yet.</p>`
                        }
                      </div>
                      <div class="recommendation-group">
                        <h3>Practice resources</h3>
                        ${
                          selectedRecommendation.resources.length > 0
                            ? `<ul class="skill-tags goal-skill-tags">
                                ${selectedRecommendation.resources
                                  .map(
                                    (resource) => `
                                      <li>
                                        <a href="${escapeHtml(resource.url)}" target="_blank" rel="noreferrer">${escapeHtml(resource.title)}</a>
                                        ${renderItineraryAction({
                                          id: `resource:${resource.url}`,
                                          title: resource.title,
                                          kind: "resource",
                                          skillId: selectedMissingSkillId,
                                          url: resource.url,
                                          completed: false,
                                        })}
                                      </li>`,
                                  )
                                  .join("")}
                              </ul>`
                            : `<p class="mapped-empty">No practice resources are available for this selected skill yet.</p>`
                        }
                      </div>
                    </div>
                  `
                  : `<p class="mapped-empty">No course or resource is available for this selected skill.</p>`
              }
            </section>
          `
          : skillComparison.status === "ready"
            ? `
              <section class="recommendations" aria-labelledby="recommendations-title">
                <h2 id="recommendations-title">Missing-skill recommendations</h2>
                <p class="mapped-empty">No missing skills are available for recommendations right now.</p>
              </section>
            `
            : ""
      }
      </section>

      <section
        class="itinerary-workflow feature-page"
        aria-labelledby="itinerary-title"
        ${activePage !== "itinerary" ? "hidden" : ""}
      >
        <div>
          <h2 id="itinerary-title">Saved learning activities</h2>
          <p>
            ${progressState.itinerary.filter((activity) => activity.completed).length}
            of ${formatActivityCount(progressState.itinerary.length)} complete.
            Marking an activity complete is self-reported and does not award a verified quest badge.
          </p>
        </div>
        ${
          progressState.itinerary.length > 0
            ? `<ol class="itinerary-list">
                ${progressState.itinerary.map((activity, index) => `
                  <li class="itinerary-item ${activity.completed ? "is-complete" : ""}">
                    <div class="itinerary-item-copy">
                      ${activity.id === nextItineraryActivityId ? '<span class="next-activity-label">Next activity</span>' : ""}
                      <h3>${escapeHtml(activity.title)}</h3>
                      <p>
                        ${activity.kind === "course" ? "Course" : activity.kind === "project" ? "Project" : "Practice resource"}
                        · ${activity.skillId
                          ? escapeHtml(skillsById.get(activity.skillId)?.name ?? activity.skillId)
                          : "No associated skill recorded"}
                        · ${activity.completed ? "Complete" : "Incomplete"}
                      </p>
                      ${activity.url
                        ? `<a href="${escapeHtml(activity.url)}" target="_blank" rel="noreferrer">Open learning resource</a>`
                        : ""}
                    </div>
                    <div class="itinerary-controls">
                      <button
                        class="text-button"
                        type="button"
                        data-focus-target="move-${escapeHtml(activity.id)}"
                        data-move-activity="${escapeHtml(activity.id)}"
                        data-direction="-1"
                        aria-label="Move ${escapeHtml(activity.title)} earlier"
                        ${index === 0 ? "disabled" : ""}
                      >Move earlier</button>
                      <button
                        class="text-button"
                        type="button"
                        data-focus-target="move-${escapeHtml(activity.id)}"
                        data-move-activity="${escapeHtml(activity.id)}"
                        data-direction="1"
                        aria-label="Move ${escapeHtml(activity.title)} later"
                        ${index === progressState.itinerary.length - 1 ? "disabled" : ""}
                      >Move later</button>
                      <button
                        class="button button-secondary"
                        type="button"
                        data-focus-target="toggle-${escapeHtml(activity.id)}"
                        data-toggle-activity="${escapeHtml(activity.id)}"
                        data-completed="${!activity.completed}"
                        aria-label="${activity.completed ? "Mark incomplete" : "Mark complete"}: ${escapeHtml(activity.title)}"
                      >${activity.completed ? "Mark incomplete" : "Mark complete"}</button>
                      <button
                        class="text-button"
                        type="button"
                        data-remove-activity="${escapeHtml(activity.id)}"
                        aria-label="Remove ${escapeHtml(activity.title)} from itinerary"
                      >Remove</button>
                    </div>
                  </li>`).join("")}
              </ol>`
            : `<div class="empty-state">
                <p>No activities saved yet. Add a course, elective, practice resource, or quest project to build a plan.</p>
                <a class="text-link" href="#skill-review">Find learning recommendations</a>
              </div>`
        }
      </section>

      <section
        class="quests-workflow feature-page"
        aria-labelledby="quests-title"
        ${activePage !== "quests" ? "hidden" : ""}
      >
        <p class="skill-gap-note">
          Quests are curated demo projects. Opening one does not complete it or award XP.
          Completion records are self-reported and are not verified assessments.
        </p>
        <ul class="quest-list">
          ${projectQuests.map((quest) => {
            const progress = progressState.quests[quest.id] ?? {
              completedTaskIds: [],
              evidenceUrl: null,
              awardedAt: null,
            };
            const skillName = skillsById.get(quest.skillId)?.name ?? quest.skillId;
            return `<li class="quest-card">
              <div>
                <p class="quest-skill">${escapeHtml(skillName)}</p>
                <h2><a href="#quest/${escapeHtml(quest.id)}">${escapeHtml(quest.title)}</a></h2>
                <p>${escapeHtml(quest.objective)}</p>
                <p>${progress.awardedAt ? "Reward earned · self-reported" : `${progress.completedTaskIds.length} of ${quest.tasks.length} tasks complete`}</p>
              </div>
              <div class="quest-card-actions">
                <a class="button button-secondary" href="#quest/${escapeHtml(quest.id)}">Open quest</a>
                ${renderItineraryAction({
                  id: `quest:${quest.id}`,
                  title: quest.title,
                  kind: "project",
                  skillId: quest.skillId,
                  url: null,
                  completed: false,
                })}
              </div>
            </li>`;
          }).join("")}
        </ul>
      </section>

      <section
        class="quest-detail-workflow feature-page"
        aria-labelledby="quest-detail-title"
        ${activePage !== "quest-detail" ? "hidden" : ""}
      >
        ${
          selectedQuest && selectedQuestProgress
            ? `<nav class="breadcrumbs" aria-label="Breadcrumb">
                <a href="#dashboard">Dashboard</a>
                <span aria-hidden="true">›</span>
                <a href="#quests">Project quests</a>
                <span aria-hidden="true">›</span>
                <span aria-current="page">${escapeHtml(selectedQuest.title)}</span>
              </nav>
              <section class="quest-detail-card">
                <p class="quest-skill">${escapeHtml(selectedQuestSkillName)}</p>
                <h2 id="quest-detail-title">${escapeHtml(selectedQuest.title)}</h2>
                <p>${escapeHtml(selectedQuest.objective)}</p>
                <p><strong>Deliverable:</strong> ${escapeHtml(selectedQuest.deliverable)}</p>
                <p>
                  ${
                    careerGoal.selectedRoadmap
                      ? questSkillMatchesGoal
                        ? `This quest develops ${escapeHtml(selectedQuestSkillName)}, a target skill in your ${escapeHtml(careerGoal.selectedRoadmap.name)} goal.`
                        : `${escapeHtml(selectedQuestSkillName)} is not currently a target skill in your ${escapeHtml(careerGoal.selectedRoadmap.name)} goal.`
                      : "Choose a career goal to see how this quest relates to its target skills."
                  }
                </p>
                <p class="quest-reward-summary">
                  Reward: ${selectedQuest.xp} XP and the ${escapeHtml(selectedQuest.badgeName)} badge.
                  Complete every task and submit a GitHub repository link. Rewards are self-reported and not verified.
                </p>
                <section aria-labelledby="quest-tasks-title">
                  <h3 id="quest-tasks-title">Quest tasks · ${selectedQuestProgress.completedTaskIds.length} of ${selectedQuest.tasks.length} complete</h3>
                  <ul class="quest-task-list">
                    ${selectedQuest.tasks.map((task) => `
                      <li>
                        <label>
                          <input
                            type="checkbox"
                            data-quest-task="${escapeHtml(task.id)}"
                            data-focus-target="quest-task-${escapeHtml(task.id)}"
                            ${selectedQuestProgress.completedTaskIds.includes(task.id) ? "checked" : ""}
                            ${selectedQuestProgress.awardedAt ? "disabled" : ""}
                          />
                          <span>${escapeHtml(task.label)}</span>
                        </label>
                      </li>`).join("")}
                  </ul>
                </section>
                <section aria-labelledby="quest-resources-title">
                  <h3 id="quest-resources-title">Resources</h3>
                  <ul class="quest-resource-list">
                    ${selectedQuest.resources.map((resource) => `
                      <li>
                        <a href="${escapeHtml(resource.url)}" target="_blank" rel="noreferrer">${escapeHtml(resource.title)}</a>
                        ${renderItineraryAction({
                          id: `resource:${resource.url}`,
                          title: resource.title,
                          kind: "resource",
                          skillId: selectedQuest.skillId,
                          url: resource.url,
                          completed: false,
                        })}
                      </li>`).join("")}
                  </ul>
                </section>
                ${selectedQuestProgress.completedTaskIds.length === selectedQuest.tasks.length && !selectedQuestProgress.evidenceUrl
                  ? `<p class="goal-prompt" role="status">All tasks are complete. Submit the required GitHub project link to continue; the link will remain unverified.</p>`
                  : ""}
                <form id="quest-evidence-form" class="quest-evidence-form">
                  <div class="field">
                    <label for="quest-evidence">GitHub project URL</label>
                    <input
                      id="quest-evidence"
                      type="url"
                      name="evidenceUrl"
                      placeholder="https://github.com/owner/repository"
                      value="${escapeHtml(selectedQuestProgress.evidenceUrl ?? "")}"
                      ${selectedQuestProgress.awardedAt ? "disabled" : ""}
                      aria-describedby="quest-evidence-help"
                    />
                    <p id="quest-evidence-help" class="field-help">Only an HTTPS github.com owner/repository URL is accepted. A valid link is submitted, not verified evidence of skill.</p>
                  </div>
                  <button
                    class="button button-secondary"
                    type="submit"
                    data-focus-target="quest-evidence-submit"
                    ${selectedQuestProgress.awardedAt ? "disabled" : ""}
                  >${selectedQuestProgress.evidenceUrl ? "Replace evidence link" : "Submit evidence"}</button>
                  ${selectedQuestProgress.evidenceUrl
                    ? `<p class="verification-status">Submitted · Unverified · <a href="${escapeHtml(selectedQuestProgress.evidenceUrl)}" target="_blank" rel="noreferrer">Open submitted repository</a></p>`
                    : `<p class="verification-status">No project evidence submitted.</p>`}
                </form>
                <button class="button button-primary" type="button" data-focus-target="quest-award" data-award-quest="${escapeHtml(selectedQuest.id)}">
                  ${selectedQuestProgress.awardedAt
                    ? "Reward recorded"
                    : `Claim ${selectedQuest.xp} XP and badge`}
                </button>
                ${
                  selectedQuestProgress.awardedAt
                    ? `<p class="verification-status">Reward recorded ${formatDate(selectedQuestProgress.awardedAt)} · Self-reported · Unverified</p>`
                    : `<p class="field-help">The reward stays unavailable until all tasks are checked and evidence is submitted.</p>`
                }
                ${renderItineraryAction({
                  id: `quest:${selectedQuest.id}`,
                  title: selectedQuest.title,
                  kind: "project",
                  skillId: selectedQuest.skillId,
                  url: null,
                  completed: false,
                })}
              </section>`
            : `<div class="empty-state">
                <h2 id="quest-detail-title">Quest not found</h2>
                <p>This destination is unavailable. Your saved progress remains unchanged.</p>
                <a class="text-link" href="#quests">Return to available quests</a>
              </div>`
        }
      </section>

      <section
        class="profile-workflow feature-page"
        aria-labelledby="profile-title"
        ${activePage !== "profile" ? "hidden" : ""}
      >
        <section class="profile-summary" aria-labelledby="profile-title">
          <h2 id="profile-title">Quest rewards</h2>
          <p class="profile-xp">${totalAwardedXp} XP</p>
          <p>${awardedQuests.length} badge${awardedQuests.length === 1 ? "" : "s"} earned · self-reported and unverified</p>
          ${
            awardedQuests.length > 0
              ? `<ul class="badge-list">
                  ${awardedQuests.map((quest) => {
                    const progress = progressState.quests[quest.id];
                    return `<li class="badge-card">
                      <div>
                        <h3>${escapeHtml(quest.badgeName)}</h3>
                        <p>${escapeHtml(quest.title)} · ${quest.xp} XP</p>
                        <p>Completed ${formatDate(progress.awardedAt)} · Self-reported · Unverified</p>
                        ${progress.evidenceUrl
                          ? `<a href="${escapeHtml(progress.evidenceUrl)}" target="_blank" rel="noreferrer">View submitted evidence</a>`
                          : ""}
                      </div>
                    </li>`;
                  }).join("")}
                </ul>`
              : `<div class="empty-state">
                  <p>No quest badges yet. Complete a quest's tasks and submit a GitHub project link to record your first self-reported badge.</p>
                  <a class="text-link" href="#quests">Explore project quests</a>
                </div>`
          }
        </section>
        <section class="profile-skill-progress" aria-labelledby="profile-skills-title">
          <h2 id="profile-skills-title">Recorded skill progress</h2>
          ${
            readinessScore.status === "ready"
              ? `<p>${readinessScore.matchedSkillCount} of ${readinessScore.targetSkillCount} distinct goal skills are represented in course mappings or completed quests with submitted evidence.</p>
                <ul class="skill-tags" aria-label="Recorded goal skills">
                  ${getSkillNames(skillComparison.matchedSkillIds).map((name) => `<li>${escapeHtml(name)}</li>`).join("")}
                </ul>`
              : `<p class="goal-prompt">Choose a goal with target skills to see recorded progress.</p>`
          }
          <p class="field-help">This inventory rule records course mappings and quests only after every task and evidence submission is complete. It does not verify mastery. This shared demo does not isolate student accounts.</p>
        </section>
        <section class="resume-export" aria-labelledby="resume-export-title">
          <h2 id="resume-export-title">Resume-ready recorded skills</h2>
          ${
            resumeSkillNames.length > 0
              ? `<p>Only recorded skills are included. Target skills without a recorded course mapping or completed quest are excluded.</p>
                <label class="sr-only" for="resume-skill-text">Selectable resume-ready skills</label>
                <textarea id="resume-skill-text" rows="5" readonly>${escapeHtml(resumeSkillNames.join("\n"))}</textarea>
                <button class="button button-primary" type="button" data-copy-resume>Copy recorded skills</button>
                <p class="field-help">If clipboard access is unavailable, select the text above and copy it manually.</p>`
              : `<p class="empty-state">No recorded skills to export yet. Add completed courses or complete a project quest first.</p>`
          }
          <p class="storage-message" role="status" data-copy-message></p>
        </section>
      </section>

      ${
        activePage === "career-goal" || activePage === "courses"
          ? `<button class="button button-primary save-button" type="button">Save and continue →</button>`
          : ""
      }

      <p class="disclaimer">
        Coursework suggests exposure, not verified mastery. Course availability and
        requirements must be checked in the official catalog.
      </p>
      ${[session.message, state.persistenceMessage, careerGoal.persistenceMessage, progressState.persistenceMessage, databaseProgressMessage, databaseProgressMessage ? null : progressState.feedbackMessage]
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
      selectionStart !== null &&
      selectionEnd !== null
    ) {
      nextFocus.setSelectionRange(selectionStart, selectionEnd);
    }
  }

  const searchInput = root.querySelector<HTMLInputElement>("#course-search");
  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    draftCourseId = "";
    render("course-search");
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

  root.querySelector<HTMLSelectElement>("#recommendation-skill")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (select instanceof HTMLSelectElement) {
      recommendationStore.setSelectedSkillId(select.value || null);
      render("recommendation-skill");
    }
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

  root.querySelectorAll<HTMLButtonElement>("[data-add-itinerary]").forEach((button) => {
    button.addEventListener("click", () => {
      const { activityKind, addItinerary, activityTitle, activitySkill, activityUrl } = button.dataset;
      if (
        !addItinerary ||
        !activityTitle ||
        (activityKind !== "course" && activityKind !== "project" && activityKind !== "resource")
      ) {
        return;
      }
      demoProgressStore.addActivity({
        id: addItinerary,
        title: activityTitle,
        kind: activityKind,
        skillId: activitySkill || null,
        url: activityUrl || null,
        completed: false,
      });
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-move-activity]").forEach((button) => {
    button.addEventListener("click", () => {
      const activityId = button.dataset.moveActivity;
      const direction = button.dataset.direction;
      if (activityId && (direction === "-1" || direction === "1")) {
        demoProgressStore.moveActivity(activityId, direction === "-1" ? -1 : 1);
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-toggle-activity]").forEach((button) => {
    button.addEventListener("click", () => {
      const activityId = button.dataset.toggleActivity;
      if (activityId) {
        demoProgressStore.setActivityCompleted(
          activityId,
          button.dataset.completed === "true",
        );
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-remove-activity]").forEach((button) => {
    button.addEventListener("click", () => {
      const activityId = button.dataset.removeActivity;
      if (activityId) demoProgressStore.removeActivity(activityId);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-open-quest]").forEach((button) => {
    button.addEventListener("click", () => {
      const questId = button.dataset.openQuest;
      if (questId && questsById.has(questId)) {
        window.location.hash = `quest/${questId}`;
      }
    });
  });

  root.querySelectorAll<HTMLInputElement>("[data-quest-task]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const taskId = checkbox.dataset.questTask;
      if (selectedQuest && taskId) {
        demoProgressStore.toggleQuestTask(selectedQuest.id, taskId);
      }
    });
  });

  root.querySelector<HTMLFormElement>("#quest-evidence-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = root.querySelector<HTMLInputElement>("#quest-evidence");
    if (selectedQuest && input) {
      demoProgressStore.submitEvidence(selectedQuest.id, input.value);
    }
  });

  root.querySelector<HTMLButtonElement>("[data-award-quest]")?.addEventListener("click", () => {
    if (selectedQuest) demoProgressStore.awardQuest(selectedQuest.id);
  });

  root.querySelector<HTMLButtonElement>("[data-copy-resume]")?.addEventListener("click", async () => {
    const textArea = root.querySelector<HTMLTextAreaElement>("#resume-skill-text");
    const message = root.querySelector<HTMLElement>("[data-copy-message]");
    if (!textArea || !message) return;
    if (!textArea.value.trim()) {
      message.textContent = "There are no recorded skills to copy.";
      return;
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(textArea.value);
      message.textContent = "Recorded skills copied to the clipboard.";
    } catch {
      message.textContent =
        "Clipboard access is unavailable. The text is selected below; copy it manually.";
      textArea.focus();
      textArea.select();
    }
  });

  root.querySelector<HTMLButtonElement>(".save-button")?.addEventListener("click", () => {
    announce(getSaveAnnouncementText(state, careerGoal));
  });

  root.querySelector<HTMLButtonElement>(".sign-out-button")?.addEventListener("click", () => {
    demoSessionStore.signOut();
  });
}

function initializeApplication(catalog: ApplicationCatalog, storage: DatabaseDemoStorage): void {
  courses = catalog.courses;
  careerRoadmaps = catalog.careerRoadmaps;
  employerProfiles = catalog.employerProfiles;
  skillsById = new Map(catalog.skills.map((skill) => [skill.id, skill]));
  courseSelectionStore = new CourseSelectionStore(undefined, courses, catalog.skills);
  careerGoalStore = new CareerGoalStore(
    storage,
    careerRoadmaps,
    employerProfiles,
  );
  recommendationStore = new RecommendationStore(catalog.recommendations);
  demoProgressStore = new DemoProgressStore(storage, projectQuests);

  courseSelectionStore.subscribe(() => render("course-search"));
  careerGoalStore.subscribe(() => render());
  demoProgressStore.subscribe(() => render());
  demoSessionStore.subscribe(() => render());
  window.addEventListener("hashchange", () => render());
  render();
}

async function loadApplication(): Promise<void> {
  root.innerHTML = `
    <main class="app-shell" aria-labelledby="page-title">
      <h1 id="page-title">Niner Skills Quest</h1>
      <p role="status">Loading application data from the database...</p>
    </main>
  `;

  try {
    const [response, progressResponse] = await Promise.all([
      fetch("/api/catalog"),
      fetch("/api/demo-progress"),
    ]);
    if (!response.ok) {
      throw new Error("The application data could not be loaded from the database.");
    }
    if (!progressResponse.ok) {
      const body: unknown = await progressResponse.json();
      throw new Error(body && typeof body === "object" && "error" in body &&
        typeof body.error === "string" ? body.error : "Demo progress could not be loaded.");
    }

    const catalog = (await response.json()) as ApplicationCatalog;
    const rows = await progressResponse.json();
    if (!Array.isArray(rows)) throw new Error("Saved demo progress is invalid.");
    const storage = new DatabaseDemoStorage(rows, (message) => {
      databaseProgressMessage = message;
      queueMicrotask(() => render());
    });
    initializeApplication(catalog, storage);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The application data could not be loaded from the database.";
    root.innerHTML = `
      <main class="app-shell" aria-labelledby="page-title">
        <h1 id="page-title">Niner Skills Quest</h1>
        <p role="alert">${escapeHtml(message)}</p>
        <button class="button button-primary" type="button" data-retry-load>
          Try again
        </button>
      </main>
    `;
    root.querySelector<HTMLButtonElement>("[data-retry-load]")?.addEventListener("click", () => {
      void loadApplication();
    });
  }
}

void loadApplication();
