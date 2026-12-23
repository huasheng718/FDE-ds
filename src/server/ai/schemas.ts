export interface RequirementAnalysis { summary: string; stakeholders: string[]; risks: string[]; acceptanceCriteria: string[]; estimatedHours: number; suggestedTasks: string[]; }

export function parseRequirementAnalysis(text: string): RequirementAnalysis {
  return { summary: text.trim(), stakeholders: [], risks: [], acceptanceCriteria: [], estimatedHours: 0, suggestedTasks: [] };
}
