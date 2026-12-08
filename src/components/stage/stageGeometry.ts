import { FdeMember, FdeProject } from '../../types/fde';

export const BOARD_W = 1320;
export const BOARD_H = 1320;
export const TOWER_CENTER = { x: 660, y: 660 } as const;

export const FIXED_25D_CAMERA = {
  rotX: 50,
  rotZ: -30,
  panX: 0,
  panY: 22,
} as const;

export type AmbientState = 'critical' | 'warning' | 'nominal';
export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export const TIME_PHASE_LABEL: Record<TimeOfDayPhase, string> = {
  dawn: '黎明',
  day: '白昼',
  dusk: '黄昏',
  night: '深夜',
};

export function getTimeOfDayPhase(date: Date): TimeOfDayPhase {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 19) return 'dusk';
  return 'night';
}

export interface AmbientLightingConfig {
  swatchColor: string;
  viewportBg: string;
  viewportOverlay: string;
  slabBg: string;
  slabBorder: string;
  slabWash: string;
  slabRimShadow: string;
  umbraColor: string;
  penumbraColor: string;
  towerUmbraColor: string;
}

export interface SceneLightingConfig extends AmbientLightingConfig {
  isDarkScene: boolean;
  isLowLight: boolean;
  trackGlowOpacity: number;
  trackGlowColor: string;
  trackCoreColor: string;
  trackBedColor: string;
  trackSleeperColor: string;
  trackRailColor: string;
  sunAzimuthOffsetDeg: number;
  sunLengthScale: number;
}

export const AMBIENT_LIGHTING: Record<AmbientState, AmbientLightingConfig> = {
  critical: {
    swatchColor: '#DC2626',
    viewportBg: '#EFE4E1',
    viewportOverlay:
      'radial-gradient(circle at 22% 18%, rgba(248, 113, 113, 0.26) 0%, rgba(251, 146, 60, 0.14) 38%, rgba(235, 222, 218, 0.92) 74%, rgba(214, 198, 194, 1) 100%), linear-gradient(to right, rgba(153, 27, 27, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(153, 27, 27, 0.08) 1px, transparent 1px)',
    slabBg: '#F7F1EE',
    slabBorder: '#C7A9A3',
    slabWash:
      'radial-gradient(ellipse at 22% 18%, rgba(254, 202, 202, 0.44) 0%, rgba(254, 215, 170, 0.24) 42%, rgba(127, 29, 29, 0.07) 100%)',
    slabRimShadow:
      '0 40px 76px -18px rgba(69, 10, 10, 0.34), 0 12px 0 0 #C4ABA6, 0 22px 0 0 #8F7671',
    umbraColor: 'rgba(69, 22, 28, 0.27)',
    penumbraColor: 'rgba(153, 27, 27, 0.14)',
    towerUmbraColor: 'rgba(67, 24, 34, 0.30)',
  },
  warning: {
    swatchColor: '#D97706',
    viewportBg: '#F1ECE1',
    viewportOverlay:
      'radial-gradient(circle at 22% 18%, rgba(251, 191, 36, 0.24) 0%, rgba(245, 158, 11, 0.11) 38%, rgba(235, 228, 214, 0.94) 74%, rgba(217, 207, 189, 1) 100%), linear-gradient(to right, rgba(146, 64, 14, 0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(146, 64, 14, 0.07) 1px, transparent 1px)',
    slabBg: '#F7F3EA',
    slabBorder: '#C9B99B',
    slabWash:
      'radial-gradient(ellipse at 22% 18%, rgba(253, 230, 138, 0.4) 0%, rgba(254, 243, 199, 0.22) 45%, rgba(120, 53, 15, 0.05) 100%)',
    slabRimShadow:
      '0 38px 72px -18px rgba(66, 39, 12, 0.28), 0 12px 0 0 #C9BCA6, 0 22px 0 0 #8E806A',
    umbraColor: 'rgba(68, 45, 18, 0.24)',
    penumbraColor: 'rgba(180, 83, 9, 0.12)',
    towerUmbraColor: 'rgba(58, 42, 24, 0.26)',
  },
  nominal: {
    swatchColor: '#0891B2',
    viewportBg: '#EAEFF2',
    viewportOverlay:
      'radial-gradient(circle at 22% 18%, rgba(103, 232, 249, 0.24) 0%, rgba(56, 189, 248, 0.12) 38%, rgba(230, 237, 241, 0.94) 74%, rgba(206, 217, 224, 1) 100%), linear-gradient(to right, rgba(15, 118, 110, 0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 118, 110, 0.07) 1px, transparent 1px)',
    slabBg: '#F4F7F8',
    slabBorder: '#A7BCC4',
    slabWash:
      'radial-gradient(ellipse at 22% 18%, rgba(165, 243, 252, 0.36) 0%, rgba(224, 242, 254, 0.24) 45%, rgba(14, 116, 144, 0.05) 100%)',
    slabRimShadow:
      '0 38px 72px -18px rgba(15, 42, 56, 0.24), 0 12px 0 0 #B6C3CA, 0 22px 0 0 #7E8E98',
    umbraColor: 'rgba(15, 35, 48, 0.22)',
    penumbraColor: 'rgba(8, 145, 178, 0.12)',
    towerUmbraColor: 'rgba(14, 52, 72, 0.26)',
  },
};

