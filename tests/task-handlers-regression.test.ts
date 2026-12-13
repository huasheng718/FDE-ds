import { describe, expect, it } from 'vitest';
import { createTaskHandlers } from '../src/app/handlers/tasks';
import type { FdeTask } from '../src/types/fde';

function setup() {
  let tasks = [{ id: 'task-1', taskType: '调研', category: '现场部署', status: 'todo', isBottleneck: false }] as FdeTask[];
  const handlers = createTaskHandlers({
    setTasks: next => { tasks = typeof next === 'function' ? next(tasks) : next; },
    setRequirements: () => {},
    tasksRef: { current: tasks },
    notify: () => {},
  });
  return { handlers, result: () => tasks[0] };
}

describe('task update category regression', () => {
  it('recomputes category when task type changes', () => {
    const { handlers, result } = setup();
    handlers.updateTask('task-1', { taskType: 'coding' });
    expect(result().category).toBe('架构联调');
  });
  it('routes blocked work to troubleshooting', () => {
    const { handlers, result } = setup();
    handlers.updateTask('task-1', { status: 'blocked' });
    expect(result().category).toBe('故障排障');
  });
  it('restores category after the blocker is cleared', () => {
    const { handlers, result } = setup();
    handlers.updateTask('task-1', { status: 'blocked', isBottleneck: true });
    handlers.updateTask('task-1', { status: 'in_progress', isBottleneck: false });
    expect(result().category).toBe('现场部署');
  });
});
