import type { FdeMember, FdeTask, HealthStatus } from '../types/fde';

export interface MemberMetrics {
  member: FdeMember;
  assignedHours: number;
  loadPct: number;
  freeHours: number;
  status: HealthStatus;
  tasks: FdeTask[];
  bottleneckCount: number;
}

/** Group once instead of scanning the full task list for every member. */
export function computeMemberMetrics(members: FdeMember[], tasks: FdeTask[]): MemberMetrics[] {
  const grouped = new Map<string, FdeTask[]>();
  for (const task of tasks) {
    const bucket = grouped.get(task.assigneeId);
    if (bucket) bucket.push(task);
    else grouped.set(task.assigneeId, [task]);
  }
  return members.map(member => {
    const memberTasks = grouped.get(member.id) ?? [];
    const assignedHours = memberTasks.reduce((sum, task) => sum + task.hours, 0);
    const loadPct = Math.round((assignedHours / member.capacityHours) * 100);
    return {
      member, assignedHours, loadPct,
      freeHours: Math.max(0, member.capacityHours - assignedHours),
      status: loadPct > 100 ? 'critical' : loadPct >= 88 ? 'warning' : 'nominal',
      tasks: memberTasks,
      bottleneckCount: memberTasks.filter(task => task.isBottleneck).length,
    };
  });
}