export function resolveSceneLighting(
  ambientState: AmbientState,
  timeLightingEnabled: boolean,
  now: Date,
): { lighting: SceneLightingConfig; phase: TimeOfDayPhase } {
  const base = AMBIENT_LIGHTING[ambientState];
  const phase = getTimeOfDayPhase(now);

  if (!timeLightingEnabled) {
    return {
      phase,
      lighting: {
        ...base,
        isDarkScene: false,
        isLowLight: false,
        trackGlowOpacity: 0,
        trackGlowColor: '#06B6D4',
        trackCoreColor: '#EDE8DC',
        trackBedColor: '#475569',
        trackSleeperColor: '#78716C',
        trackRailColor: '#94A3B8',
        sunAzimuthOffsetDeg: 0,
        sunLengthScale: 1,
      },
    };
  }

  const hourFloat = now.getHours() + now.getMinutes() / 60;
  // Sweep solar/lunar azimuth smoothly across 24h cycle
  const sunAzimuthOffsetDeg = Math.round(((hourFloat - 12) / 12) * 52);

  if (phase === 'night') {
    const criticalRim =
      ambientState === 'critical'
        ? 'rgba(239, 68, 68, 0.18)'
        : ambientState === 'warning'
        ? 'rgba(245, 158, 11, 0.14)'
        : 'rgba(34, 211, 238, 0.18)';
    return {
      phase,
      lighting: {
        swatchColor: '#22D3EE',
        viewportBg: '#060B16',
        viewportOverlay: `radial-gradient(circle at 50% 48%, rgba(14, 116, 144, 0.24) 0%, rgba(15, 23, 42, 0.72) 52%, rgba(2, 6, 23, 0.98) 100%), radial-gradient(circle at 20% 16%, ${criticalRim} 0%, transparent 45%), linear-gradient(to right, rgba(56, 189, 248, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.08) 1px, transparent 1px)`,
        slabBg: '#0F182A',
        slabBorder: ambientState === 'critical' ? '#7F1D1D' : '#26415E',
        slabWash: `radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.18) 0%, rgba(15, 23, 42, 0.2) 56%, rgba(2, 6, 23, 0.56) 100%)`,
        slabRimShadow:
          '0 46px 90px -16px rgba(2, 6, 23, 0.92), 0 0 42px rgba(6, 182, 212, 0.14), 0 12px 0 0 #1B2A42, 0 22px 0 0 #0A1220',
        umbraColor: 'rgba(2, 6, 23, 0.64)',
        penumbraColor: 'rgba(8, 145, 178, 0.28)',
        towerUmbraColor: 'rgba(2, 6, 23, 0.74)',
        isDarkScene: true,
        isLowLight: true,
        trackGlowOpacity: 0.58,
        trackGlowColor: '#22D3EE',
        trackCoreColor: '#A5F3FC',
        trackBedColor: '#0E7490',
        trackSleeperColor: '#164E63',
        trackRailColor: '#67E8F9',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.24,
      },
    };
  }

  if (phase === 'dusk') {
    return {
      phase,
      lighting: {
        swatchColor: '#F59E0B',
        viewportBg: '#231D30',
        viewportOverlay:
          'radial-gradient(circle at 18% 22%, rgba(251, 146, 60, 0.28) 0%, rgba(168, 85, 247, 0.12) 38%, rgba(24, 24, 38, 0.92) 78%, rgba(15, 18, 32, 1) 100%), linear-gradient(to right, rgba(251, 191, 36, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.06) 1px, transparent 1px)',
        slabBg: '#232232',
        slabBorder: '#5B4B66',
        slabWash:
          'radial-gradient(ellipse at 20% 20%, rgba(251, 191, 36, 0.24) 0%, rgba(34, 211, 238, 0.10) 48%, rgba(15, 23, 42, 0.44) 100%)',
        slabRimShadow:
          '0 42px 84px -18px rgba(10, 8, 22, 0.78), 0 12px 0 0 #342F47, 0 22px 0 0 #1C192A',
        umbraColor: 'rgba(10, 8, 24, 0.54)',
        penumbraColor: 'rgba(217, 119, 6, 0.22)',
        towerUmbraColor: 'rgba(10, 8, 24, 0.62)',
        isDarkScene: true,
        isLowLight: true,
        trackGlowOpacity: 0.36,
        trackGlowColor: '#22D3EE',
        trackCoreColor: '#CFFAFE',
        trackBedColor: '#155E75',
        trackSleeperColor: '#475569',
        trackRailColor: '#67E8F9',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.32,
      },
    };
  }

  if (phase === 'dawn') {
    return {
      phase,
      lighting: {
        ...base,
        swatchColor: '#F97316',
        viewportBg: '#EFE5DF',
        viewportOverlay:
          'radial-gradient(circle at 82% 20%, rgba(251, 146, 60, 0.26) 0%, rgba(253, 186, 116, 0.16) 36%, rgba(236, 226, 222, 0.94) 76%, rgba(215, 203, 199, 1) 100%), linear-gradient(to right, rgba(180, 83, 9, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(180, 83, 9, 0.06) 1px, transparent 1px)',
        slabBg: '#F6EFEA',
        slabBorder: '#CBB3A7',
        slabWash:
          'radial-gradient(ellipse at 80% 20%, rgba(254, 215, 170, 0.44) 0%, rgba(254, 205, 211, 0.22) 45%, rgba(120, 53, 15, 0.05) 100%)',
        isDarkScene: false,
        isLowLight: false,
        trackGlowOpacity: 0.12,
        trackGlowColor: '#06B6D4',
        trackCoreColor: '#EDE8DC',
        trackBedColor: '#475569',
        trackSleeperColor: '#78716C',
        trackRailColor: '#94A3B8',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.28,
      },
    };
  }

  // Day phase: bright daylight + real sun position
  return {
    phase,
    lighting: {
      ...base,
      isDarkScene: false,
      isLowLight: false,
      trackGlowOpacity: 0,
      trackGlowColor: '#06B6D4',
      trackCoreColor: '#EDE8DC',
      trackBedColor: '#475569',
      trackSleeperColor: '#78716C',
      trackRailColor: '#94A3B8',
      sunAzimuthOffsetDeg,
      sunLengthScale: 0.92,
    },
  };
}

