import type { Dispatch, SetStateAction } from 'react';
import type { RawRequirement } from '@/src/types/fde';
import type { NewRequirementPayload } from '@/src/components/RequirementsWorkbenchView';

export function createRequirementHandlers(deps: { setRequirements: Dispatch<SetStateAction<RawRequirement[]>>; notify: (text: string) => void; pushNotification: (payload: { title: string; description: string; category: 'requirement'; targetView: 'requirements' }) => void; }) {
  const addRequirement = (payload: NewRequirementPayload): RawRequirement => {
    const seq = Date.now(); const code = `REQ-2026-${String(seq).slice(-2)}`; const item: RawRequirement = { id: `req-${seq}`, code, ...payload, status: 'new', plannedGoalIds: [] };
    deps.setRequirements((prev) => [item, ...prev]); deps.notify(`已登记原始需求 ${code}：「${payload.title}」`); deps.pushNotification({ title: `新原始需求登记：${code}`, description: `${payload.requesterDept} · ${payload.requesterName} 提出「${payload.title}」。`, category: 'requirement', targetView: 'requirements' }); return item;
  };
  const updateRequirement = (id: string, patch: Partial<RawRequirement>) => deps.setRequirements((prev) => prev.map((item) => item.id === id ? { ...item, ...patch } : item));
  const deleteRequirement = (id: string) => { deps.setRequirements((prev) => prev.filter((item) => item.id !== id)); deps.notify('已移除该条原始需求记录'); };
  return { addRequirement, updateRequirement, deleteRequirement };
}
