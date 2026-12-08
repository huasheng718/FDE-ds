import React from 'react';
import { FdeProject, SelectedEntity } from '../../types/fde';
import { MemberMetrics } from '../../utils/fdeMetrics';
import { ExtrudedBox } from './ExtrudedPrimitives';
import {
  BOARD_H,
  BOARD_W,
  MemberSectorLayout,
  SceneLightingConfig,
  TOWER_CENTER,
} from './stageGeometry';

interface CityUrbanLayerProps {
  memberMetrics: Array<MemberMetrics & { sector?: MemberSectorLayout }>;
  projectById: Map<string, FdeProject>;
  selected: SelectedEntity;
  hoveredMemberId: string | null;
  hoveredResourceMemberId: string | null;
  ambientLight: SceneLightingConfig;
  castVec: (heightPx: number, liftPx?: number) => { dx: number; dy: number; blur: number };
}

// Major E-W and N-S urban avenues spanning the full 2800x2200 terrain
const HORIZONTAL_BOULEVARDS = [360, 625, 975, 1190, 1485, 1760];
const VERTICAL_AVENUES = [520, 800, 1210, 1590, 1975, 2280];

const URBAN_PARKS = [
  { x: 560, y: 660, w: 205, d: 280, trees: [{ x: 34, y: 42 }, { x: 145, y: 68 }, { x: 85, y: 185 }, { x: 158, y: 220 }] },
  { x: 2015, y: 660, w: 230, d: 275, trees: [{ x: 48, y: 54 }, { x: 162, y: 48 }, { x: 112, y: 175 }] },
  { x: 560, y: 1225, w: 205, d: 225, trees: [{ x: 46, y: 44 }, { x: 138, y: 92 }, { x: 76, y: 165 }] },
  { x: 1625, y: 1525, w: 310, d: 195, trees: [{ x: 48, y: 46 }, { x: 146, y: 95 }, { x: 245, y: 56 }, { x: 215, y: 142 }] },
] as const;

interface SkylineBuildingSpec {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  tone: 'slate' | 'sand' | 'glass';
}

const PERIPHERAL_SKYLINE: SkylineBuildingSpec[] = [
  // North urban district (y: 395..590)
  { x: 840, y: 420, w: 96, d: 74, h: 48, tone: 'slate' },
  { x: 965, y: 440, w: 78, d: 68, h: 72, tone: 'glass' },
  { x: 1080, y: 410, w: 102, d: 80, h: 54, tone: 'sand' },
  { x: 1255, y: 415, w: 110, d: 82, h: 86, tone: 'glass' },
  { x: 1410, y: 435, w: 92, d: 72, h: 64, tone: 'slate' },
  { x: 1630, y: 415, w: 104, d: 78, h: 76, tone: 'glass' },
  { x: 1775, y: 445, w: 88, d: 72, h: 52, tone: 'sand' },
  { x: 1900, y: 420, w: 66, d: 86, h: 68, tone: 'slate' },
  // Far North skyline (y < 330)
  { x: 920, y: 215, w: 115, d: 84, h: 62, tone: 'slate' },
  { x: 1280, y: 205, w: 120, d: 88, h: 78, tone: 'glass' },
  { x: 1650, y: 215, w: 108, d: 80, h: 58, tone: 'sand' },

  // West urban district (x: 270..750)
  { x: 340, y: 690, w: 120, d: 90, h: 56, tone: 'sand' },
  { x: 365, y: 840, w: 105, d: 85, h: 74, tone: 'glass' },
  { x: 575, y: 1005, w: 96, d: 78, h: 62, tone: 'slate' },
  { x: 690, y: 1025, w: 82, d: 74, h: 48, tone: 'glass' },
  { x: 345, y: 1035, w: 118, d: 92, h: 68, tone: 'slate' },
  { x: 355, y: 1255, w: 114, d: 88, h: 52, tone: 'sand' },

  // East urban district (x: 2015..2440)
  { x: 2025, y: 995, w: 98, d: 84, h: 66, tone: 'glass' },
  { x: 2155, y: 1020, w: 90, d: 78, h: 82, tone: 'slate' },
  { x: 2020, y: 1225, w: 106, d: 88, h: 58, tone: 'sand' },
  { x: 2155, y: 1245, w: 94, d: 82, h: 72, tone: 'glass' },
  { x: 2315, y: 740, w: 110, d: 92, h: 64, tone: 'slate' },
  { x: 2325, y: 1045, w: 114, d: 94, h: 54, tone: 'sand' },

  // South urban district (y: 1525..1920)
  { x: 850, y: 1545, w: 108, d: 82, h: 58, tone: 'slate' },
  { x: 1010, y: 1560, w: 98, d: 76, h: 74, tone: 'glass' },
  { x: 1245, y: 1540, w: 112, d: 84, h: 66, tone: 'sand' },
  { x: 1410, y: 1565, w: 104, d: 80, h: 80, tone: 'glass' },
  { x: 1120, y: 1810, w: 124, d: 88, h: 54, tone: 'slate' },
  { x: 1520, y: 1815, w: 116, d: 84, h: 62, tone: 'sand' },
];

