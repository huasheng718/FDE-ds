import { describe, expect, it } from 'vitest';
import { computeMemberMetrics } from '../src/utils/fdeMetrics';
import type { FdeMember, FdeTask } from '../src/types/fde';

function original(members: FdeMember[], tasks: FdeTask[]) {
  return members.map(member => {
    const memberTasks = tasks.filter(task => task.assigneeId === member.id);
    const assignedHours = memberTasks.reduce((sum, task) => sum + task.hours, 0);
    const loadPct = Math.round(assignedHours / member.capacityHours * 100);
    return { member, assignedHours, loadPct, freeHours: Math.max(0, member.capacityHours - assignedHours),
      status: loadPct > 100 ? 'critical' : loadPct >= 88 ? 'warning' : 'nominal',
      tasks: memberTasks, bottleneckCount: memberTasks.filter(task => task.isBottleneck).length };
  });
}
describe('indexed member load preserves behavior', () => {
  it('matches original results, references, order and duplicate member IDs', () => {
    const members = [{ id: 'a', capacityHours: 40 }, { id: 'b', capacityHours: 8 }, { id: 'a', capacityHours: 20 }, { id: 'empty', capacityHours: 40 }] as FdeMember[];
    const tasks = Array.from({ length: 200 }, (_, index) => ({ id: String(index), assigneeId: ['a', 'b', 'orphan'][index % 3], hours: index % 7 + 1, isBottleneck: index % 5 === 0 })) as FdeTask[];
    expect(computeMemberMetrics(members, tasks)).toEqual(original(members, tasks));
    expect(computeMemberMetrics(members, tasks)[0].tasks[0]).toBe(tasks[0]);
  });
  it('preserves health thresholds', () => {
    const members = [0, 87, 88, 100, 101].map(hours => ({ id: String(hours), capacityHours: 100 })) as FdeMember[];
    const tasks = members.map(member => ({ assigneeId: member.id, hours: Number(member.id) })) as FdeTask[];
    expect(computeMemberMetrics(members, tasks).map(row => row.status)).toEqual(['nominal', 'nominal', 'warning', 'warning', 'critical']);
  });
});