export interface BpDormantPitPlacement {
  x: number;
  y: number;
  shortLabel: string;
  ringLink: { x: number; y: number };
}

export const BP_DORMANT_PIT_LAYOUT: Record<string, BpDormantPitPlacement> = {
  'bp-legal': {
    x: 236,
    y: 858,
    shortLabel: '法务合规',
    ringLink: { x: 300, y: 848 },
  },
  'bp-finance': {
    x: 286,
    y: 942,
    shortLabel: '财务支持',
    ringLink: { x: 345, y: 920 },
  },
  'bp-asset': {
    x: 353,
    y: 1013,
    shortLabel: '资产管理',
    ringLink: { x: 398, y: 974 },
  },
  'bp-procurement': {
    x: 433,
    y: 1069,
    shortLabel: '采购支持',
    ringLink: { x: 462, y: 1016 },
  },
  'bp-sales': {
    x: 382,
    y: 814,
    shortLabel: '销售大客户',
    ringLink: { x: 326, y: 882 },
  },
  'bp-efficiency': {
    x: 435,
    y: 885,
    shortLabel: '服务效能',
    ringLink: { x: 374, y: 948 },
  },
  'bp-marketing': {
    x: 506,
    y: 938,
    shortLabel: '市场技营',
    ringLink: { x: 438, y: 1002 },
  },
};

