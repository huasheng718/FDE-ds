import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import type { SelectedEntity, VacantBpSlot } from '../../types/fde';
import type { MemberMetrics } from '../../utils/fdeMetrics';
import { BP_DORMANT_PIT_LAYOUT, type SceneLightingConfig } from './stageGeometry';

interface BpExpansionHudProps {
  vacantBpSlots: VacantBpSlot[];
  memberMetrics: MemberMetrics[];
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  ambientLight: SceneLightingConfig;
}

export const BpExpansionHud = React.memo(function BpExpansionHud({
  vacantBpSlots,
  memberMetrics,
  selected,
  onSelect,
  ambientLight,
}: BpExpansionHudProps) {
  const [expanded, setExpanded] = useState(true);
  const memberNameById = useMemo(
    () => new Map(memberMetrics.map((m) => [m.member.id, m.member.name])),
    [memberMetrics],
  );
  const coveredCount = vacantBpSlots.filter((s) => Boolean(s.coveredByMemberId)).length;
  const haltedCount = vacantBpSlots.length - coveredCount;

  return (
    <div
      className={`hidden xl:flex flex-col absolute bottom-3 left-3 z-20 w-[202px] rounded-xl border shadow-xs overflow-hidden transition-colors ${
        ambientLight.isDarkScene
          ? 'bg-slate-900/95 border-amber-500/35 text-slate-100'
          : 'bg-white/95 border-amber-200/90 text-slate-900'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="bp-expansion-hud"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className={`w-full flex items-center justify-between px-2.5 py-2 text-[11px] font-semibold border-b transition-colors cursor-pointer ${
          ambientLight.isDarkScene
            ? 'text-slate-100 border-slate-800 hover:bg-slate-800/80'
            : 'text-slate-900 border-slate-100 hover:bg-slate-50/80'
        }`}
      >
        <span className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
          <MapPin
            className={`w-3.5 h-3.5 shrink-0 ${
              ambientLight.isDarkScene ? 'text-amber-400' : 'text-amber-600'
            }`}
          />
          <span>BP 扩编工位</span>
          <span
            className={`font-mono-tabular ${
              ambientLight.isDarkScene ? 'text-amber-300' : 'text-amber-700'
            }`}
          >
            {vacantBpSlots.length}
          </span>
          <span
            className={`text-[10px] font-mono-tabular font-normal ${
              ambientLight.isDarkScene ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            · 缺{haltedCount}/管{coveredCount}
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-1 space-y-0.5 max-h-[min(246px,calc(32vh-24px))] overflow-y-auto">
          {vacantBpSlots.map((slot) => {
            const layout = BP_DORMANT_PIT_LAYOUT[slot.id];
            const isSelected =
              selected?.type === 'vacant-bp' && selected.slotId === slot.id;
            const coveredByName = slot.coveredByMemberId
              ? memberNameById.get(slot.coveredByMemberId)
              : undefined;
            const isCovered = Boolean(slot.coveredByMemberId);

            return (
              <button
                key={slot.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: 'vacant-bp', slotId: slot.id });
                }}
                title={`${slot.department}：${slot.priorityNote}`}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                  isSelected
                    ? ambientLight.isDarkScene
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-white'
                    : ambientLight.isDarkScene
                    ? 'text-slate-200 hover:bg-slate-800/75'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="truncate font-medium">
                  {layout?.shortLabel ?? slot.department}
                </span>
                <span
                  className={`shrink-0 font-mono-tabular text-[10px] font-medium ${
                    isSelected
                      ? ambientLight.isDarkScene
                        ? 'text-slate-900'
                        : 'text-amber-300'
                      : isCovered
                      ? ambientLight.isDarkScene
                        ? 'text-emerald-300'
                        : 'text-emerald-700'
                      : ambientLight.isDarkScene
                      ? 'text-amber-300'
                      : 'text-amber-700'
                  }`}
                >
                  {isCovered
                    ? coveredByName
                      ? `${coveredByName}兼`
                      : '兼管中'
                    : '停工中'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
