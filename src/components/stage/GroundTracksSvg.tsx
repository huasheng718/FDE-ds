import React, { useMemo } from 'react';
import {
  AiAgentWorker,
  CrystalShipment,
  FdeProject,
  FdeTask,
  PerspectiveMode,
  SelectedEntity,
  TransferBeam,
  VacantBpSlot,
} from '../../types/fde';
import { MemberMetrics } from '../../utils/fdeMetrics';
import {
  BOARD_H,
  BOARD_W,
  BP_DORMANT_PIT_LAYOUT,
  SceneLightingConfig,
  TOWER_CENTER,
  getMoleToProjectPath,
  getMoleToResourcePath,
  getProjectRouteCoords,
  getResourceMineRouteCoords,
} from './stageGeometry';

export interface MemberProjectPair {
  mm: MemberMetrics;
  proj: FdeProject;
  task: FdeTask;
}

interface GroundTracksSvgProps {
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  tasks: FdeTask[];
  vacantBpSlots: VacantBpSlot[];
  uniqueMemberProjectPairs: MemberProjectPair[];
  mainRailTracks: string[];
  activeTransferBeam: TransferBeam | null;
  activeCrystalShipments: CrystalShipment[];
  hoveredMemberId: string | null;
  hoveredResourceMemberId: string | null;
  activeFocus: SelectedEntity;
  highlightBottlenecksOnly: boolean;
  perspective: PerspectiveMode;
  ambientLight: SceneLightingConfig;
}

