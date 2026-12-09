import type { Dispatch, SetStateAction } from 'react';
import type { WorkGoal } from '@/src/types/fde';

export interface GoalHandlerDeps {
  setWorkGoals: Dispatch<SetStateAction<WorkGoal[]>>;
  notify: (text: string) => void;
}

export function applyGoalPatch(goal: WorkGoal, patch: Partial<WorkGoal>): WorkGoal {
  const next: WorkGoal = { ...goal, ...patch };
  if (patch.status === 'completed' && goal.status !== 'completed') {
    next.progressPct = 100;
    if (next.keyResults.length > 0) {
      next.keyResults = next.keyResults.map((kr) => ({ ...kr, done: true }));
    }
  } else if (patch.status && patch.status !== 'completed' && goal.status === 'completed') {
    if (next.keyResults.length > 0) {
      const doneCount = next.keyResults.filter((kr) => kr.done).length;
      next.progressPct = Math.round((doneCount / next.keyResults.length) * 100);
    } else if (patch.status === 'planned') {
      next.progressPct = 0;
    }
  }
  if (patch.progressPct !== undefined) {
    const clamped = Math.max(0, Math.min(100, Math.round(patch.progressPct)));
    next.progressPct = clamped;
    if (clamped === 100 && patch.status === undefined) {
      next.status = 'completed';
    } else if (clamped > 0 && clamped < 100 && next.status === 'completed') {
      next.status = 'in_progress';
    }
  }
  return next;
}

export function createGoalHandlers({ setWorkGoals, notify }: GoalHandlerDeps) {
  const addGoalsBatch = (newGoals: Array<Omit<WorkGoal, 'id'>>): void => {
    if (newGoals.length === 0) return;
    const baseTs = Date.now();
    const created: WorkGoal[] = newGoals.map((goal, idx) => ({ ...goal, id: `goal-${baseTs}-${idx}` }));
    setWorkGoals((prev) => [...prev, ...created]);
    notify(
      created.length === 1
        ? `已新增目标：「${created[0].title}」`
        : `已批量新增 ${created.length} 条工作目标`,
    );
  };

  const updateGoal = (goalId: string, patch: Partial<WorkGoal>): void => {
    setWorkGoals((prev) => prev.map((goal) => (goal.id === goalId ? applyGoalPatch(goal, patch) : goal)));
  };

  const bulkUpdateGoals = (goalIds: string[], patch: Partial<WorkGoal>): void => {
    if (goalIds.length === 0) return;
    const idSet = new Set(goalIds);
    setWorkGoals((prev) => prev.map((goal) => (idSet.has(goal.id) ? applyGoalPatch(goal, patch) : goal)));
    notify(`已批量更新 ${goalIds.length} 条目标`);
  };

  return { addGoalsBatch, updateGoal, bulkUpdateGoals };
}
