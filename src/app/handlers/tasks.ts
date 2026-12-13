import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { FdeTask, RawRequirement } from '@/src/types/fde';
import { mapTaskTypeToCategory } from '@/src/utils/taskHelpers';

export function createTaskHandlers(deps: { setTasks: Dispatch<SetStateAction<FdeTask[]>>; setRequirements: Dispatch<SetStateAction<RawRequirement[]>>; tasksRef: MutableRefObject<FdeTask[]>; notify: (text: string) => void; }) {
  const updateTask = (taskId: string, patch: Partial<FdeTask>) => {
    deps.setTasks((prev) => prev.map((task) => {
      if (task.id !== taskId) return task;
      const next = { ...task, ...patch };
      if (next.taskType) {
        next.category = mapTaskTypeToCategory(
          next.taskType, next.status === 'blocked' || Boolean(next.isBottleneck),
        );
      }
      return next;
    }));
  };
  const deleteTask = (taskId: string) => { const target = deps.tasksRef.current.find((task) => task.id === taskId); deps.setTasks((prev) => prev.filter((task) => task.id !== taskId)); deps.setRequirements((prev) => prev.map((req) => req.plannedTaskIds?.includes(taskId) ? { ...req, plannedTaskIds: req.plannedTaskIds.filter((id) => id !== taskId) } : req)); deps.notify(target ? `已删除任务「${target.title}」` : '已删除任务'); };
  return { updateTask, deleteTask };
}
