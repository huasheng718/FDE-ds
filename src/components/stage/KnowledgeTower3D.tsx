import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Building2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  CrystalShipment,
  KnowledgeLayerId,
  KnowledgeTowerLayer,
  SelectedEntity,
  SpatialEvent,
} from '../../types/fde';
import { evaluateKnowledgeLayerMaintenance } from '../../utils/fdeMetrics';
import { ExtrudedBox } from './ExtrudedPrimitives';
import { SceneLightingConfig, TOWER_CENTER } from './stageGeometry';

export type TowerScanMode = 'sweeping' | 'locked' | 'idle';

export interface TowerScanSnapshot {
  cycle: number;
  mode: TowerScanMode;
  sweepFloor: number;
}

export class TowerScanStore {
  private snapshot: TowerScanSnapshot = {
    cycle: 1,
    mode: 'sweeping',
    sweepFloor: 1,
  };
  private listeners = new Set<() => void>();

  getSnapshot = (): TowerScanSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setSnapshot(next: TowerScanSnapshot) {
    this.snapshot = next;
    for (const l of this.listeners) l();
  }
}

export function useTowerScanDriver(
  store: TowerScanStore,
  stageRootRef: React.RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyModeAttr = (mode: TowerScanMode) => {
      stageRootRef.current?.setAttribute('data-tower-scan', mode);
    };

    if (prefersReducedMotion) {
      store.setSnapshot({ cycle: 1, mode: 'locked', sweepFloor: 0 });
      applyModeAttr('locked');
      return;
    }

    let cycleCounter = 1;
    const activeTimeouts: number[] = [];
    const clearStepTimers = () => {
      while (activeTimeouts.length > 0) {
        const tid = activeTimeouts.pop();
        if (tid !== undefined) window.clearTimeout(tid);
      }
    };

    const runScanWave = () => {
      if (document.hidden) return;
      clearStepTimers();
      cycleCounter += 1;
      const cycle = cycleCounter;
      store.setSnapshot({ cycle, mode: 'sweeping', sweepFloor: 1 });
      applyModeAttr('sweeping');

      for (let f = 2; f <= 10; f++) {
        activeTimeouts.push(
          window.setTimeout(() => {
            store.setSnapshot({ cycle, mode: 'sweeping', sweepFloor: f });
          }, (f - 1) * 240),
        );
      }

      activeTimeouts.push(
        window.setTimeout(() => {
          store.setSnapshot({ cycle, mode: 'locked', sweepFloor: 0 });
          applyModeAttr('locked');
        }, 2600),
      );

      activeTimeouts.push(
        window.setTimeout(() => {
          store.setSnapshot({ cycle, mode: 'idle', sweepFloor: 0 });
          applyModeAttr('idle');
        }, 7800),
      );
    };

    runScanWave();
    const cycleTimer = window.setInterval(runScanWave, 9400);

    return () => {
      clearStepTimers();
      window.clearInterval(cycleTimer);
    };
  }, [store, stageRootRef]);
}

interface KnowledgeTowerHudProps {
  store: TowerScanStore;
  knowledgeLayers: KnowledgeTowerLayer[];
  selected: SelectedEntity;
  hoveredLayerId: KnowledgeLayerId | null;
  onHoverLayer: (layerId: KnowledgeLayerId | null) => void;
  onSelect: (entity: SelectedEntity) => void;
  ambientLight: SceneLightingConfig;
  totalTowerItems: number;
  maintenanceLayerCount: number;
}