export const CityUrbanLayer = React.memo(function CityUrbanLayer({
  memberMetrics,
  projectById,
  selected,
  hoveredMemberId,
  hoveredResourceMemberId,
  ambientLight,
  castVec,
}: CityUrbanLayerProps) {
  const isDark = ambientLight.isDarkScene;
  const sidewalkColor = isDark ? 'rgba(51, 65, 85, 0.55)' : 'rgba(203, 213, 225, 0.72)';
  const roadAsphaltColor = isDark ? '#0F172A' : '#CBD5E1';
  const laneDashColor = isDark ? 'rgba(148, 163, 184, 0.36)' : 'rgba(255, 255, 255, 0.72)';
  const blockGridColor = isDark ? 'rgba(56, 189, 248, 0.06)' : 'rgba(100, 116, 139, 0.07)';

  const getFacadePalette = (tone: SkylineBuildingSpec['tone']) => {
    if (isDark) {
      if (tone === 'glass') {
        return {
          top: '#1E3A5F',
          south: '#162C4A',
          east: '#0F1E36',
          windowBand:
            'repeating-linear-gradient(to bottom, transparent, transparent 10px, rgba(56, 189, 248, 0.28) 10px, rgba(56, 189, 248, 0.28) 12px)',
        };
      }
      if (tone === 'sand') {
        return {
          top: '#2C3344',
          south: '#1E2534',
          east: '#141926',
          windowBand:
            'repeating-linear-gradient(to bottom, transparent, transparent 12px, rgba(251, 191, 36, 0.22) 12px, rgba(251, 191, 36, 0.22) 14px)',
        };
      }
      return {
        top: '#243044',
        south: '#192334',
        east: '#101827',
        windowBand:
          'repeating-linear-gradient(to bottom, transparent, transparent 11px, rgba(148, 163, 184, 0.2) 11px, rgba(148, 163, 184, 0.2) 13px)',
      };
    }

    if (tone === 'glass') {
      return {
        top: '#E0F2FE',
        south: '#BAE6FD',
        east: '#93C5FD',
        windowBand:
          'repeating-linear-gradient(to bottom, transparent, transparent 10px, rgba(255, 255, 255, 0.42) 10px, rgba(255, 255, 255, 0.42) 12px)',
      };
    }
    if (tone === 'sand') {
      return {
        top: '#F5F2EB',
        south: '#E2DDD2',
        east: '#CCC5B7',
        windowBand:
          'repeating-linear-gradient(to bottom, transparent, transparent 12px, rgba(148, 163, 184, 0.22) 12px, rgba(148, 163, 184, 0.22) 14px)',
      };
    }
    return {
      top: '#EEF2F6',
      south: '#DCE3EC',
      east: '#C3CEDB',
      windowBand:
        'repeating-linear-gradient(to bottom, transparent, transparent 11px, rgba(148, 163, 184, 0.24) 11px, rgba(148, 163, 184, 0.24) 13px)',
    };
  };

  return (
    <>
      {/* Full-Canvas Urban Street Network & Rectangular City District Zoning */}
      <svg
        width={BOARD_W}
        height={BOARD_H}
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        className="absolute inset-0 pointer-events-none"
      >
        {/* Fine City Parcel Grid */}
        <defs>
          <pattern
            id="city-parcel-grid"
            width="80"
            height="80"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 80 0 L 0 0 0 80"
              fill="none"
              stroke={blockGridColor}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width={BOARD_W} height={BOARD_H} fill="url(#city-parcel-grid)" />

        {/* Urban Green Parks Ground Turf */}
        {URBAN_PARKS.map((park, idx) => (
          <g key={`urban-park-${idx}`}>
            <rect
              x={park.x}
              y={park.y}
              width={park.w}
              height={park.d}
              rx={10}
              fill={isDark ? 'rgba(20, 83, 45, 0.34)' : 'rgba(187, 247, 208, 0.56)'}
              stroke={isDark ? 'rgba(52, 211, 153, 0.24)' : 'rgba(34, 197, 94, 0.35)'}
              strokeWidth="1.5"
            />
            <rect
              x={park.x + 14}
              y={park.y + 14}
              width={park.w - 28}
              height={park.d - 28}
              rx={6}
              fill="none"
              stroke={isDark ? 'rgba(110, 231, 183, 0.16)' : 'rgba(22, 163, 74, 0.2)'}
              strokeDasharray="6 6"
              strokeWidth="1.2"
            />
          </g>
        ))}

        {/* Horizontal City Boulevards */}
        {HORIZONTAL_BOULEVARDS.map((y) => (
          <g key={`blvd-h-${y}`}>
            <line
              x1={0}
              y1={y}
              x2={BOARD_W}
              y2={y}
              stroke={sidewalkColor}
              strokeWidth="44"
            />
            <line
              x1={0}
              y1={y}
              x2={BOARD_W}
              y2={y}
              stroke={roadAsphaltColor}
              strokeWidth="30"
            />
            <line
              x1={0}
              y1={y}
              x2={BOARD_W}
              y2={y}
              stroke={laneDashColor}
              strokeWidth="1.5"
              strokeDasharray="14 14"
            />
          </g>
        ))}

        {/* Vertical City Avenues */}
        {VERTICAL_AVENUES.map((x) => (
          <g key={`ave-v-${x}`}>
            <line
              x1={x}
              y1={0}
              x2={x}
              y2={BOARD_H}
              stroke={sidewalkColor}
              strokeWidth="44"
            />
            <line
              x1={x}
              y1={0}
              x2={x}
              y2={BOARD_H}
              stroke={roadAsphaltColor}
              strokeWidth="30"
            />
            <line
              x1={x}
              y1={0}
              x2={x}
              y2={BOARD_H}
              stroke={laneDashColor}
              strokeWidth="1.5"
              strokeDasharray="14 14"
            />
          </g>
        ))}

        {/* Downtown Intersection Crosswalks */}
        {[975, 1190].flatMap((iy) =>
          [1210, 1590].map((ix) => (
            <g key={`crosswalk-${ix}-${iy}`} opacity={isDark ? 0.52 : 0.72}>
              <rect
                x={ix - 17}
                y={iy - 17}
                width={34}
                height={34}
                fill={roadAsphaltColor}
              />
              {[-10, -4, 2, 8].map((off) => (
                <g key={`cw-${ix}-${iy}-${off}`}>
                  <rect
                    x={ix + off}
                    y={iy - 22}
                    width={3}
                    height={7}
                    fill={laneDashColor}
                  />
                  <rect
                    x={ix + off}
                    y={iy + 15}
                    width={3}
                    height={7}
                    fill={laneDashColor}
                  />
                  <rect
                    x={ix - 22}
                    y={iy + off}
                    width={7}
                    height={3}
                    fill={laneDashColor}
                  />
                  <rect
                    x={ix + 15}
                    y={iy + off}
                    width={7}
                    height={3}
                    fill={laneDashColor}
                  />
                </g>
              ))}
            </g>
          )),
        )}

        {/* Central Civic Knowledge Plaza */}
        <rect
          x={TOWER_CENTER.x - 165}
          y={TOWER_CENTER.y - 115}
          width={330}
          height={230}
          rx={16}
          fill={isDark ? 'rgba(14, 116, 144, 0.22)' : 'rgba(224, 242, 254, 0.72)'}
          stroke={isDark ? 'rgba(34, 211, 238, 0.55)' : 'rgba(8, 145, 178, 0.45)'}
          strokeWidth="2"
        />
        <rect
          x={TOWER_CENTER.x - 135}
          y={TOWER_CENTER.y - 90}
          width={270}
          height={180}
          rx={12}
          fill={isDark ? 'rgba(21, 94, 117, 0.24)' : 'rgba(207, 250, 254, 0.55)'}
          stroke={isDark ? 'rgba(103, 232, 249, 0.4)' : 'rgba(14, 116, 144, 0.32)'}
          strokeWidth="1.4"
          strokeDasharray="6 4"
        />

        {/* South-West BP Expansion District Zoning Block (7 Plots) */}
        <rect
          x={840}
          y={1198}
          width={560}
          height={276}
          rx={12}
          fill={isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(254, 243, 199, 0.48)'}
          stroke={isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(217, 119, 6, 0.42)'}
          strokeWidth="2"
          strokeDasharray="8 5"
        />

        {/* 7 Active FDE Urban District Block Pavements */}
        {memberMetrics.map((mm) => {
          if (!mm.sector) return null;
          const { member, tasks: mTasks, sector } = mm;
          const { parcel } = sector;
          const isZoneFocused =
            hoveredMemberId === member.id ||
            hoveredResourceMemberId === member.id ||
            (selected?.type === 'member' && selected.id === member.id);
          const isBp = member.teamGroup === '业务 BP 组';
          let zoneHasCritical = false;
          let zoneHasWarning = false;
          for (const t of mTasks) {
            const p = projectById.get(t.projectId);
            if (p?.status === 'critical') zoneHasCritical = true;
            else if (p?.status === 'warning') zoneHasWarning = true;
          }

          const fillColor = isDark
            ? isZoneFocused
              ? 'rgba(34, 211, 238, 0.16)'
              : zoneHasCritical
              ? 'rgba(239, 68, 68, 0.14)'
              : zoneHasWarning
              ? 'rgba(245, 158, 11, 0.11)'
              : isBp
              ? 'rgba(245, 158, 11, 0.07)'
              : 'rgba(30, 58, 138, 0.22)'
            : isZoneFocused
            ? 'rgba(37, 99, 235, 0.10)'
            : zoneHasCritical
            ? 'rgba(254, 226, 226, 0.55)'
            : zoneHasWarning
            ? 'rgba(254, 243, 199, 0.48)'
            : isBp
            ? 'rgba(255, 251, 235, 0.65)'
            : 'rgba(255, 255, 255, 0.65)';

          const strokeColor = isDark
            ? isZoneFocused
              ? '#22D3EE'
              : zoneHasCritical
              ? 'rgba(248, 113, 113, 0.65)'
              : zoneHasWarning
              ? 'rgba(251, 191, 36, 0.52)'
              : 'rgba(56, 189, 248, 0.3)'
            : isZoneFocused
            ? '#2563EB'
            : zoneHasCritical
            ? 'rgba(220, 38, 38, 0.5)'
            : zoneHasWarning
            ? 'rgba(217, 119, 6, 0.42)'
            : 'rgba(148, 163, 184, 0.55)';

          return (
            <rect
              key={`district-parcel-${member.id}`}
              x={parcel.x}
              y={parcel.y}
              width={parcel.width}
              height={parcel.height}
              rx={10}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={isZoneFocused ? 2.4 : 1.5}
              strokeDasharray={isZoneFocused ? undefined : '6 4'}
            />
          );
        })}
      </svg>

      {/* Street-Corner District Nameplates */}
      {memberMetrics.map((mm) => {
        if (!mm.sector) return null;
        const { member, tasks: mTasks, sector } = mm;
        const isZoneFocused =
          hoveredMemberId === member.id ||
          hoveredResourceMemberId === member.id ||
          (selected?.type === 'member' && selected.id === member.id);
        const zoneHasCritical = mTasks.some(
          (t) => projectById.get(t.projectId)?.status === 'critical',
        );
        const isBp = member.teamGroup === '业务 BP 组';
        return (
          <div
            key={`district-label-${member.id}`}
            className="iso-billboard pointer-events-none"
            style={
              {
                position: 'absolute',
                left: `${sector.parcel.labelX}px`,
                top: `${sector.parcel.labelY}px`,
                '--bb-z': '6px',
              } as React.CSSProperties
            }
          >
            <span
              className={`text-[10px] font-semibold tracking-tight whitespace-nowrap ${
                isDark
                  ? isZoneFocused
                    ? 'text-cyan-200'
                    : zoneHasCritical
                    ? 'text-red-300'
                    : isBp
                    ? 'text-amber-300'
                    : 'text-slate-300/85'
                  : isZoneFocused
                  ? 'text-blue-700'
                  : zoneHasCritical
                  ? 'text-red-700'
                  : isBp
                  ? 'text-amber-800/90'
                  : 'text-slate-600/90'
              }`}
            >
              {sector.parcel.districtLabel}
            </span>
          </div>
        );
      })}

      {/* SW Expansion District Sign */}
      <div
        className="iso-billboard pointer-events-none"
        style={
          {
            position: 'absolute',
            left: '905px',
            top: '1212px',
            '--bb-z': '6px',
          } as React.CSSProperties
        }
      >
        <span
          className={`text-[10.5px] font-semibold whitespace-nowrap ${
            isDark ? 'text-amber-300' : 'text-amber-800'
          }`}
        >
          业务 BP 扩编新区 · 7 规划地块
        </span>
      </div>

      {/* Urban Park 2.5D Low-Poly Trees */}
      {URBAN_PARKS.map((park, pIdx) =>
        park.trees.map((tree, tIdx) => (
          <div
            key={`park-tree-${pIdx}-${tIdx}`}
            className="pointer-events-none"
            style={{
              position: 'absolute',
              left: `${park.x + tree.x}px`,
              top: `${park.y + tree.y}px`,
              width: '20px',
              height: '20px',
              zIndex: 4,
              transformStyle: 'preserve-3d',
            }}
          >
            <ExtrudedBox
              width={6}
              depth={6}
              height={9}
              baseZ={0}
              topColor="#78350F"
              southColor="#78350F"
              eastColor="#451A03"
            />
            <div
              style={{
                position: 'absolute',
                left: '-6px',
                top: '-6px',
                width: '18px',
                height: '18px',
                transformStyle: 'preserve-3d',
              }}
            >
              <ExtrudedBox
                width={18}
                depth={18}
                height={15}
                baseZ={8}
                topColor={isDark ? '#15803D' : '#86EFAC'}
                southColor={isDark ? '#166534' : '#22C55E'}
                eastColor={isDark ? '#14532D' : '#15803D'}
                borderColor={isDark ? 'rgba(74, 222, 128, 0.3)' : 'rgba(21, 128, 61, 0.35)'}
              />
            </div>
          </div>
        )),
      )}

      {/* Peripheral 2.5D City Skyline Context Towers */}
      {PERIPHERAL_SKYLINE.map((bldg, idx) => {
        const pal = getFacadePalette(bldg.tone);
        const shadow = castVec(bldg.h, 0);
        return (
          <div
            key={`skyline-bldg-${idx}`}
            className="pointer-events-none"
            style={{
              position: 'absolute',
              left: `${bldg.x}px`,
              top: `${bldg.y}px`,
              width: `${bldg.w}px`,
              height: `${bldg.d}px`,
              zIndex: 4,
              opacity: isDark ? 0.88 : 0.78,
              transformStyle: 'preserve-3d',
            }}
          >
            <div
              className="absolute inset-0 rounded-xs pointer-events-none"
              style={{
                backgroundColor: ambientLight.umbraColor,
                boxShadow: `0 0 ${shadow.blur * 2}px ${Math.round(shadow.blur * 0.3)}px ${ambientLight.umbraColor}`,
                transform: `translate3d(${shadow.dx}px, ${shadow.dy}px, 1px)`,
              }}
            />
            <ExtrudedBox
              width={bldg.w}
              depth={bldg.d}
              height={bldg.h}
              baseZ={0}
              topColor={pal.top}
              southColor={pal.south}
              eastColor={pal.east}
              borderColor={isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(148, 163, 184, 0.45)'}
              sideBackgroundImage={pal.windowBand}
            />
          </div>
        );
      })}
    </>
  );
});
