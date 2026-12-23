import { AiAgentWorker, FdeMember, FdeProject } from '../../types/fde';
import { MemberMetrics } from '../../utils/fdeMetrics';

export const BOARD_W = 2800;
export const BOARD_H = 2200;
export const TOWER_CENTER = { x: 1400, y: 1100 } as const;

export const FIXED_25D_CAMERA = {
  rotX: 50,
  rotZ: -26,
  panX: 0,
  panY: 0,
} as const;

export function polarToBoard(radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round(TOWER_CENTER.x + radius * Math.cos(rad)),
    y: Math.round(TOWER_CENTER.y + radius * Math.sin(rad)),
  };
}

export * from './sceneLighting';

export interface BpDormantPitPlacement {
  x: number;
  y: number;
  shortLabel: string;
  tier: 'outer' | 'inner';
  ringLink: { x: number; y: number };
}

// South-West Urban Expansion District (7 spacious rectangular city development plots)
export const BP_DORMANT_PIT_LAYOUT: Record<string, BpDormantPitPlacement> = {
  'bp-sales': {
    x: 960,
    y: 1225,
    shortLabel: '销售+大客户',
    tier: 'inner',
    ringLink: { x: 960, y: 1190 },
  },
  'bp-efficiency': {
    x: 1115,
    y: 1245,
    shortLabel: '服务效能+流程',
    tier: 'inner',
    ringLink: { x: 1115, y: 1190 },
  },
  'bp-marketing': {
    x: 1265,
    y: 1280,
    shortLabel: '市场+技营+营收',
    tier: 'inner',
    ringLink: { x: 1265, y: 1190 },
  },
  'bp-legal': {
    x: 920,
    y: 1345,
    shortLabel: '法务风控+合规',
    tier: 'outer',
    ringLink: { x: 920, y: 1300 },
  },
  'bp-finance': {
    x: 1075,
    y: 1365,
    shortLabel: '财务支持部',
    tier: 'outer',
    ringLink: { x: 1075, y: 1300 },
  },
  'bp-asset': {
    x: 1230,
    y: 1385,
    shortLabel: '资产管理部',
    tier: 'outer',
    ringLink: { x: 1230, y: 1300 },
  },
  'bp-procurement': {
    x: 1355,
    y: 1420,
    shortLabel: '采购支持部',
    tier: 'outer',
    ringLink: { x: 1355, y: 1300 },
  },
};

export interface CityBlockParcel {
  x: number;
  y: number;
  width: number;
  height: number;
  labelX: number;
  labelY: number;
  districtLabel: string;
}

export interface MemberSectorLayout {
  gridPos: { x: number; y: number };
  resourceMinePos: { x: number; y: number };
  parcel: CityBlockParcel;
}

export const CANONICAL_MEMBER_SECTORS: Record<string, MemberSectorLayout> = {
  'fde-cunzhong': {
    gridPos: { x: 990, y: 770 },
    resourceMinePos: { x: 1035, y: 905 },
    parcel: {
      x: 895,
      y: 705,
      width: 315,
      height: 265,
      labelX: 920,
      labelY: 718,
      districtLabel: '存中街区 · 海外 BP',
    },
  },
  'fde-chuke': {
    gridPos: { x: 880, y: 1020 },
    resourceMinePos: { x: 960, y: 1115 },
    parcel: {
      x: 815,
      y: 965,
      width: 345,
      height: 210,
      labelX: 836,
      labelY: 978,
      districtLabel: '楚客街区 · 产研数 BP',
    },
  },
  'fde-mingan': {
    gridPos: { x: 1330, y: 730 },
    resourceMinePos: { x: 1275, y: 865 },
    parcel: {
      x: 1215,
      y: 675,
      width: 335,
      height: 265,
      labelX: 1238,
      labelY: 688,
      districtLabel: '明安科技园 · 峰哥',
    },
  },
  'fde-jiding': {
    gridPos: { x: 1710, y: 815 },
    resourceMinePos: { x: 1805, y: 945 },
    parcel: {
      x: 1585,
      y: 750,
      width: 300,
      height: 270,
      labelX: 1608,
      labelY: 763,
      districtLabel: '基定法务区 · 诉讼',
    },
  },
  'fde-moke': {
    gridPos: { x: 1875, y: 1100 },
    resourceMinePos: { x: 1835, y: 1225 },
    parcel: {
      x: 1630,
      y: 1030,
      width: 325,
      height: 250,
      labelX: 1652,
      labelY: 1043,
      districtLabel: '墨轲交付区 · 交付',
    },
  },
  'fde-tianheng': {
    gridPos: { x: 1760, y: 1345 },
    resourceMinePos: { x: 1810, y: 1445 },
    parcel: {
      x: 1565,
      y: 1200,
      width: 325,
      height: 300,
      labelX: 1588,
      labelY: 1213,
      districtLabel: '田横运维区 · 报修',
    },
  },
  'fde-lifu': {
    gridPos: { x: 1505, y: 1460 },
    resourceMinePos: { x: 1600, y: 1390 },
    parcel: {
      x: 1380,
      y: 1265,
      width: 280,
      height: 255,
      labelX: 1402,
      labelY: 1278,
      districtLabel: '立夫企微区 · 助手',
    },
  },
};

