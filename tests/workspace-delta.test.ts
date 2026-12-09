import { describe, expect, it } from 'vitest';
import { computeWorkspaceDelta } from '@/src/app/hooks/useWorkspacePersistence';
import type { WorkspaceCollections } from '@/src/server/db';

const empty = { projects: [], members: [], aiAgents: [], tasks: [], dailyReports: [], vacantBpSlots: [], knowledgeLayers: [], dispatchLogs: [], workGoals: [], okrNodes: [], probationPlans: [], requirements: [], issues: [], performanceRecords: [], memberDossiers: [], notifications: [] } as unknown as WorkspaceCollections;

describe('computeWorkspaceDelta', () => {
  it('detects changed collections only', () => { const next = { ...empty, tasks: [{}] } as unknown as WorkspaceCollections; expect(Object.keys(computeWorkspaceDelta(next, empty, 'lead'))).toEqual(['tasks']); });
  it('restricts bp_viewer to notifications', () => { const next = { ...empty, tasks: [{}], notifications: [{}] } as unknown as WorkspaceCollections; expect(Object.keys(computeWorkspaceDelta(next, empty, 'bp_viewer'))).toEqual(['notifications']); });
});