export const GroundTracksSvg = React.memo(function GroundTracksSvg({
  projects,
  memberMetrics,
  aiAgents,
  tasks,
  vacantBpSlots,
  uniqueMemberProjectPairs,
  mainRailTracks,
  activeTransferBeam,
  activeCrystalShipments,
  hoveredMemberId,
  hoveredResourceMemberId,
  activeFocus,
  highlightBottlenecksOnly,
  perspective,
  ambientLight,
}: GroundTracksSvgProps) {
  const { memberById, projectById } = useMemo(() => {
    const mMap = new Map<string, MemberMetrics>();
    for (const mm of memberMetrics) mMap.set(mm.member.id, mm);
    const pMap = new Map<string, FdeProject>();
    for (const p of projects) pMap.set(p.id, p);
    return { memberById: mMap, projectById: pMap };
  }, [memberMetrics, projects]);

  const beamFrom = activeTransferBeam
    ? memberById.get(activeTransferBeam.fromMemberId)?.member.gridPos ?? null
    : null;
  const beamTo = activeTransferBeam
    ? memberById.get(activeTransferBeam.toMemberId)?.member.gridPos ?? null
    : null;

  const isConduitHighlighted = (task: FdeTask) => {
    if (highlightBottlenecksOnly) return Boolean(task.isBottleneck);
    if (!activeFocus) return true;
    if (activeFocus.type === 'project') return task.projectId === activeFocus.id;
    if (activeFocus.type === 'member') return task.assigneeId === activeFocus.id;
    return true;
  };

  // Only render SMIL animateMotion dots for actively focused/hovered conduits to avoid idle 60fps SVG invalidations
  const showInteractivePulses =
    activeFocus !== null || hoveredResourceMemberId !== null || highlightBottlenecksOnly;

  const cityLoops = useMemo(
    () => [
      { key: 'beltway', x: 835, y: 720, w: 1125, h: 745, rx: 28 },
      { key: 'civic-metro', x: 1230, y: 990, w: 340, h: 200, rx: 18 },
    ],
    [],
  );

  return (
    <svg
      width={BOARD_W}
      height={BOARD_H}
      viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
      className="absolute inset-0 pointer-events-none"
      style={{ transform: 'translateZ(2px)' }}
    >
      {/* Orthogonal Urban Metro & District Beltway Loops */}
      {cityLoops.map((loop) => (
        <g key={loop.key}>
          {ambientLight.trackGlowOpacity > 0 && (
            <rect
              x={loop.x}
              y={loop.y}
              width={loop.w}
              height={loop.h}
              rx={loop.rx}
              fill="none"
              stroke={ambientLight.trackGlowColor}
              strokeWidth="18"
              opacity={ambientLight.trackGlowOpacity * 0.22}
            />
          )}
          <rect
            x={loop.x}
            y={loop.y}
            width={loop.w}
            height={loop.h}
            rx={loop.rx}
            fill="none"
            stroke={ambientLight.trackSleeperColor}
            strokeWidth="13"
            strokeDasharray="2.4 7.2"
            opacity={ambientLight.isLowLight ? 0.68 : 0.42}
          />
          <rect
            x={loop.x}
            y={loop.y}
            width={loop.w}
            height={loop.h}
            rx={loop.rx}
            fill="none"
            stroke={ambientLight.trackBedColor}
            strokeWidth="8"
            opacity={ambientLight.isLowLight ? 0.75 : 0.45}
          />
          <rect
            x={loop.x}
            y={loop.y}
            width={loop.w}
            height={loop.h}
            rx={loop.rx}
            fill="none"
            stroke={ambientLight.trackCoreColor}
            strokeWidth="4.4"
            opacity={0.94}
          />
          <rect
            x={loop.x}
            y={loop.y}
            width={loop.w}
            height={loop.h}
            rx={loop.rx}
            fill="none"
            stroke={ambientLight.trackRailColor}
            strokeWidth="1.2"
            opacity={ambientLight.isLowLight ? 0.85 : 0.42}
          />
        </g>
      ))}

      {/* AI Agent Civic Plaza Dispatch Loop */}
      <rect
        x={1255}
        y={995}
        width={290}
        height={210}
        rx={12}
        fill="none"
        stroke={ambientLight.isLowLight ? 'rgba(56, 189, 248, 0.45)' : 'rgba(79, 70, 229, 0.28)'}
        strokeWidth="1.8"
        strokeDasharray="5 6"
      />

      {/* SW BP Expansion Street Tram Corridors */}
      <g>
        <path
          d="M 880 1235 L 1320 1235"
          fill="none"
          stroke={ambientLight.isDarkScene ? 'rgba(245, 158, 11, 0.36)' : 'rgba(180, 83, 9, 0.26)'}
          strokeWidth="2.8"
          strokeDasharray="7 5"
        />
        <path
          d="M 880 1365 L 1380 1365"
          fill="none"
          stroke={ambientLight.isDarkScene ? 'rgba(245, 158, 11, 0.34)' : 'rgba(180, 83, 9, 0.24)'}
          strokeWidth="2.8"
          strokeDasharray="7 5"
        />
        <path
          d="M 1210 1190 L 1210 1365"
          fill="none"
          stroke={ambientLight.isDarkScene ? 'rgba(245, 158, 11, 0.42)' : 'rgba(217, 119, 6, 0.34)'}
          strokeWidth="2.4"
          strokeDasharray="5 5"
        />
      </g>

      {/* BP Plot Street Feeder Spurs */}
      {vacantBpSlots.map((slot) => {
        const pos = BP_DORMANT_PIT_LAYOUT[slot.id];
        if (!pos) return null;
        const isCovered = Boolean(slot.coveredByMemberId);
        const spurPath = `M ${pos.x} ${pos.y} L ${pos.ringLink.x} ${pos.ringLink.y}`;
        return (
          <path
            key={`dormant-spur-${slot.id}`}
            d={spurPath}
            fill="none"
            stroke={
              isCovered
                ? '#10B981'
                : ambientLight.isDarkScene
                ? '#F59E0B'
                : '#B45309'
            }
            strokeWidth={isCovered ? 2.8 : 2}
            strokeDasharray={isCovered ? '5 4' : '4 5'}
            opacity={isCovered ? 0.94 : ambientLight.isDarkScene ? 0.58 : 0.48}
          />
        );
      })}

      {/* Main Minecart Tracks */}
      {mainRailTracks.map((d, i) => (
        <g key={`rail-${i}`}>
          {ambientLight.trackGlowOpacity > 0 && (
            <path
              d={d}
              fill="none"
              stroke={ambientLight.trackGlowColor}
              strokeWidth="18"
              opacity={ambientLight.trackGlowOpacity * 0.24}
            />
          )}
          <path
            d={d}
            fill="none"
            stroke={ambientLight.trackSleeperColor}
            strokeWidth="15"
            strokeDasharray="2.4 7.2"
            opacity={ambientLight.isLowLight ? 0.72 : 0.5}
          />
          <path
            d={d}
            fill="none"
            stroke={ambientLight.trackBedColor}
            strokeWidth="9.4"
            opacity={ambientLight.isLowLight ? 0.78 : 0.52}
          />
          <path
            d={d}
            fill="none"
            stroke={ambientLight.trackCoreColor}
            strokeWidth="5.2"
            opacity={0.96}
          />
          <path
            d={d}
            fill="none"
            stroke={ambientLight.trackRailColor}
            strokeWidth="1.2"
            opacity={ambientLight.isLowLight ? 0.85 : 0.45}
          />
        </g>
      ))}

      {/* Task Conduits */}
      {tasks.map((task) => {
        const proj = projectById.get(task.projectId);
        const mm = memberById.get(task.assigneeId);
        if (!proj || !mm) return null;

        const pathD = getMoleToProjectPath(mm.member.gridPos, proj.gridPos);
        const highlighted = isConduitHighlighted(task);
        const isHoveredMemberTask =
          hoveredMemberId !== null && task.assigneeId === hoveredMemberId;
        const isFocusedTask =
          isHoveredMemberTask ||
          (activeFocus?.type === 'project' && task.projectId === activeFocus.id) ||
          (activeFocus?.type === 'member' && task.assigneeId === activeFocus.id);
        const isAlert =
          Boolean(task.isBottleneck) ||
          mm.loadPct > 100 ||
          proj.status === 'critical';

        const strokeColor = !highlighted
          ? 'rgba(120, 113, 108, 0.18)'
          : task.isBottleneck
          ? '#DC2626'
          : isHoveredMemberTask
          ? '#2563EB'
          : isAlert
          ? '#D97706'
          : '#0284C7';

        const animateFlow =
          highlighted && (task.isBottleneck || isFocusedTask);

        return (
          <g key={task.id}>
            {isHoveredMemberTask && (
              <path
                d={pathD}
                fill="none"
                stroke={task.isBottleneck ? '#EF4444' : '#3B82F6'}
                strokeWidth="9"
                opacity="0.25"
              />
            )}
            <path
              d={pathD}
              fill="none"
              stroke={
                ambientLight.isLowLight && highlighted
                  ? task.isBottleneck
                    ? '#F87171'
                    : isHoveredMemberTask
                    ? '#60A5FA'
                    : isAlert
                    ? '#FBBF24'
                    : '#38BDF8'
                  : strokeColor
              }
              strokeWidth={
                isHoveredMemberTask
                  ? 3.4
                  : highlighted
                  ? task.isBottleneck
                    ? 2.4
                    : 1.8
                  : 1
              }
              strokeDasharray={highlighted ? (task.isBottleneck ? '4 4' : '6 6') : undefined}
              className={
                animateFlow
                  ? task.isBottleneck
                    ? 'flow-conduit-alert'
                    : 'flow-conduit'
                  : ''
              }
              opacity={
                isHoveredMemberTask
                  ? 0.98
                  : highlighted
                  ? ambientLight.isLowLight
                    ? 0.9
                    : 0.72
                  : 0.22
              }
            />
          </g>
        );
      })}

      {/* Interactive Conduit Pulses (only active when hovering/selecting/filtering) */}
      {showInteractivePulses &&
        uniqueMemberProjectPairs.map(({ mm, proj, task }, idx) => {
          const highlighted = isConduitHighlighted(task);
          if (!highlighted) return null;
          const pathD = getMoleToProjectPath(mm.member.gridPos, proj.gridPos);
          const isHoveredMemberTask =
            hoveredMemberId !== null && mm.member.id === hoveredMemberId;

          return (
            <circle
              key={`spur-pulse-${mm.member.id}-${proj.id}`}
              r={isHoveredMemberTask ? 4.8 : ambientLight.isLowLight ? 4 : 3.2}
              fill={
                task.isBottleneck
                  ? '#EF4444'
                  : isHoveredMemberTask
                  ? '#3B82F6'
                  : ambientLight.isLowLight
                  ? '#38BDF8'
                  : '#0284C7'
              }
              stroke="#FFFFFF"
              strokeWidth="1"
            >
              <animateMotion
                dur={isHoveredMemberTask ? '1.6s' : '2.8s'}
                begin={`-${(idx * 0.45).toFixed(2)}s`}
                repeatCount="indefinite"
                path={pathD}
              />
            </circle>
          );
        })}

      {/* Mole-to-Resource Mine Conduits */}
      {memberMetrics.map((mm, idx) => {
        const pathD = getMoleToResourcePath(mm.member);
        const isHoveredMember =
          hoveredMemberId === mm.member.id ||
          hoveredResourceMemberId === mm.member.id;
        const isSelectedMember =
          activeFocus?.type === 'member' && activeFocus.id === mm.member.id;
        const dimmed =
          highlightBottlenecksOnly ||
          (activeFocus !== null &&
            activeFocus.type === 'member' &&
            activeFocus.id !== mm.member.id);

        return (
          <g key={`mole-res-spur-${mm.member.id}`}>
            {isHoveredMember && (
              <path
                d={pathD}
                fill="none"
                stroke="#22D3EE"
                strokeWidth="8"
                opacity="0.28"
              />
            )}
            <path
              d={pathD}
              fill="none"
              stroke={
                ambientLight.isLowLight
                  ? isHoveredMember
                    ? '#67E8F9'
                    : '#22D3EE'
                  : isHoveredMember
                  ? '#0891B2'
                  : '#0E7490'
              }
              strokeWidth={isHoveredMember ? 3 : 1.7}
              strokeDasharray="5 5"
              className={isHoveredMember || isSelectedMember ? 'flow-conduit' : ''}
              opacity={
                isHoveredMember
                  ? 0.98
                  : dimmed
                  ? 0.16
                  : ambientLight.isLowLight
                  ? 0.88
                  : 0.68
              }
            />
            {(isHoveredMember || isSelectedMember) && !dimmed && (
              <circle
                r={isHoveredMember ? 4.2 : 3.2}
                fill={ambientLight.isLowLight ? '#67E8F9' : '#06B6D4'}
                stroke="#FFFFFF"
                strokeWidth="1"
              >
                <animateMotion
                  dur={isHoveredMember ? '1.5s' : '2.4s'}
                  begin={`-${(idx * 0.38).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={pathD}
                />
              </circle>
            )}
          </g>
        );
      })}

      {/* Project-to-Tower Crystal Rails */}
      {projects.map((proj) => {
        const { forwardPath } = getProjectRouteCoords(proj);
        const isFocusedProject =
          activeFocus?.type === 'project' && activeFocus.id === proj.id;
        const isFocusedDriver =
          activeFocus?.type === 'member' &&
          tasks.some((t) => t.projectId === proj.id && t.assigneeId === activeFocus.id);
        const highlighted = highlightBottlenecksOnly
          ? proj.status === 'critical' || proj.status === 'warning'
          : perspective === 'blueprint' ||
            !activeFocus ||
            isFocusedProject ||
            isFocusedDriver ||
            activeFocus.type === 'knowledge-tower';

        return (
          <g key={`mine-crystal-rail-${proj.id}`}>
            {isFocusedDriver && (
              <path
                d={forwardPath}
                fill="none"
                stroke="#22D3EE"
                strokeWidth="7.5"
                opacity="0.26"
              />
            )}
            <path
              d={forwardPath}
              fill="none"
              stroke={
                ambientLight.isLowLight
                  ? '#22D3EE'
                  : proj.status === 'critical'
                  ? '#0891B2'
                  : '#06B6D4'
              }
              strokeWidth={
                isFocusedDriver
                  ? 3
                  : highlighted
                  ? perspective === 'blueprint'
                    ? 2.5
                    : 1.9
                  : 1.0
              }
              strokeDasharray="6 6"
              className={isFocusedProject || isFocusedDriver ? 'flow-conduit' : ''}
              opacity={
                isFocusedDriver
                  ? 0.96
                  : highlighted
                  ? ambientLight.isLowLight
                    ? 0.85
                    : 0.62
                  : 0.16
              }
            />
          </g>
        );
      })}

      {/* Resource-to-Tower Crystal Rails */}
      {memberMetrics.map((mm) => {
        const { member } = mm;
        const route = getResourceMineRouteCoords(member);
        const isFocusedMember =
          activeFocus?.type === 'member' && activeFocus.id === member.id;
        const isFocusedResource = hoveredResourceMemberId === member.id;
        const resHighlighted =
          !highlightBottlenecksOnly &&
          (!activeFocus ||
            isFocusedMember ||
            isFocusedResource ||
            activeFocus.type === 'knowledge-tower');

        return (
          <g key={`resource-mine-crystal-rail-${member.id}`}>
            {(isFocusedMember || isFocusedResource) && (
              <path
                d={route.forwardPath}
                fill="none"
                stroke="#22D3EE"
                strokeWidth="7"
                opacity="0.25"
              />
            )}
            <path
              d={route.forwardPath}
              fill="none"
              stroke={ambientLight.isLowLight ? '#22D3EE' : '#0891B2'}
              strokeWidth={isFocusedMember || isFocusedResource ? 2.8 : 1.7}
              strokeDasharray="5 5"
              className={isFocusedMember || isFocusedResource ? 'flow-conduit' : ''}
              opacity={
                isFocusedMember || isFocusedResource
                  ? 0.96
                  : resHighlighted
                  ? ambientLight.isLowLight
                    ? 0.82
                    : 0.56
                  : 0.14
              }
            />
          </g>
        );
      })}

      {/* Express Crystal Shipments */}
      {activeCrystalShipments.map((shipment, sIdx) => {
        const senderMember = memberById.get(shipment.fromMemberId)?.member;
        if (!senderMember) return null;

        const senderProj = projects.find((p) =>
          tasks.some((t) => t.projectId === p.id && t.assigneeId === senderMember.id),
        );
        const route =
          sIdx % 2 === 1 || !senderProj
            ? getResourceMineRouteCoords(senderMember)
            : getProjectRouteCoords(senderProj);

        return (
          <path
            key={`express-rail-${shipment.id}`}
            d={route.forwardPath}
            fill="none"
            stroke="#22D3EE"
            strokeWidth="4.2"
            opacity="0.92"
          />
        );
      })}

      {/* Active Dispatch Transfer Beam */}
      {activeTransferBeam && beamFrom && beamTo && (
        <g>
          <path
            d={`M ${beamFrom.x} ${beamFrom.y} Q ${(beamFrom.x + beamTo.x) / 2} ${
              Math.min(beamFrom.y, beamTo.y) - 68
            } ${beamTo.x} ${beamTo.y}`}
            fill="none"
            stroke="#10B981"
            strokeWidth="4"
            strokeDasharray="6 4"
          />
          <circle r="6.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5">
            <animateMotion
              dur="0.85s"
              repeatCount="2"
              path={`M ${beamFrom.x} ${beamFrom.y} Q ${(beamFrom.x + beamTo.x) / 2} ${
                Math.min(beamFrom.y, beamTo.y) - 68
              } ${beamTo.x} ${beamTo.y}`}
            />
          </circle>
        </g>
      )}

      {/* AI Agent Telemetry Conduits */}
      {aiAgents.map((agent, agentIdx) => {
        const isFocusedAgent =
          activeFocus?.type === 'agent' && activeFocus.id === agent.id;
        if (!isFocusedAgent && activeFocus !== null) return null;
        if (agent.status === 'paused' && !isFocusedAgent) return null;

        const targetPoints: Array<{ x: number; y: number }> =
          agent.linkedEntityType === 'knowledge-tower'
            ? [TOWER_CENTER]
            : agent.linkedEntityType === 'project'
            ? agent.linkedEntityIds
                .map((id) => projectById.get(id)?.gridPos)
                .filter((p): p is { x: number; y: number } => Boolean(p))
            : agent.linkedEntityIds
                .map((id) => memberById.get(id)?.member.gridPos)
                .filter((p): p is { x: number; y: number } => Boolean(p));

        return targetPoints.map((target, tIdx) => {
          const mx = Math.round((agent.gridPos.x + target.x) / 2);
          const my = Math.round((agent.gridPos.y + target.y) / 2 - 18);
          const pathD = `M ${agent.gridPos.x} ${agent.gridPos.y} Q ${mx} ${my} ${target.x} ${target.y}`;
          return (
            <g key={`agent-link-${agent.id}-${tIdx}`}>
              <path
                d={pathD}
                fill="none"
                stroke={agent.accentHex}
                strokeWidth={isFocusedAgent ? 2.4 : 1.1}
                strokeDasharray="4 5"
                className={isFocusedAgent ? 'flow-conduit' : ''}
                opacity={isFocusedAgent ? 0.9 : 0.22}
              />
              {isFocusedAgent && (
                <circle
                  r="3.8"
                  fill={agent.accentHex}
                  stroke="#FFFFFF"
                  strokeWidth="1"
                >
                  <animateMotion
                    dur="1.5s"
                    begin={`-${((agentIdx + tIdx) * 0.3).toFixed(2)}s`}
                    repeatCount="indefinite"
                    path={pathD}
                  />
                </circle>
              )}
            </g>
          );
        });
      })}
    </svg>
  );
});
