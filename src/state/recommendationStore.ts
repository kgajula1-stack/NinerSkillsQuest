import type { SkillRecommendation } from "../types";
import { recommendationsForSkill } from "../data/itineraryRecommendations";
import type { ItineraryRecommendation } from "../data/itineraryRecommendations";

export interface RecommendationState {
  availableSkillIds: string[];
  selectedSkillId: string | null;
}

export class RecommendationStore {
  private availableSkillIds: string[] = [];
  private selectedSkillId: string | null = null;
  private readonly recommendationsBySkillId: Map<string, SkillRecommendation>;

  constructor(recommendations: SkillRecommendation[] = [], private readonly activities?: ItineraryRecommendation[]) {
    this.recommendationsBySkillId = new Map(
      recommendations.map((recommendation) => [recommendation.skillId, recommendation]),
    );
  }

  setMissingSkillIds(skillIds: readonly string[]): void {
    const uniqueSkillIds = [
      ...new Set(skillIds.filter((skillId) => this.recommendationsBySkillId.has(skillId)
        || recommendationsForSkill(skillId, [], this.activities).length > 0)),
    ];
    this.availableSkillIds = uniqueSkillIds;

    if (!this.availableSkillIds.includes(this.selectedSkillId ?? "")) {
      this.selectedSkillId = this.availableSkillIds[0] ?? null;
    }
  }

  setSelectedSkillId(skillId: string | null): void {
    if (skillId === null) {
      this.selectedSkillId = null;
      return;
    }

    if (!this.availableSkillIds.includes(skillId)) {
      return;
    }

    this.selectedSkillId = skillId;
  }

  getState(): RecommendationState {
    return {
      availableSkillIds: [...this.availableSkillIds],
      selectedSkillId: this.selectedSkillId,
    };
  }

  getRecommendation(skillId: string): SkillRecommendation | null {
    return this.recommendationsBySkillId.get(skillId) ?? null;
  }
}
