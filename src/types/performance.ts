export type PerformanceEvaluatorRole = 'self' | 'manager' | 'business';

export type PerformanceReviewStatus =
  | 'draft'
  | 'in_review'
  | 'calibrated'
  | 'finalized';

export interface PerformanceDimensionScores {
  values: number;
  goalAttainment: number;
  contribution: number;
  bonus: number;
}

export interface PerformancePartyReview {
  submitted: boolean;
  evaluatorName: string;
  updatedAt?: string;
  scores: PerformanceDimensionScores;
  comment: string;
}

export interface MonthlyPerformanceRecord {
  id: string;
  month: string;
  memberId: string;
  status: PerformanceReviewStatus;
  self: PerformancePartyReview;
  manager: PerformancePartyReview;
  business: PerformancePartyReview;
  calibrationNote?: string;
}