export const KnowledgeTowerHud = React.memo(function KnowledgeTowerHud({
  store,
  knowledgeLayers,
  selected,
  hoveredLayerId,
  onHoverLayer,
  onSelect,
  ambientLight,
  totalTowerItems,
  maintenanceLayerCount,
}: KnowledgeTowerHudProps) {
  const [expanded, setExpanded] = useState(true);
  const scan = useSyncExternalStore(store.subscribe, store.getSnapshot);

  return (
    <div
      className={`hidden sm:flex flex-col absolute top-3 left-3 z-20 w-[202px] rounded-xl border shadow-xs overflow-hidden transition-colors ${
        ambientLight.isDarkScene
          ? 'bg-slate-900/95 border-cyan-500/35 text-slate-100'
          : 'bg-white/95 border-cyan-200/90 text-slate-900'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="knowledge-tower-hud"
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
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <Building2
            className={`w-3.5 h-3.5 shrink-0 ${
              ambientLight.isDarkScene ? 'text-cyan-400' : 'text-cyan-700'
            }`}
          />
          <span>知识巨塔</span>
          <span
            className={`font-mono-tabular ${
              ambientLight.isDarkScene ? 'text-cyan-300' : 'text-cyan-700'
            }`}
          >
            {totalTowerItems}
          </span>
          {scan.mode === 'sweeping' ? (
            <span
              className={`text-[10px] font-mono-tabular ${
                ambientLight.isDarkScene ? 'text-cyan-300' : 'text-cyan-700'
              }`}
            >
              · 扫描
            </span>
          ) : scan.mode === 'locked' && maintenanceLayerCount > 0 ? (
            <span
              className={`text-[10px] font-mono-tabular ${
                ambientLight.isDarkScene ? 'text-amber-300' : 'text-amber-700'
              }`}
            >
              · 维护 {maintenanceLayerCount}
            </span>
          ) : null}
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-1 space-y-0.5 max-h-[min(264px,calc(32vh-24px))] overflow-y-auto">
          {[...knowledgeLayers].reverse().map((layer) => {
            const isFloorSelected =
              selected?.type === 'knowledge-tower' && selected.layerId === layer.id;
            const isFloorHovered = hoveredLayerId === layer.id;
            const maint = evaluateKnowledgeLayerMaintenance(layer);
            const isSweptRow =
              scan.mode === 'sweeping' && scan.sweepFloor === layer.floorNumber;
            const isMaintHighlighted =
              scan.mode === 'locked' && maint.needsMaintenance;
            return (
              <button
                key={layer.id}
                type="button"
                data-entity-type="knowledge-tower"
                data-entity-id={layer.id}
                data-maintenance={maint.kind ?? 'normal'}
                data-scan-active={isSweptRow || isMaintHighlighted ? 'true' : 'false'}
                onMouseEnter={() => onHoverLayer(layer.id)}
                onMouseLeave={() => onHoverLayer(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: 'knowledge-tower', layerId: layer.id });
                }}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                  isFloorSelected
                    ? ambientLight.isDarkScene
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 text-white'
                    : isSweptRow
                    ? ambientLight.isDarkScene
                      ? 'bg-cyan-950/85 text-cyan-200 ring-1 ring-cyan-400/75'
                      : 'bg-cyan-50 text-cyan-950 ring-1 ring-cyan-500/70'
                    : isMaintHighlighted
                    ? maint.isLowStorage && !maint.isHighAccess
                      ? ambientLight.isDarkScene
                        ? 'bg-amber-950/75 text-amber-200 ring-1 ring-amber-400/70'
                        : 'bg-amber-50 text-amber-950 ring-1 ring-amber-400/80'
                      : ambientLight.isDarkScene
                      ? 'bg-cyan-950/70 text-cyan-200 ring-1 ring-cyan-400/70'
                      : 'bg-sky-50 text-sky-950 ring-1 ring-cyan-500/75'
                    : isFloorHovered
                    ? ambientLight.isDarkScene
                      ? 'bg-slate-800 text-cyan-200'
                      : 'bg-cyan-50 text-cyan-950'
                    : ambientLight.isDarkScene
                    ? 'text-slate-200 hover:bg-slate-800/70'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: layer.accentColor }}
                  />
                  <span
                    className={`font-mono-tabular text-[10px] shrink-0 ${
                      isFloorSelected
                        ? ambientLight.isDarkScene
                          ? 'text-slate-900'
                          : 'text-cyan-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {layer.floorNumber}F
                  </span>
                  <span className="truncate font-medium">{layer.name}</span>
                </span>
                <span className="flex items-center gap-1 shrink-0 font-mono-tabular text-[10px]">
                  {maint.shortTag && (
                    <span
                      className={
                        isFloorSelected
                          ? ambientLight.isDarkScene
                            ? 'text-slate-900 font-semibold'
                            : 'text-amber-300 font-semibold'
                          : maint.isLowStorage && !maint.isHighAccess
                          ? ambientLight.isDarkScene
                            ? 'text-amber-300 font-semibold'
                            : 'text-amber-700 font-semibold'
                          : ambientLight.isDarkScene
                          ? 'text-cyan-300 font-semibold'
                          : 'text-cyan-700 font-semibold'
                      }
                    >
                      {maint.shortTag}
                    </span>
                  )}
                  <span
                    className={
                      isFloorSelected
                        ? ambientLight.isDarkScene
                          ? 'text-slate-900'
                          : 'text-slate-300'
                        : ambientLight.isDarkScene
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }
                  >
                    {layer.items.length}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

interface KnowledgeTower3DProps {
  store: TowerScanStore;
  knowledgeLayers: KnowledgeTowerLayer[];
  selected: SelectedEntity;
  hoveredEntity: SelectedEntity;
  hoveredLayerId: KnowledgeLayerId | null;
  onHoverLayer: (layerId: KnowledgeLayerId | null) => void;
  onHoverEntity: (entity: SelectedEntity) => void;
  onSelect: (entity: SelectedEntity) => void;
  highlightBottlenecksOnly: boolean;
  spatialEvents: SpatialEvent[];
  activeCrystalShipments: CrystalShipment[];
  ambientLight: SceneLightingConfig;
  castVec: (heightPx: number, liftPx?: number) => { dx: number; dy: number; blur: number };
  totalTowerItems: number;
  maintenanceLayerCount: number;
  activeTowerLayer: KnowledgeTowerLayer | null;
}

const TOWER_PYLONS = [
  { left: 5, top: 5 },
  { left: 152 - 17, top: 5 },
  { left: 5, top: 132 - 17 },
  { left: 152 - 17, top: 132 - 17 },
] as const;

export const KnowledgeTower3D = React.memo(function KnowledgeTower3D({
  store,
  knowledgeLayers,
  selected,
  hoveredEntity,
  hoveredLayerId,
  onHoverLayer,
  onHoverEntity,
  onSelect,
  highlightBottlenecksOnly,
  spatialEvents,
  activeCrystalShipments,
  ambientLight,
  castVec,
  totalTowerItems,
  maintenanceLayerCount,
  activeTowerLayer,
}: KnowledgeTower3DProps) {
  const scan = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const towerSelected = selected?.type === 'knowledge-tower';
  const towerHovered =
    hoveredEntity?.type === 'knowledge-tower' || hoveredLayerId !== null;
  const towerW = 152;
  const towerD = 132;
  const towerEvents = spatialEvents.filter(
    (ev) => ev.entityType === 'knowledge-tower',
  );
  const towerLift = towerHovered || towerSelected ? 8 : 0;
  const baseShadow = castVec(26, towerLift);
  const midShadow = castVec(108, towerLift);
  const spireShadow = castVec(188, towerLift);

  return (
    <div
      className="iso-node"
      data-entity-type="knowledge-tower"
      data-entity-id="central"
      style={{
        position: 'absolute',
        left: `${TOWER_CENTER.x - towerW / 2}px`,
        top: `${TOWER_CENTER.y - towerD / 2}px`,
        width: `${towerW}px`,
        height: `${towerD}px`,
        zIndex: towerSelected ? 55 : towerHovered ? 45 : 22,
        opacity: highlightBottlenecksOnly ? 0.45 : 1,
      }}
    >
      <div
        className="absolute -inset-4 rounded-2xl border-2 border-cyan-500/40 pointer-events-none"
        style={{
          transform: 'translateZ(2px)',
          boxShadow: towerSelected
            ? '0 0 0 8px rgba(8, 145, 178, 0.28)'
            : ambientLight.isLowLight
            ? '0 0 34px rgba(34, 211, 238, 0.35), 0 0 0 4px rgba(34, 211, 238, 0.16)'
            : '0 0 0 4px rgba(8, 145, 178, 0.08)',
        }}
      />

      {activeCrystalShipments.map((shipment) => (
        <div
          key={`absorb-${shipment.id}`}
          className="tower-absorb-ring absolute -inset-3 rounded-2xl border-2 border-cyan-400 pointer-events-none"
          style={{
            boxShadow: '0 0 18px rgba(34, 211, 238, 0.55)',
          }}
        />
      ))}

      {/* Soft Directional Cast Shadows (no filter: blur RenderSurface overhead) */}
      <div
        className="absolute inset-0 rounded-2xl pointer-events-none"
        style={{
          backgroundColor: ambientLight.towerUmbraColor,
          boxShadow: `0 0 ${baseShadow.blur * 2}px ${Math.round(baseShadow.blur * 0.4)}px ${ambientLight.towerUmbraColor}`,
          transform: `translate3d(${baseShadow.dx}px, ${baseShadow.dy}px, 1px)`,
        }}
      />
      <div
        className="absolute pointer-events-none rounded-xl"
        style={{
          left: '18px',
          top: '16px',
          width: `${towerW - 36}px`,
          height: `${towerD - 32}px`,
          backgroundColor: ambientLight.umbraColor,
          boxShadow: `0 0 ${midShadow.blur * 2}px ${Math.round(midShadow.blur * 0.4)}px ${ambientLight.umbraColor}`,
          transform: `translate3d(${midShadow.dx}px, ${midShadow.dy}px, 1px)`,
          opacity: 0.78,
        }}
      />
      <div
        className="absolute pointer-events-none rounded-lg"
        style={{
          left: '44px',
          top: '38px',
          width: '64px',
          height: '54px',
          backgroundColor: ambientLight.penumbraColor,
          boxShadow: `0 0 ${(spireShadow.blur + 2) * 2}px ${Math.round(spireShadow.blur * 0.4)}px ${ambientLight.penumbraColor}`,
          transform: `translate3d(${spireShadow.dx}px, ${spireShadow.dy}px, 1px)`,
        }}
      />

      <ExtrudedBox
        width={towerW}
        depth={towerD}
        height={14}
        baseZ={0}
        topColor={ambientLight.isDarkScene ? '#1E293B' : '#F1F5F9'}
        southColor={ambientLight.isDarkScene ? '#334155' : '#94A3B8'}
        eastColor={ambientLight.isDarkScene ? '#0F172A' : '#64748B'}
        borderColor={
          ambientLight.isDarkScene
            ? 'rgba(34, 211, 238, 0.55)'
            : 'rgba(8, 145, 178, 0.45)'
        }
      />

      <div
        style={{
          position: 'absolute',
          left: '12px',
          top: '10px',
          width: `${towerW - 24}px`,
          height: `${towerD - 20}px`,
          transformStyle: 'preserve-3d',
        }}
      >
        <ExtrudedBox
          width={towerW - 24}
          depth={towerD - 20}
          height={8}
          baseZ={14}
          topColor="#ECFEFF"
          southColor="#67E8F9"
          eastColor="#0891B2"
          borderColor="rgba(8, 145, 178, 0.55)"
        />
      </div>

      {TOWER_PYLONS.map((pylon, idx) => (
        <div
          key={`tower-pylon-${idx}`}
          style={{
            position: 'absolute',
            left: `${pylon.left}px`,
            top: `${pylon.top}px`,
            width: '12px',
            height: '12px',
            transformStyle: 'preserve-3d',
          }}
        >
          <ExtrudedBox
            width={12}
            depth={12}
            height={14}
            baseZ={14}
            topColor="#A5F3FC"
            southColor="#06B6D4"
            eastColor="#0E7490"
            borderColor="rgba(255,255,255,0.55)"
          />
        </div>
      ))}

      {scan.mode === 'locked' && maintenanceLayerCount > 0 && (
        <div
          className="tower-scan-ground-ripple absolute -inset-7 rounded-3xl border-2 border-cyan-400/75 pointer-events-none"
          style={{
            boxShadow: '0 0 22px rgba(34, 211, 238, 0.35)',
          }}
        />
      )}

      {scan.mode === 'sweeping' && (
        <div
          key={`scan-collar-${scan.cycle}`}
          className="tower-scan-sweep pointer-events-none"
          style={{
            position: 'absolute',
            left: '10px',
            top: '8px',
            width: `${towerW - 20}px`,
            height: `${towerD - 16}px`,
            borderRadius: '12px',
            border: '2px solid #22D3EE',
            backgroundColor: 'rgba(34, 211, 238, 0.22)',
            boxShadow:
              '0 0 22px rgba(34, 211, 238, 0.78), inset 0 0 14px rgba(103, 232, 249, 0.45)',
          }}
        />
      )}

      {knowledgeLayers.map((layer, idx) => {
        const fw = Math.round(104 - idx * 4);
        const fd = Math.round(90 - idx * 3.5);
        const fh = 13;
        const baseZ = 22 + idx * 14;
        const offsetX = Math.round((towerW - fw) / 2);
        const offsetY = Math.round((towerD - fd) / 2);
        const maint = evaluateKnowledgeLayerMaintenance(layer);
        const isSweptFloor =
          scan.mode === 'sweeping' && scan.sweepFloor === layer.floorNumber;
        const isMaintHighlight =
          scan.mode === 'locked' && maint.needsMaintenance;
        const isLayerActive =
          hoveredLayerId === layer.id ||
          (towerSelected && selected.layerId === layer.id);
        const rippleStroke =
          maint.isLowStorage && !maint.isHighAccess ? '#F59E0B' : '#22D3EE';
        const rippleGlow =
          maint.isLowStorage && !maint.isHighAccess
            ? 'rgba(245, 158, 11, 0.65)'
            : 'rgba(34, 211, 238, 0.72)';

        return (
          <div
            key={layer.id}
            data-tower-floor={layer.floorNumber}
            data-maintenance={maint.kind ?? 'normal'}
            data-scan-highlight={isSweptFloor || isMaintHighlight ? 'true' : 'false'}
            style={{
              position: 'absolute',
              left: `${offsetX}px`,
              top: `${offsetY}px`,
              width: `${fw}px`,
              height: `${fd}px`,
              transformStyle: 'preserve-3d',
            }}
          >
            <ExtrudedBox
              width={fw}
              depth={fd}
              height={fh}
              baseZ={baseZ}
              topColor={
                isLayerActive || isSweptFloor
                  ? '#FFFFFF'
                  : isMaintHighlight
                  ? maint.isLowStorage && !maint.isHighAccess
                    ? '#FEF3C7'
                    : '#ECFEFF'
                  : layer.topColor
              }
              southColor={layer.southColor}
              eastColor={layer.eastColor}
              borderColor={
                isLayerActive
                  ? '#0F172A'
                  : isSweptFloor
                  ? '#22D3EE'
                  : isMaintHighlight
                  ? rippleStroke
                  : 'rgba(255, 255, 255, 0.48)'
              }
            >
              <div className="w-full h-full flex items-center justify-between px-1.5 text-[7.5px] font-mono-tabular font-bold text-slate-900">
                <span>{layer.floorNumber}F</span>
                <span className="truncate max-w-[46px]">{layer.name}</span>
              </div>
            </ExtrudedBox>

            {(isLayerActive || isSweptFloor || isMaintHighlight) && (
              <div
                className="pointer-events-none"
                style={{
                  position: 'absolute',
                  inset: -3,
                  border: `2px solid ${
                    isLayerActive
                      ? '#0F172A'
                      : isSweptFloor
                      ? '#22D3EE'
                      : rippleStroke
                  }`,
                  boxShadow: isMaintHighlight
                    ? `0 0 12px ${rippleGlow}`
                    : `0 0 0 3px ${layer.accentColor}44`,
                  transform: `translateZ(${baseZ + fh + 1}px)`,
                }}
              />
            )}

            {isMaintHighlight && (
              <div
                className="pointer-events-none"
                style={{
                  position: 'absolute',
                  inset: -16,
                  transformStyle: 'preserve-3d',
                  transform: `translateZ(${baseZ + Math.round(fh / 2)}px)`,
                }}
              >
                <div
                  className="tower-floor-ripple absolute inset-0 rounded-2xl"
                  style={{
                    border: `2px solid ${rippleStroke}`,
                    boxShadow: `0 0 14px ${rippleGlow}`,
                  }}
                />
                <div
                  className="tower-floor-ripple-delay absolute inset-0 rounded-2xl"
                  style={{
                    border: `1.5px solid ${rippleStroke}`,
                    boxShadow: `0 0 10px ${rippleGlow}`,
                  }}
                />
              </div>
            )}

            <button
              type="button"
              onMouseEnter={() => {
                onHoverLayer(layer.id);
                onHoverEntity({ type: 'knowledge-tower', layerId: layer.id });
              }}
              onMouseLeave={() => {
                onHoverLayer(null);
                onHoverEntity(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect({ type: 'knowledge-tower', layerId: layer.id });
              }}
              aria-label={`知识巨塔 ${layer.floorNumber}F ${layer.name}`}
              className="absolute inset-0 cursor-pointer bg-transparent"
              style={{ transform: `translateZ(${baseZ + fh + 2}px)` }}
            />
          </div>
        );
      })}

      <div
        style={{
          position: 'absolute',
          left: `${towerW / 2 - 12}px`,
          top: `${towerD / 2 - 12}px`,
          width: '24px',
          height: '24px',
          transformStyle: 'preserve-3d',
        }}
      >
        <ExtrudedBox
          width={24}
          depth={24}
          height={16}
          baseZ={162}
          topColor="#67E8F9"
          southColor="#06B6D4"
          eastColor="#0E7490"
          borderColor="rgba(255,255,255,0.65)"
        >
          <div className="w-full h-full flex items-center justify-center text-[8px] font-mono-tabular font-bold text-cyan-950">
            10F
          </div>
        </ExtrudedBox>
      </div>

      <div
        className="iso-bob pointer-events-none"
        style={{
          position: 'absolute',
          left: `${towerW / 2 - 9}px`,
          top: `${towerD / 2 - 9}px`,
          width: '18px',
          height: '18px',
          transform: 'translateZ(190px)',
        }}
      >
        <div
          className="w-4.5 h-4.5 bg-cyan-400 border-2 border-white shadow-md"
          style={{ transform: 'rotate(45deg)' }}
        />
      </div>

      <div
        className="iso-billboard pointer-events-none"
        style={
          {
            position: 'absolute',
            left: `${towerW / 2}px`,
            top: `${towerD / 2}px`,
            '--bb-z': '214px',
          } as React.CSSProperties
        }
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect({
              type: 'knowledge-tower',
              layerId: activeTowerLayer?.id ?? 'ai-trends',
            });
          }}
          className={`pointer-events-auto cursor-pointer px-3 py-1 rounded-lg border shadow-md transition-colors whitespace-nowrap ${
            towerSelected
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white/95 text-slate-900 border-cyan-300 hover:border-cyan-600'
          }`}
        >
          <div className="flex items-center gap-2 text-xs leading-tight">
            <span className="w-2 h-2 rotate-45 bg-cyan-500 inline-block shrink-0" />
            <span className="font-bold">中央知识巨塔</span>
            <span
              className={`font-mono-tabular font-semibold ${
                towerSelected ? 'text-cyan-300' : 'text-cyan-700'
              }`}
            >
              {totalTowerItems}
            </span>
          </div>
          {activeTowerLayer && (
            <div
              className={`mt-0.5 text-[10px] font-mono-tabular text-left ${
                towerSelected ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {activeTowerLayer.floorNumber}F · {activeTowerLayer.name} ({activeTowerLayer.items.length})
            </div>
          )}
        </button>

        {towerEvents.map((ev) => (
          <div
            key={ev.id}
            className="iso-float-event absolute left-1/2 -top-7 px-2 py-0.5 rounded text-[10px] font-medium shadow-sm border whitespace-nowrap bg-cyan-700 text-white border-cyan-800"
          >
            {ev.text}
          </div>
        ))}
      </div>
    </div>
  );
});