export function createShadowProjector(
  rotX: number,
  rotZ: number,
  azimuthOffsetDeg = 0,
  lengthScale = 1,
) {
  const lightAzimuthRad = ((-rotZ + 12 + azimuthOffsetDeg) * Math.PI) / 180;
  const sunTiltScale = Math.max(0.55, Math.min(1.42, (rotX / 48) * lengthScale));
  const shadowDxPerPx = Math.cos(lightAzimuthRad) * 0.42 * sunTiltScale;
  const shadowDyPerPx = Math.sin(lightAzimuthRad) * 0.42 * sunTiltScale;

  return (heightPx: number, liftPx = 0) => ({
    dx: Number(((heightPx + liftPx) * shadowDxPerPx).toFixed(1)),
    dy: Number(((heightPx + liftPx) * shadowDyPerPx).toFixed(1)),
    blur: Math.round(4 + (heightPx + liftPx) * 0.055),
  });
}

export function getRadialCurvedRoute(
  from: { x: number; y: number },
  bendSignedPx: number,
) {
  const dx = TOWER_CENTER.x - from.x;
  const dy = TOWER_CENTER.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const cx = Math.round((from.x + TOWER_CENTER.x) / 2 + nx * bendSignedPx);
  const cy = Math.round((from.y + TOWER_CENTER.y) / 2 + ny * bendSignedPx);

  return {
    p0: from,
    ctrl: { x: cx, y: cy },
    p1: TOWER_CENTER,
    forwardPath: `M ${from.x} ${from.y} Q ${cx} ${cy} ${TOWER_CENTER.x} ${TOWER_CENTER.y}`,
    returnPath: `M ${TOWER_CENTER.x} ${TOWER_CENTER.y} Q ${cx} ${cy} ${from.x} ${from.y}`,
  };
}

export function getProjectRouteCoords(project: FdeProject) {
  const bend =
    project.id === 'proj-bp-overseas' ||
    project.id === 'proj-ai-fengge' ||
    project.id === 'proj-ai-delivery' ||
    project.id === 'proj-ai-repair'
      ? 26
      : -26;
  return getRadialCurvedRoute(project.gridPos, bend);
}

export function getResourceMineRouteCoords(member: FdeMember) {
  const bend =
    member.id === 'fde-cunzhong' ||
    member.id === 'fde-mingan' ||
    member.id === 'fde-moke' ||
    member.id === 'fde-tianheng'
      ? -26
      : 26;
  return getRadialCurvedRoute(member.resourceMinePos, bend);
}

export function getMoleToProjectPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const mx = Math.round((from.x + to.x) / 2 + (-dy / len) * 16);
  const my = Math.round((from.y + to.y) / 2 + (dx / len) * 16);
  return `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;
}

export function getMoleToResourcePath(member: FdeMember) {
  const from = member.gridPos;
  const to = member.resourceMinePos;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const mx = Math.round((from.x + to.x) / 2 - (-dy / len) * 16);
  const my = Math.round((from.y + to.y) / 2 - (dx / len) * 16);
  return `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;
}