export const CANONICAL_PROJECT_POS: Record<string, { x: number; y: number }> = {
  'proj-bp-overseas': { x: 1140, y: 850 },
  'proj-bp-rnd': { x: 1070, y: 1030 },
  'proj-ai-fengge': { x: 1455, y: 845 },
  'proj-ai-lawsuit': { x: 1655, y: 955 },
  'proj-ai-delivery': { x: 1715, y: 1115 },
  'proj-ai-repair': { x: 1630, y: 1245 },
  'proj-ai-wecom': { x: 1435, y: 1320 },
};

export const CANONICAL_AGENT_POS: Record<string, { x: number; y: number }> = {
  'agent-fengyi': { x: 1255, y: 995 },
  'agent-fenger': { x: 1545, y: 995 },
  'agent-fengsan': { x: 1545, y: 1205 },
  'agent-fengsi': { x: 1255, y: 1185 },
};

export function resolveStageLayout(
  projects: FdeProject[],
  memberMetrics: MemberMetrics[],
  aiAgents: AiAgentWorker[],
) {
  let extraMemberIdx = 0;
  const resolvedMemberMetrics: Array<
    MemberMetrics & { sector?: MemberSectorLayout }
  > = memberMetrics.map((mm) => {
    const canonical = CANONICAL_MEMBER_SECTORS[mm.member.id];
    if (canonical) {
      return {
        ...mm,
        sector: canonical,
        member: {
          ...mm.member,
          gridPos: canonical.gridPos,
          resourceMinePos: canonical.resourceMinePos,
          resourceMineName: mm.member.resourceMineName.replace('矿场', '资料站'),
        },
      };
    }
    const col = extraMemberIdx % 3;
    const row = Math.floor(extraMemberIdx / 3);
    extraMemberIdx += 1;
    const gridPos = { x: 1020 + col * 240, y: 630 - row * 180 };
    const resourceMinePos = { x: gridPos.x + 80, y: gridPos.y + 70 };
    return {
      ...mm,
      sector: {
        gridPos,
        resourceMinePos,
        parcel: {
          x: gridPos.x - 90,
          y: gridPos.y - 60,
          width: 220,
          height: 170,
          labelX: gridPos.x - 75,
          labelY: gridPos.y - 46,
          districtLabel: `${mm.member.name}街区`,
        },
      },
      member: {
        ...mm.member,
        gridPos,
        resourceMinePos,
      },
    };
  });

  let extraProjIdx = 0;
  const resolvedProjects: FdeProject[] = projects.map((p) => {
    const canonical = CANONICAL_PROJECT_POS[p.id];
    if (canonical) {
      return { ...p, gridPos: canonical };
    }
    const extraAngle = 210 + extraProjIdx * 36;
    extraProjIdx += 1;
    return { ...p, gridPos: polarToBoard(340, extraAngle) };
  });

  const resolvedAgents: AiAgentWorker[] = aiAgents.map((a, idx) => ({
    ...a,
    gridPos:
      CANONICAL_AGENT_POS[a.id] ?? polarToBoard(200, 160 + idx * 72),
  }));

  return {
    resolvedProjects,
    resolvedMemberMetrics,
    resolvedAgents,
  };
}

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

// Smooth avenue-following quadratic route toward Central Knowledge Skyscraper
export function getCityAvenueRoute(
  from: { x: number; y: number },
  preferHorizontalFirst: boolean,
) {
  const cornerX = preferHorizontalFirst ? TOWER_CENTER.x : from.x;
  const cornerY = preferHorizontalFirst ? from.y : TOWER_CENTER.y;
  const midX = (from.x + TOWER_CENTER.x) / 2;
  const midY = (from.y + TOWER_CENTER.y) / 2;
  const cx = Math.round(midX * 0.42 + cornerX * 0.58);
  const cy = Math.round(midY * 0.42 + cornerY * 0.58);

  return {
    p0: from,
    ctrl: { x: cx, y: cy },
    p1: TOWER_CENTER,
    forwardPath: `M ${from.x} ${from.y} Q ${cx} ${cy} ${TOWER_CENTER.x} ${TOWER_CENTER.y}`,
    returnPath: `M ${TOWER_CENTER.x} ${TOWER_CENTER.y} Q ${cx} ${cy} ${from.x} ${from.y}`,
  };
}

export function getProjectRouteCoords(project: FdeProject) {
  const horizontalFirst =
    project.id === 'proj-bp-overseas' ||
    project.id === 'proj-ai-fengge' ||
    project.id === 'proj-ai-repair' ||
    project.id === 'proj-ai-wecom';
  return getCityAvenueRoute(project.gridPos, horizontalFirst);
}

export function getResourceMineRouteCoords(member: FdeMember) {
  const horizontalFirst =
    member.id === 'fde-cunzhong' ||
    member.id === 'fde-mingan' ||
    member.id === 'fde-tianheng' ||
    member.id === 'fde-lifu';
  return getCityAvenueRoute(member.resourceMinePos, !horizontalFirst);
}

export function getMoleToProjectPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const mx = Math.round((from.x + to.x) / 2 * 0.45 + to.x * 0.55);
  const my = Math.round((from.y + to.y) / 2 * 0.45 + from.y * 0.55);
  return `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;
}

export function getMoleToResourcePath(member: FdeMember) {
  const from = member.gridPos;
  const to = member.resourceMinePos;
  const mx = Math.round((from.x + to.x) / 2 * 0.45 + from.x * 0.55);
  const my = Math.round((from.y + to.y) / 2 * 0.45 + to.y * 0.55);
  return `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;
}
