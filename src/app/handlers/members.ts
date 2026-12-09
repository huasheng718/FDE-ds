import type { Dispatch, SetStateAction } from 'react';
import type { EmploymentStatus, FdeMember, MemberDossier, MemberProbationPlan } from '@/src/types/fde';

export function createMemberHandlers(deps: { setMembers: Dispatch<SetStateAction<FdeMember[]>>; setMemberDossiers: Dispatch<SetStateAction<MemberDossier[]>>; setProbationPlans: Dispatch<SetStateAction<MemberProbationPlan[]>>; membersRef: { current: FdeMember[] }; notify: (text: string) => void; }) {
  const updateDossierRank = (memberId: string, patch: Partial<Pick<MemberDossier, 'currentRank' | 'targetRank' | 'targetPromotionWindow' | 'specialtyDirection'>>) => { deps.setMemberDossiers((prev) => prev.map((item) => item.memberId === memberId ? { ...item, ...patch } : item)); deps.notify('已更新成员职级档案信息'); };
  const updateEmploymentStatus = (memberId: string, status: EmploymentStatus, resignedDate?: string) => { const target = deps.membersRef.current.find((item) => item.id === memberId); if (!target) return; const effectiveDate = status === 'resigned' ? resignedDate || new Date().toISOString().slice(0, 10) : undefined; deps.setMembers((prev) => prev.map((item) => item.id === memberId ? { ...item, employmentStatus: status, resignedDate: effectiveDate } : item)); if (status === 'resigned') deps.setProbationPlans((prev) => prev.map((plan) => plan.memberId === memberId ? { ...plan, enabled: false } : plan)); deps.notify(status === 'resigned' ? `已将「${target.name}」标记为离职并归档相关计划` : `已更新「${target.name}」在职状态`); };
  return { updateDossierRank, updateEmploymentStatus };
}
