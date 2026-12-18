import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CalendarRange,
  CheckSquare,
  Edit3,
  GitBranch,
  Inbox,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  Square,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import {
  FdeGroup,
  FdeMember,
  GoalStatus,
  OkrCanvasNode,
  OkrKpiMetric,
  OkrLevel,
  OpenGlobalContextMenuFn,
  RawRequirement,
} from '../types/fde';
import { GOAL_STATUS_LABEL, GOAL_STATUS_TEXT_COLOR } from '../config/enums';
import { MoleCharacterSvg } from './MoleCharacterSvg';

interface OkrCanvasViewProps {
  nodes: OkrCanvasNode[];
  members: FdeMember[];
  requirements: RawRequirement[];
  onAddNode: (node: Omit<OkrCanvasNode, 'id'>) => OkrCanvasNode;
  onUpdateNode: (nodeId: string, patch: Partial<OkrCanvasNode>) => void;
  onUpdateNodesPositions: (
    updates: Array<{ id: string; position: { x: number; y: number } }>,
  ) => void;
  onDeleteNode: (nodeId: string) => void;
  onNavigateToRequirements: () => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onCloseContextMenu?: () => void;
}

const NODE_WIDTH = 368;
const PORT_OFFSET_Y = 74;
const MIN_ZOOM = 0.16;
const MAX_ZOOM = 1.45;
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function estimateNodeHeight(node: OkrCanvasNode): number {
  const krHeight = Math.max(1, node.keyResults.length) * 26;
  const kpiHeight = Math.min(2, node.kpis.length) * 52;
  const reqHeight =
    node.level === 'personal' ? 42 + node.linkedRequirementIds.length * 26 : 0;
  return 185 + krHeight + kpiHeight + reqHeight;
}

const LEVEL_META: Record<
  OkrLevel,
  { label: string; borderClass: string; headerBg: string }
> = {
  center: {
    label: '中心 OKR · 年度',
    borderClass: 'border-accent-900',
    headerBg: 'bg-accent-950 text-text-white',
  },
  department: {
    label: '部门 OKR · 12月',
    borderClass: 'border-border-button-default border-t-2 border-t-accent-600',
    headerBg: 'bg-background-secondary-default/80 text-text-primary',
  },
  personal: {
    label: '个人 OKR · 12月',
    borderClass: 'border-border-button-default border-t-2 border-t-status-cyan-text',
    headerBg: 'bg-background-secondary-default/80 text-text-primary',
  },
};

function ProgressRing({
  pct,
  status,
  size = 24,
  dark = false,
}: {
  pct: number;
  status: GoalStatus;
  size?: number;
  dark?: boolean;
}) {
  const strokeWidth = 2.5;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;
  const strokeColor =
    status === 'at_risk'
      ? 'var(--color-text-error-primary)'
      : status === 'completed'
      ? 'var(--color-status-lime-text)'
      : status === 'in_progress'
      ? dark
        ? 'var(--color-accent-400)'
        : 'var(--color-accent-600)'
      : 'var(--color-text-tertiary)';
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="-rotate-90 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className={dark ? 'text-border-button-active' : 'text-border-button-default'}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function OkrCanvasView({
  nodes,
  members,
  requirements,
  onAddNode,
  onUpdateNode,
  onUpdateNodesPositions,
  onDeleteNode,
  onNavigateToRequirements,
  onOpenContextMenu,
  onCloseContextMenu,
}: OkrCanvasViewProps) {
  const currentYear = new Date().getFullYear();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const nodeElMapRef = useRef<Record<string, HTMLDivElement | null>>({});
  const legacyUpgradeAppliedRef = useRef(false);

  const [pan, setPan] = useState({ x: 24, y: 44 });
  const [zoom, setZoom] = useState(0.65);
  const [autoFitEnabled, setAutoFitEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeMonth, setActiveMonth] = useState<number | 'all'>(12);
  const [inspectorNodeId, setInspectorNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [viewportSize, setViewportSize] = useState({ width: 1200, height: 680 });
  const [availableHeight, setAvailableHeight] = useState<number | null>(null);
  const [isXlScreen, setIsXlScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true,
  );
  const [nodeHeights, setNodeHeights] = useState<Record<string, number>>({});

  // Inline card editing state
  const [editingTitleNodeId, setEditingTitleNodeId] = useState<string | null>(null);
  const [editingKr, setEditingKr] = useState<{ nodeId: string; krId: string } | null>(
    null,
  );
  const [inlineKrDrafts, setInlineKrDrafts] = useState<Record<string, string>>({});
  const krInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Inspector extra forms
  const [newKrText, setNewKrText] = useState('');
  const [newKpiName, setNewKpiName] = useState('');
  const [newKpiUnit, setNewKpiUnit] = useState('%');
  const [newKpiTarget, setNewKpiTarget] = useState(90);
  const [reqSelectId, setReqSelectId] = useState<string>('');

  // Pointer drag state for panning canvas or dragging nodes
  const dragRef = useRef<
    | {
        kind: 'pan';
        startClientX: number;
        startClientY: number;
        originPanX: number;
        originPanY: number;
      }
    | {
        kind: 'node';
        nodeId: string;
        startClientX: number;
        startClientY: number;
        originX: number;
        originY: number;
        moved: boolean;
      }
    | null
  >(null);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const reqMap = useMemo(
    () => new Map(requirements.map((r) => [r.id, r])),
    [requirements],
  );
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const visibleNodes = useMemo(() => {
    if (ownerFilter === 'ALL') return nodes;
    const matchedPersonal = nodes.filter(
      (n) => n.level === 'personal' && n.ownerMemberId === ownerFilter,
    );
    const keepIds = new Set<string>(matchedPersonal.map((n) => n.id));
    matchedPersonal.forEach((p) => {
      if (p.parentId) {
        keepIds.add(p.parentId);
        const dept = nodeMap.get(p.parentId);
        if (dept?.parentId) keepIds.add(dept.parentId);
      }
    });
    return nodes.filter((n) => keepIds.has(n.id));
  }, [nodes, ownerFilter, nodeMap]);

  const visibleNodeIds = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes],
  );

  const activeFocusNodeId = hoveredNodeId ?? inspectorNodeId;

  const focusedLineageIds = useMemo(() => {
    if (!activeFocusNodeId || !visibleNodeIds.has(activeFocusNodeId)) return null;
    const related = new Set<string>([activeFocusNodeId]);
    // Walk upstream
    let cur = nodeMap.get(activeFocusNodeId);
    while (cur?.parentId && visibleNodeIds.has(cur.parentId)) {
      related.add(cur.parentId);
      cur = nodeMap.get(cur.parentId);
    }
    // Walk downstream
    let added = true;
    while (added) {
      added = false;
      visibleNodes.forEach((n) => {
        if (n.parentId && related.has(n.parentId) && !related.has(n.id)) {
          related.add(n.id);
          added = true;
        }
      });
    }
    return related;
  }, [activeFocusNodeId, visibleNodeIds, visibleNodes, nodeMap]);

  const getNodeHeight = useCallback(
    (node: OkrCanvasNode) => nodeHeights[node.id] ?? estimateNodeHeight(node),
    [nodeHeights],
  );

  const edges = useMemo(() => {
    return visibleNodes
      .filter((n) => n.parentId && visibleNodeIds.has(n.parentId))
      .map((child) => {
        const parent = nodeMap.get(child.parentId!)!;
        const x1 = parent.position.x + NODE_WIDTH;
        const y1 = parent.position.y + PORT_OFFSET_Y;
        const x2 = child.position.x;
        const y2 = child.position.y + PORT_OFFSET_Y;

        // Detect if another card sits in the horizontal corridor between parent and child
        const blockingNode = visibleNodes.find((other) => {
          if (other.id === parent.id || other.id === child.id) return false;
          const otherLeft = other.position.x;
          const otherRight = other.position.x + NODE_WIDTH;
          if (otherRight <= x1 + 12 || otherLeft >= x2 - 12) return false;
          const otherTop = other.position.y;
          const otherBottom = other.position.y + getNodeHeight(other);
          return (
            otherTop <= Math.max(y1, y2) + 24 &&
            otherBottom >= Math.min(y1, y2) - 24
          );
        });

        let path: string;
        if (blockingNode) {
          const corridorY = Math.min(blockingNode.position.y, child.position.y) - 14;
          const entryX = Math.max(x1 + 28, blockingNode.position.x - 16);
          const exitX = Math.max(entryX + 20, x2 - 20);
          path = `M ${x1} ${y1} C ${x1 + 36} ${y1}, ${entryX - 28} ${corridorY}, ${entryX} ${corridorY} L ${exitX} ${corridorY} C ${exitX + 12} ${corridorY}, ${x2 - 14} ${y2}, ${x2} ${y2}`;
        } else {
          const dx = Math.max(76, Math.abs(x2 - x1) * 0.48);
          path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        }

        const highlighted = focusedLineageIds
          ? focusedLineageIds.has(parent.id) && focusedLineageIds.has(child.id)
          : false;
        const dimmed = Boolean(focusedLineageIds && !highlighted);
        return {
          id: `${parent.id}->${child.id}`,
          x1,
          y1,
          x2,
          y2,
          childLevel: child.level,
          path,
          highlighted,
          dimmed,
        };
      });
  }, [visibleNodes, visibleNodeIds, nodeMap, focusedLineageIds, getNodeHeight]);

  const inspectorNode = useMemo(
    () => (inspectorNodeId ? nodeMap.get(inspectorNodeId) ?? null : null),
    [inspectorNodeId, nodeMap],
  );

  const tierStats = useMemo(() => {
    const calc = (lvl: OkrLevel) => {
      const list = visibleNodes.filter((n) => n.level === lvl);
      const avg =
        list.length > 0
          ? Math.round(list.reduce((s, n) => s + n.progressPct, 0) / list.length)
          : 0;
      return { count: list.length, avg };
    };
    return {
      center: calc('center'),
      department: calc('department'),
      personal: calc('personal'),
    };
  }, [visibleNodes]);

  const tierCounts = useMemo(
    () => ({
      center: nodes.filter((n) => n.level === 'center').length,
      department: nodes.filter((n) => n.level === 'department').length,
      personal: nodes.filter((n) => n.level === 'personal').length,
    }),
    [nodes],
  );

  const tierLanes = useMemo(() => {
    const buildLane = (
      level: OkrLevel,
      defaultLeft: number,
      defaultWidth: number,
    ) => {
      const list = visibleNodes.filter((n) => n.level === level);
      if (list.length === 0) {
        return {
          left: defaultLeft,
          width: defaultWidth,
          headerLeft: defaultLeft + 12,
          headerWidth: defaultWidth - 24,
        };
      }
      let minX = Infinity;
      let maxX = -Infinity;
      list.forEach((n) => {
        minX = Math.min(minX, n.position.x);
        maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
      });
      const left = Math.round(minX - 12);
      const width = Math.max(NODE_WIDTH + 24, Math.round(maxX - minX + 24));
      return {
        left,
        width,
        headerLeft: left + 12,
        headerWidth: width - 24,
      };
    };

    return {
      center: buildLane('center', 20, 392),
      department: buildLane('department', 480, 392),
      personal: buildLane('personal', 940, 392),
    };
  }, [visibleNodes]);

  const worldBounds = useMemo(() => {
    if (visibleNodes.length === 0) {
      return { minX: 0, minY: -52, maxX: 1400, maxY: 820 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    visibleNodes.forEach((n) => {
      const h = getNodeHeight(n);
      minX = Math.min(minX, n.position.x - 16);
      minY = Math.min(minY, n.position.y - 54);
      maxX = Math.max(maxX, n.position.x + NODE_WIDTH + 16);
      maxY = Math.max(maxY, n.position.y + h + 24);
    });
    if (ownerFilter === 'ALL') {
      minX = Math.min(minX, tierLanes.center.left);
      maxX = Math.max(
        maxX,
        tierLanes.personal.left + tierLanes.personal.width,
        tierLanes.department.left + tierLanes.department.width,
      );
      minY = Math.min(minY, -48);
    }
    return { minX, minY, maxX, maxY };
  }, [visibleNodes, getNodeHeight, ownerFilter, tierLanes]);

  const computeFitTransform = useCallback(
    (rect: { width: number; height: number }, targetNodes: OkrCanvasNode[]) => {
      if (!rect.width || !rect.height || targetNodes.length === 0) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      targetNodes.forEach((n) => {
        const h = getNodeHeight(n);
        minX = Math.min(minX, n.position.x - 12);
        minY = Math.min(minY, n.position.y - 48);
        maxX = Math.max(maxX, n.position.x + NODE_WIDTH + 12);
        maxY = Math.max(maxY, n.position.y + h + 12);
      });
      if (ownerFilter === 'ALL' && targetNodes.length === visibleNodes.length) {
        minX = Math.min(minX, tierLanes.center.left);
        maxX = Math.max(
          maxX,
          tierLanes.personal.left + tierLanes.personal.width,
        );
        minY = Math.min(minY, -48);
      }

      const padX = Math.max(20, Math.min(44, Math.round(rect.width * 0.03)));
      const padTop = Math.max(16, Math.min(28, Math.round(rect.height * 0.035)));
      const padBottom = rect.width >= 640 ? 64 : 52;

      const contentW = Math.max(380, maxX - minX);
      const contentH = Math.max(280, maxY - minY);
      const availW = Math.max(200, rect.width - padX * 2);
      const availH = Math.max(180, rect.height - padTop - padBottom);

      const nextZoom = Number(
        Math.max(
          MIN_ZOOM,
          Math.min(1.15, Math.min(availW / contentW, availH / contentH)),
        ).toFixed(3),
      );

      const renderedW = contentW * nextZoom;
      const renderedH = contentH * nextZoom;
      const offsetX = Math.round((rect.width - renderedW) / 2 - minX * nextZoom);
      const centeredTop = padTop + Math.max(0, (availH - renderedH) / 2);
      const offsetY = Math.round(centeredTop - minY * nextZoom);
      return {
        zoom: nextZoom,
        pan: { x: offsetX, y: offsetY },
      };
    },
    [getNodeHeight, ownerFilter, visibleNodes.length, tierLanes],
  );

  const handleFitView = useCallback(() => {
    setAutoFitEnabled(true);
    if (!viewportRef.current || visibleNodes.length === 0) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const fit = computeFitTransform(rect, visibleNodes);
    if (fit) {
      setZoom(fit.zoom);
      setPan(fit.pan);
    }
  }, [visibleNodes, computeFitTransform]);

  const computeSmartLayoutPositions = useCallback(
    (
      sourceNodes: OkrCanvasNode[],
      twoColPersonal: boolean,
    ): Array<{ id: string; position: { x: number; y: number } }> => {
      const centerNodes = sourceNodes.filter((n) => n.level === 'center');
      const deptNodes = sourceNodes.filter((n) => n.level === 'department');
      const personalNodes = sourceNodes.filter((n) => n.level === 'personal');

      const ROW_GAP = 32;
      const COL_GAP = 32;
      const TIER_GAP = 92;
      const CENTER_X = 32;
      const DEPT_X = CENTER_X + NODE_WIDTH + TIER_GAP;
      const PERSONAL_X_A = DEPT_X + NODE_WIDTH + TIER_GAP;
      const PERSONAL_X_B = PERSONAL_X_A + NODE_WIDTH + COL_GAP;

      const posMap = new Map<string, { x: number; y: number }>();

      // Group personal nodes under their parent department in order
      const groupedPersonal: OkrCanvasNode[][] = [];
      const assignedPersonalIds = new Set<string>();
      deptNodes.forEach((d) => {
        const children = personalNodes.filter((p) => p.parentId === d.id);
        if (children.length > 0) {
          groupedPersonal.push(children);
          children.forEach((c) => assignedPersonalIds.add(c.id));
        }
      });
      const orphanPersonal = personalNodes.filter(
        (p) => !assignedPersonalIds.has(p.id),
      );
      if (orphanPersonal.length > 0) {
        groupedPersonal.push(orphanPersonal);
      }

      const useTwoCols = twoColPersonal && personalNodes.length >= 4;
      let cursorY = 20;
      const deptTargetY = new Map<string, number>();

      groupedPersonal.forEach((group) => {
        const parentId = group[0]?.parentId;
        if (parentId && !deptTargetY.has(parentId)) {
          deptTargetY.set(parentId, cursorY);
        }
        if (useTwoCols) {
          for (let i = 0; i < group.length; i += 2) {
            const leftNode = group[i];
            const rightNode = group[i + 1];
            posMap.set(leftNode.id, { x: PERSONAL_X_A, y: cursorY });
            let rowHeight = getNodeHeight(leftNode);
            if (rightNode) {
              posMap.set(rightNode.id, { x: PERSONAL_X_B, y: cursorY });
              rowHeight = Math.max(rowHeight, getNodeHeight(rightNode));
            }
            cursorY += rowHeight + ROW_GAP;
          }
        } else {
          group.forEach((p) => {
            posMap.set(p.id, { x: PERSONAL_X_A, y: cursorY });
            cursorY += getNodeHeight(p) + ROW_GAP;
          });
        }
      });

      // Place department nodes cleanly without vertical overlap
      let deptCursorY = 20;
      deptNodes.forEach((d) => {
        const preferredY = deptTargetY.get(d.id);
        const y =
          preferredY !== undefined ? Math.max(deptCursorY, preferredY) : deptCursorY;
        posMap.set(d.id, { x: DEPT_X, y });
        deptCursorY = y + getNodeHeight(d) + ROW_GAP;
      });

      // Center each center node vertically against its department children
      let centerCursorY = 20;
      centerNodes.forEach((c) => {
        const children = deptNodes.filter((d) => d.parentId === c.id);
        let y = centerCursorY;
        if (children.length > 0) {
          const firstPos = posMap.get(children[0].id);
          const lastChild = children[children.length - 1];
          const lastPos = posMap.get(lastChild.id);
          if (firstPos && lastPos) {
            const spanMid =
              (firstPos.y + lastPos.y + getNodeHeight(lastChild)) / 2;
            const idealY = Math.round(spanMid - getNodeHeight(c) / 2);
            y = Math.max(centerCursorY, idealY);
          }
        }
        posMap.set(c.id, { x: CENTER_X, y });
        centerCursorY = y + getNodeHeight(c) + ROW_GAP * 2;
      });

      return sourceNodes.map((n) => ({
        id: n.id,
        position: posMap.get(n.id) ?? n.position,
      }));
    },
    [getNodeHeight],
  );

  const handleAutoLayout = useCallback(() => {
    const useTwoCols =
      ownerFilter === 'ALL' &&
      viewportSize.width >= 720 &&
      viewportSize.width / Math.max(1, viewportSize.height) >= 1.1;
    const updates = computeSmartLayoutPositions(nodes, useTwoCols);
    onUpdateNodesPositions(updates);
    setAutoFitEnabled(true);
  }, [
    nodes,
    ownerFilter,
    viewportSize.width,
    viewportSize.height,
    computeSmartLayoutPositions,
    onUpdateNodesPositions,
  ]);

  // One-time seamless upgrade for legacy overlapping localStorage coordinates
  useEffect(() => {
    if (legacyUpgradeAppliedRef.current) return;
    legacyUpgradeAppliedRef.current = true;
    const chuke = nodes.find((n) => n.id === 'okr-p-chuke');
    const cunzhong = nodes.find((n) => n.id === 'okr-p-cunzhong');
    if (
      chuke &&
      cunzhong &&
      chuke.position.x === 920 &&
      chuke.position.y === 20 &&
      cunzhong.position.x === 920 &&
      cunzhong.position.y === 230
    ) {
      const updates = computeSmartLayoutPositions(nodes, true);
      onUpdateNodesPositions(updates);
    }
  }, [nodes, computeSmartLayoutPositions, onUpdateNodesPositions]);

  const handleFocusTier = useCallback(
    (level: OkrLevel) => {
      const el = viewportRef.current;
      const tierNodes = visibleNodes.filter((n) => n.level === level);
      if (!el || tierNodes.length === 0) return;
      const rect = el.getBoundingClientRect();
      const fit = computeFitTransform(rect, tierNodes);
      if (fit) {
        setAutoFitEnabled(false);
        setZoom(fit.zoom);
        setPan(fit.pan);
      }
    },
    [visibleNodes, computeFitTransform],
  );

  // Dynamically size outer canvas container to fill exact remaining screen height
  useLayoutEffect(() => {
    if (isFullscreen) {
      setAvailableHeight(null);
      return;
    }

    const measureContainer = () => {
      const xl = window.innerWidth >= 1280;
      setIsXlScreen(xl);
      const rootEl = rootRef.current;
      if (!rootEl) return;
      const rect = rootEl.getBoundingClientRect();
      const mainEl = rootEl.closest('main');
      const bottomPad = mainEl
        ? Math.max(12, Math.round(parseFloat(getComputedStyle(mainEl).paddingBottom) || 16))
        : 16;
      const nextH = Math.max(
        380,
        Math.floor(window.innerHeight - Math.max(0, rect.top) - bottomPad),
      );
      setAvailableHeight((prev) => (prev !== nextH ? nextH : prev));
    };

    measureContainer();
    window.addEventListener('resize', measureContainer);
    const ro = new ResizeObserver(measureContainer);
    ro.observe(document.body);
    return () => {
      window.removeEventListener('resize', measureContainer);
      ro.disconnect();
    };
  }, [isFullscreen, inspectorNodeId, activeMonth, ownerFilter]);

  // Measure real rendered card heights so bounds & auto-fit stay exact regardless of zoom
  useEffect(() => {
    const els = visibleNodes
      .map((n) => ({ id: n.id, el: nodeElMapRef.current[n.id] }))
      .filter((item): item is { id: string; el: HTMLDivElement } => Boolean(item.el));

    if (els.length === 0) return;

    const syncHeights = () => {
      setNodeHeights((prev) => {
        let changed = false;
        const next: Record<string, number> = { ...prev };
        els.forEach(({ id, el }) => {
          const h = el.offsetHeight;
          if (h > 0 && Math.abs((prev[id] ?? 0) - h) >= 2) {
            next[id] = h;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    };

    syncHeights();
    const ro = new ResizeObserver(syncHeights);
    els.forEach(({ el }) => ro.observe(el));
    return () => ro.disconnect();
  }, [visibleNodes]);

  // Track viewport size continuously for minimap + responsive auto-fit via ResizeObserver
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleResize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        setViewportSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      }
      if (autoFitEnabled) {
        const fit = computeFitTransform(rect, visibleNodes);
        if (fit) {
          setZoom(fit.zoom);
          setPan(fit.pan);
        }
      }
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [autoFitEnabled, visibleNodes, inspectorNodeId, isFullscreen, availableHeight, computeFitTransform]);

  // Cursor-anchored non-passive wheel zoom
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const factor = e.deltaY > 0 ? -0.07 : 0.07;
      const nextZoom = Number(
        Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom + factor)).toFixed(3),
      );
      if (nextZoom === curZoom) return;

      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      const worldX = (cursorX - curPan.x) / curZoom;
      const worldY = (cursorY - curPan.y) / curZoom;

      setAutoFitEnabled(false);
      setZoom(nextZoom);
      setPan({
        x: Math.round(cursorX - worldX * nextZoom),
        y: Math.round(cursorY - worldY * nextZoom),
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    onCloseContextMenu?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
    };
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    node: OkrCanvasNode,
  ) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, button, label, a')) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    onCloseContextMenu?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: node.position.x,
      originY: node.position.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        setAutoFitEnabled(false);
      }
      setPan({
        x: Math.round(drag.originPanX + dx),
        y: Math.round(drag.originPanY + dy),
      });
    } else if (drag.kind === 'node') {
      const dx = (e.clientX - drag.startClientX) / zoom;
      const dy = (e.clientY - drag.startClientY) / zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        drag.moved = true;
        setAutoFitEnabled(false);
      }
      if (drag.moved) {
        onUpdateNode(drag.nodeId, {
          position: {
            x: Math.round(drag.originX + dx),
            y: Math.round(drag.originY + dy),
          },
        });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const handleDecomposeChild = (parentNode: OkrCanvasNode) => {
    const childLevel: OkrLevel =
      parentNode.level === 'center' ? 'department' : 'personal';
    const siblingCount = nodes.filter(
      (n) => n.parentId === parentNode.id,
    ).length;
    const defaultOwner = members[0]?.id ?? 'fde-chuke';
    const created = onAddNode({
      level: childLevel,
      parentId: parentNode.id,
      periodYear: parentNode.periodYear,
      department: childLevel === 'department' ? 'AI 项目组' : undefined,
      ownerMemberId: childLevel === 'personal' ? defaultOwner : undefined,
      title:
        childLevel === 'department'
          ? '新部门 OKR：承接中心年度目标'
          : '新个人 OKR：承接部门目标与需求',
      status: 'planned',
      progressPct: 0,
      keyResults: [
        {
          id: `kr-new-${Date.now()}`,
          title: '定义可量化关键结果 KR',
          done: false,
        },
      ],
      kpis: [
        {
          id: `kpi-new-${Date.now()}`,
          name: '按期闭环率',
          unit: '%',
          annualTarget: 90,
          annualActual: 0,
          monthlyTargets: Array(12).fill(90),
          monthlyActuals: Array(12).fill(0),
        },
      ],
      linkedRequirementIds: [],
      position: {
        x: parentNode.position.x + 465,
        y: parentNode.position.y + siblingCount * 280,
      },
    });
    setEditingTitleNodeId(created.id);
  };

  const handleCreateCenterOkr = (pos?: { x: number; y: number }) => {
    const centerCount = nodes.filter((n) => n.level === 'center').length;
    const created = onAddNode({
      level: 'center',
      periodYear: currentYear,
      department: 'FDE 中心',
      title: `${currentYear} 年度新中心级 OKR 目标`,
      status: 'planned',
      progressPct: 0,
      keyResults: [
        {
          id: `kr-c-new-${Date.now()}`,
          title: '设定中心年度可验证成果指标',
          done: false,
        },
      ],
      kpis: [
        {
          id: `kpi-c-new-${Date.now()}`,
          name: '年度目标达成率',
          unit: '%',
          annualTarget: 90,
          annualActual: 0,
          monthlyTargets: Array(12).fill(90),
          monthlyActuals: Array(12).fill(0),
        },
      ],
      linkedRequirementIds: [],
      position: pos ?? { x: 32, y: 170 + centerCount * 460 },
    });
    setEditingTitleNodeId(created.id);
  };

  const handleDuplicateNode = (node: OkrCanvasNode) => {
    const ts = Date.now();
    const created = onAddNode({
      level: node.level,
      parentId: node.parentId,
      periodYear: node.periodYear,
      department: node.department,
      ownerMemberId: node.ownerMemberId,
      title: `${node.title}（副本）`,
      status: 'planned',
      progressPct: 0,
      keyResults: node.keyResults.map((kr, idx) => ({
        id: `kr-dup-${ts}-${idx}`,
        title: kr.title,
        done: false,
      })),
      kpis: node.kpis.map((kpi, idx) => ({
        ...kpi,
        id: `kpi-dup-${ts}-${idx}`,
        monthlyTargets: [...kpi.monthlyTargets],
        monthlyActuals: [...kpi.monthlyActuals],
      })),
      linkedRequirementIds: [...node.linkedRequirementIds],
      position: {
        x: node.position.x + 28,
        y: node.position.y + 42,
      },
    });
    setEditingTitleNodeId(created.id);
  };

  const handleToggleNodeKr = (node: OkrCanvasNode, krId: string) => {
    const nextKrs = node.keyResults.map((kr) =>
      kr.id === krId ? { ...kr, done: !kr.done } : kr,
    );
    const doneCount = nextKrs.filter((kr) => kr.done).length;
    const nextPct =
      nextKrs.length > 0
        ? Math.round((doneCount / nextKrs.length) * 100)
        : node.progressPct;
    onUpdateNode(node.id, {
      keyResults: nextKrs,
      progressPct: nextPct,
      status:
        nextKrs.length > 0 && doneCount === nextKrs.length
          ? 'completed'
          : node.status === 'completed'
          ? 'in_progress'
          : node.status,
    });
  };

  const handleAddInlineKr = (node: OkrCanvasNode, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const nextKrs = [
      ...node.keyResults,
      { id: `kr-${Date.now()}`, title: trimmed, done: false },
    ];
    const done = nextKrs.filter((item) => item.done).length;
    onUpdateNode(node.id, {
      keyResults: nextKrs,
      progressPct: Math.round((done / nextKrs.length) * 100),
      status: node.status === 'completed' ? 'in_progress' : node.status,
    });
    setInlineKrDrafts((prev) => ({ ...prev, [node.id]: '' }));
  };

  const handleDeleteNodeKr = (node: OkrCanvasNode, krId: string) => {
    const nextKrs = node.keyResults.filter((item) => item.id !== krId);
    const done = nextKrs.filter((item) => item.done).length;
    onUpdateNode(node.id, {
      keyResults: nextKrs,
      progressPct:
        nextKrs.length > 0
          ? Math.round((done / nextKrs.length) * 100)
          : node.progressPct,
    });
  };

  const handleUpdateKpiMonthValue = (
    node: OkrCanvasNode,
    kpiId: string,
    monthIndex: number | null,
    field: 'monthlyTargets' | 'monthlyActuals',
    val: number,
  ) => {
    const nextKpis = node.kpis.map((kpi) => {
      if (kpi.id !== kpiId) return kpi;
      if (monthIndex === null) {
        return {
          ...kpi,
          annualActual: field === 'monthlyActuals' ? val : kpi.annualActual,
          annualTarget: field === 'monthlyTargets' ? val : kpi.annualTarget,
        };
      }
      const nextArr = [...kpi[field]];
      nextArr[monthIndex] = val;
      const annualActual =
        field === 'monthlyActuals'
          ? Math.round(nextArr.reduce((s, v) => s + v, 0) / 12)
          : kpi.annualActual;
      return {
        ...kpi,
        [field]: nextArr,
        annualActual,
      };
    });
    onUpdateNode(node.id, { kpis: nextKpis });
  };

  const availableRequirementsToLink = useMemo(() => {
    if (!inspectorNode) return [];
    const linkedSet = new Set(inspectorNode.linkedRequirementIds);
    return requirements.filter((r) => !linkedSet.has(r.id));
  }, [inspectorNode, requirements]);

  return (
    <div
      ref={rootRef}
      style={
        !isFullscreen && availableHeight
          ? isXlScreen || !inspectorNode
            ? { height: `${availableHeight}px` }
            : { minHeight: `${availableHeight}px` }
          : undefined
      }
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-background-secondary-default p-4 flex flex-col gap-3'
          : 'flex-1 min-h-0 flex flex-col gap-3'
      }
      data-testid="okr-infinite-canvas-view"
      data-month={activeMonth}
      data-zoom={zoom}
      data-autofit={autoFitEnabled ? 'true' : 'false'}
    >
      {/* Canvas Control Bar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-text-secondary">
            <span>
              中心 <strong className="text-text-primary">{tierCounts.center}</strong>
            </span>
            <span className="text-text-disabled" aria-hidden="true">
              ·
            </span>
            <span>
              部门 <strong className="text-accent-700">{tierCounts.department}</strong>
            </span>
            <span className="text-text-disabled" aria-hidden="true">
              ·
            </span>
            <span>
              个人 <strong className="text-status-cyan-text">{tierCounts.personal}</strong>
            </span>
          </div>

          <div className="h-4 w-px bg-background-secondary-hover hidden sm:block" />

          {/* 12-Month Segmented Switcher */}
          <div
            className="flex flex-wrap items-center gap-0.5 p-0.5 bg-background-tertiary-default rounded-lg"
            role="group"
            aria-label="12个月 KPI 周期筛选"
          >
            <button
              type="button"
              onClick={() => setActiveMonth('all')}
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeMonth === 'all'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              全年
            </button>
            {MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                data-okr-month={m}
                onClick={() => setActiveMonth(m)}
                className={`px-1.5 py-1 text-[11px] font-mono-tabular rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeMonth === m
                    ? 'bg-accent-600 text-text-white font-semibold shadow-xs'
                    : 'text-text-secondary hover:text-text-primary hover:bg-background-primary-default/60'
                }`}
              >
                {m}月
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="按成员筛选个人 OKR"
            value={ownerFilter}
            onChange={(e) => {
              setOwnerFilter(e.target.value);
              setAutoFitEnabled(true);
            }}
            className="px-2.5 py-1.5 text-xs bg-background-primary-default border border-border-button-default rounded-lg text-text-secondary"
          >
            <option value="ALL">全部成员链路</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.teamGroup}
              </option>
            ))}
          </select>

          <div className="flex items-center border border-border-button-default rounded-lg overflow-hidden bg-background-primary-default text-xs">
            <button
              type="button"
              aria-label="缩小画布"
              onClick={() => {
                setAutoFitEnabled(false);
                setZoom((z) => Number(Math.max(MIN_ZOOM, z - 0.1).toFixed(2)));
              }}
              className="px-2 py-1.5 hover:bg-background-secondary-default text-text-secondary cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono-tabular text-[11px] text-text-secondary border-x border-border-button-default">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="放大画布"
              onClick={() => {
                setAutoFitEnabled(false);
                setZoom((z) => Number(Math.min(MAX_ZOOM, z + 0.1).toFixed(2)));
              }}
              className="px-2 py-1.5 hover:bg-background-secondary-default text-text-secondary cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            aria-pressed={autoFitEnabled}
            onClick={handleFitView}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              autoFitEnabled
                ? 'bg-accent-50 text-accent-800 border-accent-200'
                : 'text-text-secondary bg-background-primary-default border-border-button-default hover:bg-background-secondary-default'
            }`}
          >
            <Scan className="w-3.5 h-3.5" />
            <span>自适应</span>
          </button>

          <button
            type="button"
            onClick={handleAutoLayout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-default hover:bg-background-secondary-default rounded-lg cursor-pointer whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>对齐</span>
          </button>

          <button
            type="button"
            onClick={handleFitView}
            aria-label="重置视图"
            className="p-1.5 text-text-secondary bg-background-primary-default border border-border-button-default hover:bg-background-secondary-default rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            aria-pressed={isFullscreen}
            onClick={() => setIsFullscreen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              isFullscreen
                ? 'bg-accent-600 text-text-white border-accent-600'
                : 'text-text-secondary bg-background-primary-default border-border-button-default hover:bg-background-secondary-default'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
          </button>

          <button
            type="button"
            data-testid="add-center-okr-btn"
            onClick={() => handleCreateCenterOkr()}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>中心 OKR</span>
          </button>
        </div>
      </div>

      {/* Canvas Viewport + Optional 12-Month KPI Matrix Drawer */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 xl:grid-rows-[minmax(0,1fr)] gap-4 items-stretch">
        <div
          ref={viewportRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onContextMenu={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const worldX = Math.round((e.clientX - rect.left - pan.x) / zoom);
            const worldY = Math.round((e.clientY - rect.top - pan.y) / zoom);
            onOpenContextMenu(e, {
              subtitle: 'OKR 无限拆解画布',
              title: '画布操作',
              actions: [
                {
                  id: 'canvas-create-center',
                  label: '在此处新建中心 OKR',
                  tone: 'primary',
                  onSelect: () => handleCreateCenterOkr({ x: worldX, y: worldY }),
                },
                {
                  id: 'canvas-auto-layout',
                  label: '自动对齐排布',
                  onSelect: () => handleAutoLayout(),
                },
                {
                  id: 'canvas-fit-view',
                  label: '开启自适应居中',
                  onSelect: () => handleFitView(),
                },
              ],
            });
          }}
          data-testid="okr-canvas-viewport"
          className={`${
            inspectorNode ? 'xl:col-span-8' : 'xl:col-span-12'
          } relative min-h-0 ${
            isFullscreen
              ? 'h-full'
              : inspectorNode
              ? 'h-[clamp(360px,56vh,680px)] xl:h-full'
              : 'h-full'
          } bg-background-secondary-default border border-border-button-default rounded-xl overflow-hidden select-none cursor-grab active:cursor-grabbing`}
          style={{
            backgroundImage: 'radial-gradient(var(--color-border-button-hover) 1px, transparent 1px)',
            backgroundSize: `${Math.round(22 * zoom)}px ${Math.round(22 * zoom)}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {/* Transformed World */}
          <div
            className="absolute top-0 left-0 w-0 h-0 origin-top-left"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {/* Dynamic Architectural Tier Lanes & Headers inside Canvas */}
            <div
              className="absolute top-[-44px] rounded-2xl border border-border-button-default/70 bg-background-primary-default/40 pointer-events-none"
              style={{
                left: `${tierLanes.center.left}px`,
                width: `${tierLanes.center.width}px`,
                height: `${Math.max(760, worldBounds.maxY + 40)}px`,
              }}
              aria-hidden="true"
            />
            <div
              className="absolute top-[-44px] rounded-2xl border border-accent-200/70 bg-accent-50/20 pointer-events-none"
              style={{
                left: `${tierLanes.department.left}px`,
                width: `${tierLanes.department.width}px`,
                height: `${Math.max(760, worldBounds.maxY + 40)}px`,
              }}
              aria-hidden="true"
            />
            <div
              className="absolute top-[-44px] rounded-2xl border border-status-cyan-background/70 bg-status-cyan-background/8 pointer-events-none"
              style={{
                left: `${tierLanes.personal.left}px`,
                width: `${tierLanes.personal.width}px`,
                height: `${Math.max(760, worldBounds.maxY + 40)}px`,
              }}
              aria-hidden="true"
            />

            <div
              className="absolute top-[-34px] flex items-center justify-between text-xs pointer-events-none"
              style={{
                left: `${tierLanes.center.headerLeft}px`,
                width: `${tierLanes.center.headerWidth}px`,
              }}
            >
              <span className="font-bold text-text-primary">01. 中心 OKR（{currentYear} 年度）</span>
              <span className="font-mono-tabular text-[11px] text-text-tertiary">
                {tierStats.center.count} 项 · 均 {tierStats.center.avg}%
              </span>
            </div>
            <div
              className="absolute top-[-34px] flex items-center justify-between text-xs pointer-events-none"
              style={{
                left: `${tierLanes.department.headerLeft}px`,
                width: `${tierLanes.department.headerWidth}px`,
              }}
            >
              <span className="font-bold text-accent-900">02. 部门 OKR + KPI（12个月）</span>
              <span className="font-mono-tabular text-[11px] text-accent-700">
                {tierStats.department.count} 项 · 均 {tierStats.department.avg}%
              </span>
            </div>
            <div
              className="absolute top-[-34px] flex items-center justify-between text-xs pointer-events-none"
              style={{
                left: `${tierLanes.personal.headerLeft}px`,
                width: `${tierLanes.personal.headerWidth}px`,
              }}
            >
              <span className="font-bold text-status-cyan-text">03. 个人 OKR + 关联需求</span>
              <span className="font-mono-tabular text-[11px] text-status-cyan-text">
                {tierStats.personal.count} 项 · 均 {tierStats.personal.avg}%
              </span>
            </div>

            {/* SVG Bezier Alignment Edges & Anchor Ports */}
            <svg
              className="absolute top-0 left-0 overflow-visible pointer-events-none"
              width={1}
              height={1}
            >
              {edges.map((edge) => {
                const strokeColor = edge.highlighted
                  ? 'var(--color-accent-600)'
                  : edge.childLevel === 'department'
                  ? 'var(--color-accent-300)'
                  : 'var(--color-text-tertiary)';
                return (
                  <g
                    key={edge.id}
                    opacity={edge.dimmed ? 0.22 : edge.highlighted ? 1 : 0.78}
                  >
                    <path
                      d={edge.path}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={edge.highlighted ? 2.5 : 1.75}
                    />
                    <circle
                      cx={edge.x1}
                      cy={edge.y1}
                      r={edge.highlighted ? 4 : 3}
                      fill={strokeColor}
                    />
                    <circle
                      cx={edge.x2}
                      cy={edge.y2}
                      r={edge.highlighted ? 4 : 3}
                      fill="var(--color-background-primary-default)"
                      stroke={strokeColor}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </svg>

            {/* OKR Canvas Nodes — Direct In-Card Editing + Right-Click Menu */}
            {visibleNodes.map((node) => {
              const isInspecting = node.id === inspectorNodeId;
              const isInFocusLineage = focusedLineageIds
                ? focusedLineageIds.has(node.id)
                : true;
              const isEditingTitle = editingTitleNodeId === node.id;
              const meta = LEVEL_META[node.level];
              const doneKrs = node.keyResults.filter((kr) => kr.done).length;
              const linkedReqs = node.linkedRequirementIds
                .map((id) => reqMap.get(id))
                .filter((r): r is RawRequirement => Boolean(r));
              const unlinkedReqs = requirements.filter(
                (r) => !node.linkedRequirementIds.includes(r.id),
              );
              const ownerMember =
                node.level === 'personal' && node.ownerMemberId
                  ? memberMap.get(node.ownerMemberId)
                  : undefined;

              return (
                <div
                  key={node.id}
                  ref={(el) => {
                    nodeElMapRef.current[node.id] = el;
                  }}
                  data-okr-node-id={node.id}
                  data-okr-level={node.level}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() =>
                    setHoveredNodeId((prev) => (prev === node.id ? null : prev))
                  }
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  onContextMenu={(e) => {
                    const nodeActions = [
                      {
                        id: 'okr-edit-title',
                        label: '直接编辑目标标题',
                        onSelect: () => setEditingTitleNodeId(node.id),
                      },
                      {
                        id: 'okr-add-kr',
                        label: '新增 KR 拆解项',
                        onSelect: () => {
                          const targetInput = krInputRefs.current[node.id];
                          window.requestAnimationFrame(() => targetInput?.focus());
                        },
                      },
                      ...(node.level !== 'personal'
                        ? [
                            {
                              id: 'okr-decompose-child',
                              label:
                                node.level === 'center'
                                  ? '拆解部门 OKR'
                                  : '拆解个人 OKR',
                              tone: 'primary' as const,
                              onSelect: () => handleDecomposeChild(node),
                            },
                          ]
                        : []),
                      {
                        id: 'okr-open-kpi',
                        label: '打开 12个月 KPI 矩阵',
                        onSelect: () => setInspectorNodeId(node.id),
                      },
                      {
                        id: 'okr-duplicate',
                        label: '复制 OKR 卡片',
                        onSelect: () => handleDuplicateNode(node),
                      },
                      {
                        id: 'okr-delete',
                        label: '删除此 OKR 卡片',
                        tone: 'danger' as const,
                        dividerBefore: true,
                        onSelect: () => {
                          if (inspectorNodeId === node.id) {
                            setInspectorNodeId(null);
                          }
                          onDeleteNode(node.id);
                        },
                      },
                    ];

                    onOpenContextMenu(e, {
                      subtitle: LEVEL_META[node.level].label,
                      title: node.title,
                      quickGroups: [
                        {
                          columns: 4,
                          options: (
                            ['planned', 'in_progress', 'at_risk', 'completed'] as const
                          ).map((st) => ({
                            id: `status-${st}`,
                            label: GOAL_STATUS_LABEL[st],
                            active: node.status === st,
                            onSelect: () => onUpdateNode(node.id, { status: st }),
                          })),
                        },
                      ],
                      actions: nodeActions,
                    });
                  }}
                  style={{
                    transform: `translate(${node.position.x}px, ${node.position.y}px)`,
                    width: `${NODE_WIDTH}px`,
                  }}
                  className={`absolute top-0 left-0 bg-background-primary-default rounded-xl border transition-[box-shadow,opacity] ${
                    isInspecting
                      ? 'border-accent-600 ring-2 ring-border-focus-ring/20 shadow-lg z-20'
                      : hoveredNodeId === node.id
                      ? 'border-border-button-active shadow-md z-20'
                      : `${meta.borderClass} shadow-xs z-10`
                  } ${!isInFocusLineage ? 'opacity-50' : 'opacity-100'}`}
                >
                  {/* Node Header with Inline Owner/Dept, Avatar, Progress Ring & Status */}
                  <div
                    className={`px-3.5 py-2.5 rounded-t-[10px] flex items-center justify-between gap-2 text-[11px] font-semibold border-b ${
                      node.level === 'center'
                        ? 'border-accent-800'
                        : 'border-border-button-default/80'
                    } cursor-grab active:cursor-grabbing ${meta.headerBg}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {node.level === 'center' && (
                        <span className="truncate">
                          中心战略 · {node.periodYear}年度
                        </span>
                      )}
                      {node.level === 'department' && (
                        <>
                          <span className="text-accent-700 shrink-0">部门</span>
                          <span className="text-text-disabled" aria-hidden="true">
                            /
                          </span>
                          <select
                            aria-label="切换归属部门"
                            value={node.department ?? 'AI 项目组'}
                            onChange={(e) =>
                              onUpdateNode(node.id, {
                                department: e.target.value as FdeGroup,
                              })
                            }
                            className="bg-transparent font-semibold text-text-primary focus:outline-none focus:bg-background-primary-default rounded px-1 cursor-pointer truncate"
                          >
                            <option value="业务 BP 组">业务 BP 组</option>
                            <option value="AI 项目组">AI 项目组</option>
                          </select>
                        </>
                      )}
                      {node.level === 'personal' && (
                        <>
                          {ownerMember && (
                            <MoleCharacterSvg
                              variant={ownerMember.moleVariant}
                              status={
                                node.status === 'at_risk' ? 'critical' : 'nominal'
                              }
                              size={18}
                              animated={false}
                            />
                          )}
                          <span className="text-status-cyan-text shrink-0">个人</span>
                          <span className="text-text-disabled" aria-hidden="true">
                            /
                          </span>
                          <select
                            aria-label="切换负责人"
                            value={node.ownerMemberId ?? ''}
                            onChange={(e) =>
                              onUpdateNode(node.id, {
                                ownerMemberId: e.target.value,
                              })
                            }
                            className="bg-transparent font-semibold text-text-primary focus:outline-none focus:bg-background-primary-default rounded px-1 cursor-pointer truncate"
                          >
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono-tabular shrink-0">
                      <select
                        aria-label="切换 OKR 状态"
                        value={node.status}
                        onChange={(e) =>
                          onUpdateNode(node.id, {
                            status: e.target.value as GoalStatus,
                          })
                        }
                        className={`bg-transparent font-semibold focus:outline-none rounded px-1 cursor-pointer ${
                          node.level === 'center'
                            ? 'text-accent-200 [&>option]:text-text-primary'
                            : GOAL_STATUS_TEXT_COLOR[node.status]
                        }`}
                      >
                        <option value="planned">已规划</option>
                        <option value="in_progress">推进中</option>
                        <option value="at_risk">有风险</option>
                        <option value="completed">已完成</option>
                      </select>
                      <ProgressRing
                        pct={node.progressPct}
                        status={node.status}
                        size={20}
                        dark={node.level === 'center'}
                      />
                      <span>{node.progressPct}%</span>
                    </div>
                  </div>

                  {/* Node Body — All Core Fields Directly Editable */}
                  <div className="p-3.5 space-y-2.5 text-xs select-text">
                    {/* Direct Inline Objective Title */}
                    {isEditingTitle ? (
                      <textarea
                        autoFocus
                        rows={2}
                        aria-label="编辑目标标题"
                        value={node.title}
                        onChange={(e) =>
                          onUpdateNode(node.id, { title: e.target.value })
                        }
                        onBlur={() => setEditingTitleNodeId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            setEditingTitleNodeId(null);
                          }
                          if (e.key === 'Escape') {
                            setEditingTitleNodeId(null);
                          }
                        }}
                        className="w-full px-2 py-1 text-[13px] font-semibold text-text-primary bg-accent-50/40 border border-accent-400 rounded-md focus:outline-none resize-none"
                      />
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setEditingTitleNodeId(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'F2') {
                            e.preventDefault();
                            setEditingTitleNodeId(node.id);
                          }
                        }}
                        className="group/title text-[13px] font-semibold text-text-primary leading-snug rounded px-1 -mx-1 py-0.5 hover:bg-background-secondary-default cursor-text flex items-start justify-between gap-1.5"
                      >
                        <span className="line-clamp-2">{node.title}</span>
                        <Edit3 className="w-3 h-3 text-text-disabled group-hover/title:text-accent-600 shrink-0 mt-0.5" />
                      </div>
                    )}

                    {/* Direct Interactive Key Results inside the Card */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-text-tertiary font-mono-tabular">
                        <span>
                          KR {doneKrs}/{node.keyResults.length}
                        </span>
                        <div className="flex-1 mx-2 h-1.5 bg-background-tertiary-default rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              node.status === 'at_risk'
                                ? 'bg-text-error-primary'
                                : node.status === 'completed'
                                ? 'bg-state-success-text'
                                : 'bg-accent-600'
                            }`}
                            style={{ width: `${node.progressPct}%` }}
                          />
                        </div>
                        <span className="font-semibold text-text-secondary">
                          {node.progressPct}%
                        </span>
                      </div>

                      <div className="space-y-1 pt-0.5">
                        {node.keyResults.map((kr) => {
                          const isEditingThisKr =
                            editingKr?.nodeId === node.id &&
                            editingKr.krId === kr.id;
                          return (
                            <div
                              key={kr.id}
                              className="group/kr flex items-start gap-1.5 text-[11px]"
                            >
                              <button
                                type="button"
                                aria-label={
                                  kr.done ? `取消完成 ${kr.title}` : `完成 ${kr.title}`
                                }
                                onClick={() => handleToggleNodeKr(node, kr.id)}
                                className="shrink-0 mt-0.5 cursor-pointer"
                              >
                                {kr.done ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-state-success-text" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-text-tertiary hover:text-accent-600" />
                                )}
                              </button>

                              {isEditingThisKr ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={kr.title}
                                  onChange={(e) =>
                                    onUpdateNode(node.id, {
                                      keyResults: node.keyResults.map((item) =>
                                        item.id === kr.id
                                          ? { ...item, title: e.target.value }
                                          : item,
                                      ),
                                    })
                                  }
                                  onBlur={() => setEditingKr(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                      setEditingKr(null);
                                    }
                                  }}
                                  className="flex-1 px-1.5 py-0.5 bg-background-primary-default border border-accent-400 rounded text-[11px] text-text-primary focus:outline-none"
                                />
                              ) : (
                                <span
                                  onClick={() =>
                                    setEditingKr({ nodeId: node.id, krId: kr.id })
                                  }
                                  className={`flex-1 leading-snug cursor-text rounded px-0.5 hover:bg-background-secondary-default ${
                                    kr.done
                                      ? 'line-through text-text-tertiary'
                                      : 'text-text-secondary'
                                  }`}
                                >
                                  {kr.title}
                                </span>
                              )}

                              <button
                                type="button"
                                aria-label="删除 KR"
                                onClick={() => handleDeleteNodeKr(node, kr.id)}
                                className="opacity-0 group-hover/kr:opacity-100 text-text-tertiary hover:text-text-error-primary cursor-pointer shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}

                        {/* Quick Inline Add KR */}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleAddInlineKr(
                              node,
                              inlineKrDrafts[node.id] ?? '',
                            );
                          }}
                          className="flex items-center gap-1 pt-0.5"
                        >
                          <input
                            ref={(el) => {
                              krInputRefs.current[node.id] = el;
                            }}
                            type="text"
                            value={inlineKrDrafts[node.id] ?? ''}
                            onChange={(e) =>
                              setInlineKrDrafts((prev) => ({
                                ...prev,
                                [node.id]: e.target.value,
                              }))
                            }
                            placeholder="+ 新增 KR（回车保存）"
                            className="flex-1 px-1.5 py-1 text-[11px] bg-background-secondary-default/70 hover:bg-background-secondary-default focus:bg-background-primary-default border border-transparent focus:border-accent-400 rounded focus:outline-none text-text-secondary placeholder:text-text-tertiary"
                          />
                        </form>
                      </div>
                    </div>

                    {/* Direct Inline KPI Actual / Target Editing */}
                    {node.kpis.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-separator-border">
                        {node.kpis.slice(0, 2).map((kpi) => {
                          const mIdx =
                            activeMonth === 'all' ? null : activeMonth - 1;
                          const targetVal =
                            mIdx === null
                              ? kpi.annualTarget
                              : kpi.monthlyTargets[mIdx] ?? kpi.annualTarget;
                          const actualVal =
                            mIdx === null
                              ? kpi.annualActual
                              : kpi.monthlyActuals[mIdx] ?? kpi.annualActual;
                          const achievePct =
                            targetVal > 0
                              ? Math.round((actualVal / targetVal) * 100)
                              : 0;
                          return (
                            <div key={kpi.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-1.5 text-[11px]">
                                <span className="text-text-secondary font-medium truncate">
                                  KPI · {kpi.name}
                                </span>
                                <div className="flex items-center gap-1 font-mono-tabular shrink-0">
                                  <input
                                    type="number"
                                    aria-label={`${kpi.name} 实际值`}
                                    value={actualVal}
                                    onChange={(e) =>
                                      handleUpdateKpiMonthValue(
                                        node,
                                        kpi.id,
                                        mIdx,
                                        'monthlyActuals',
                                        Number(e.target.value),
                                      )
                                    }
                                    className="w-10 px-1 py-0.5 text-right font-semibold text-text-primary bg-transparent hover:bg-background-tertiary-default focus:bg-background-primary-default border-b border-border-button-default focus:border-accent-500 rounded-t focus:outline-none"
                                  />
                                  <span className="text-text-disabled">/</span>
                                  <input
                                    type="number"
                                    aria-label={`${kpi.name} 目标值`}
                                    value={targetVal}
                                    onChange={(e) =>
                                      handleUpdateKpiMonthValue(
                                        node,
                                        kpi.id,
                                        mIdx,
                                        'monthlyTargets',
                                        Number(e.target.value),
                                      )
                                    }
                                    className="w-10 px-1 py-0.5 text-right text-text-tertiary bg-transparent hover:bg-background-tertiary-default focus:bg-background-primary-default border-b border-border-button-default focus:border-accent-500 rounded-t focus:outline-none"
                                  />
                                  <span className="text-text-tertiary">{kpi.unit}</span>
                                  <span
                                    className={`ml-0.5 font-semibold ${
                                      achievePct >= 100
                                        ? 'text-state-success-text'
                                        : achievePct >= 75
                                        ? 'text-accent-700'
                                        : 'text-status-yellow-text'
                                    }`}
                                  >
                                    {achievePct}%
                                  </span>
                                </div>
                              </div>
                              {/* Clickable 12-Month Micro Bars */}
                              <div className="grid grid-cols-12 gap-0.5 h-4 items-end">
                                {MONTHS.map((m, idx) => {
                                  const t = kpi.monthlyTargets[idx] || 1;
                                  const a = kpi.monthlyActuals[idx] || 0;
                                  const hPct = Math.max(
                                    18,
                                    Math.min(100, Math.round((a / t) * 100)),
                                  );
                                  const isCur = activeMonth === m;
                                  return (
                                    <button
                                      key={m}
                                      type="button"
                                      title={`${m}月: ${a}/${t}${kpi.unit}`}
                                      onClick={() => setActiveMonth(m)}
                                      style={{ height: `${hPct}%` }}
                                      className={`rounded-t-[1px] cursor-pointer transition-opacity hover:opacity-80 ${
                                        isCur
                                          ? 'bg-accent-600'
                                          : a >= t
                                          ? 'bg-state-success-text/80'
                                          : 'bg-background-tertiary-hover'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Direct Requirement Binding on Personal OKR Cards (Clean Hairline List) */}
                    {node.level === 'personal' && (
                      <div className="pt-2 border-t border-separator-border space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-text-secondary">
                          <span className="flex items-center gap-1">
                            <Inbox className="w-3 h-3 text-status-cyan-text" />
                            <span>关联需求 ({linkedReqs.length})</span>
                          </span>
                          {unlinkedReqs.length > 0 && (
                            <select
                              aria-label="直接关联需求"
                              value=""
                              onChange={(e) => {
                                const val = e.target.value;
                                if (!val) return;
                                onUpdateNode(node.id, {
                                  linkedRequirementIds: [
                                    ...node.linkedRequirementIds,
                                    val,
                                  ],
                                });
                              }}
                              className="max-w-[132px] px-1.5 py-0.5 text-[11px] text-status-cyan-text bg-status-cyan-background/24 border border-status-cyan-background rounded cursor-pointer focus:outline-none"
                            >
                              <option value="">+ 关联需求</option>
                              {unlinkedReqs.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.code} · {r.title.slice(0, 14)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        {linkedReqs.length > 0 && (
                          <div className="divide-y divide-separator-border">
                            {linkedReqs.map((req) => (
                              <div
                                key={req.id}
                                className="py-1 text-[11px] flex items-center justify-between gap-1.5"
                              >
                                <span className="font-mono-tabular font-semibold text-status-cyan-text shrink-0">
                                  {req.code}
                                </span>
                                <span className="text-text-secondary truncate flex-1">
                                  {req.title}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`取消关联 ${req.code}`}
                                  onClick={() =>
                                    onUpdateNode(node.id, {
                                      linkedRequirementIds:
                                        node.linkedRequirementIds.filter(
                                          (id) => id !== req.id,
                                        ),
                                    })
                                  }
                                  className="text-text-disabled hover:text-text-error-primary cursor-pointer shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Card Footer Actions */}
                    <div className="pt-2 border-t border-separator-border flex items-center justify-between gap-2">
                      {node.level !== 'personal' ? (
                        <button
                          type="button"
                          onClick={() => handleDecomposeChild(node)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-700 hover:text-accent-900 cursor-pointer"
                        >
                          <GitBranch className="w-3 h-3" />
                          <span>
                            {node.level === 'center'
                              ? '+ 拆解部门 OKR'
                              : '+ 拆解个人 OKR'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onNavigateToRequirements}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-status-cyan-text hover:text-status-cyan-text cursor-pointer"
                        >
                          <Inbox className="w-3 h-3" />
                          <span>需求池</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setInspectorNodeId((prev) =>
                            prev === node.id ? null : node.id,
                          )
                        }
                        className={`inline-flex items-center gap-1 text-[11px] font-mono-tabular cursor-pointer ${
                          isInspecting
                            ? 'text-accent-700 font-semibold'
                            : 'text-text-tertiary hover:text-text-primary'
                        }`}
                      >
                        <CalendarRange className="w-3 h-3" />
                        <span>12月排期</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom-Left Canvas HUD: Quick Tier Focus & Lineage Feedback */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 z-30 flex flex-wrap items-center gap-1.5 bg-background-primary-default/95 backdrop-blur-xs border border-border-button-default rounded-lg px-2 py-1.5 shadow-xs text-[11px]"
          >
            <button
              type="button"
              onClick={handleFitView}
              className="px-2 py-0.5 font-medium text-text-secondary hover:bg-background-tertiary-default rounded cursor-pointer whitespace-nowrap"
            >
              全景
            </button>
            <button
              type="button"
              onClick={() => handleFocusTier('center')}
              className="px-2 py-0.5 font-medium text-text-secondary hover:bg-background-tertiary-default rounded cursor-pointer whitespace-nowrap"
            >
              中心层
            </button>
            <button
              type="button"
              onClick={() => handleFocusTier('department')}
              className="px-2 py-0.5 font-medium text-accent-700 hover:bg-accent-50 rounded cursor-pointer whitespace-nowrap"
            >
              部门层
            </button>
            <button
              type="button"
              onClick={() => handleFocusTier('personal')}
              className="px-2 py-0.5 font-medium text-status-cyan-text hover:bg-status-cyan-background/40 rounded cursor-pointer whitespace-nowrap"
            >
              个人层
            </button>
            <span className="text-text-disabled hidden md:inline" aria-hidden="true">
              |
            </span>
            <span className="text-text-tertiary hidden md:inline font-mono-tabular pr-1">
              {focusedLineageIds
                ? `链路高亮 ${focusedLineageIds.size} 节点`
                : '拖拽平移 · 滚轮缩放 · 右键卡片操作'}
            </span>
          </div>

          {/* Bottom-Right Interactive SVG Minimap */}
          {(() => {
            const mapW = 160;
            const mapH = 92;
            const worldW = Math.max(600, worldBounds.maxX - worldBounds.minX);
            const worldH = Math.max(400, worldBounds.maxY - worldBounds.minY);
            const scale = Math.min((mapW - 12) / worldW, (mapH - 12) / worldH);
            const padLeft = (mapW - worldW * scale) / 2;
            const padTop = (mapH - worldH * scale) / 2;

            const vpX = (-pan.x / zoom - worldBounds.minX) * scale + padLeft;
            const vpY = (-pan.y / zoom - worldBounds.minY) * scale + padTop;
            const vpW = (viewportSize.width / zoom) * scale;
            const vpH = (viewportSize.height / zoom) * scale;

            return (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const clickY = e.clientY - rect.top;
                  const targetWorldX =
                    (clickX - padLeft) / scale + worldBounds.minX;
                  const targetWorldY =
                    (clickY - padTop) / scale + worldBounds.minY;
                  setAutoFitEnabled(false);
                  setPan({
                    x: Math.round(viewportSize.width / 2 - targetWorldX * zoom),
                    y: Math.round(viewportSize.height / 2 - targetWorldY * zoom),
                  });
                }}
                title="点击缩略图快速定位画布视角"
                className="hidden sm:block absolute bottom-3 right-3 z-30 bg-background-primary-default/95 backdrop-blur-xs border border-border-button-default rounded-lg shadow-xs overflow-hidden cursor-crosshair"
                style={{ width: mapW, height: mapH }}
              >
                <svg width={mapW} height={mapH} className="block">
                  {visibleNodes.map((n) => {
                    const nx = (n.position.x - worldBounds.minX) * scale + padLeft;
                    const ny = (n.position.y - worldBounds.minY) * scale + padTop;
                    const nw = Math.max(6, NODE_WIDTH * scale);
                    const nh = Math.max(4, getNodeHeight(n) * scale);
                    const fill =
                      n.level === 'center'
                        ? 'var(--color-accent-950)'
                        : n.level === 'department'
                        ? 'var(--color-accent-600)'
                        : 'var(--color-status-cyan-text)';
                    return (
                      <rect
                        key={n.id}
                        x={nx}
                        y={ny}
                        width={nw}
                        height={nh}
                        rx={1.5}
                        fill={fill}
                        opacity={
                          focusedLineageIds && !focusedLineageIds.has(n.id)
                            ? 0.25
                            : 0.85
                        }
                      />
                    );
                  })}
                  <rect
                    x={vpX}
                    y={vpY}
                    width={Math.max(12, vpW)}
                    height={Math.max(10, vpH)}
                    fill="var(--color-accent-600)"
                    fillOpacity={0.08}
                    stroke="var(--color-accent-600)"
                    strokeWidth={1.25}
                    rx={2}
                  />
                </svg>
              </div>
            );
          })()}
        </div>

        {/* Optional 12-Month Full Matrix Drawer (Only opened on demand) */}
        {inspectorNode && (
          <aside
            className={`xl:col-span-4 bg-background-primary-default border border-border-button-default rounded-xl p-4 space-y-4 overflow-y-auto text-xs ${
              isFullscreen
                ? 'h-full min-h-0'
                : 'max-h-[520px] xl:max-h-none xl:h-full xl:min-h-0'
            }`}
            data-testid="okr-node-inspector"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
              <div>
                <div className="text-[11px] font-semibold text-text-tertiary">
                  {LEVEL_META[inspectorNode.level].label}
                </div>
                <div className="text-sm font-bold text-text-primary mt-0.5">
                  12个月 KPI 矩阵与上级对齐
                </div>
              </div>
              <button
                type="button"
                aria-label="关闭节点详情"
                onClick={() => setInspectorNodeId(null)}
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectorNode.level !== 'center' && (
              <label className="block space-y-1">
                <span className="font-semibold text-text-secondary">
                  对齐上级
                  {inspectorNode.level === 'department' ? '中心' : '部门'} OKR
                </span>
                <select
                  value={inspectorNode.parentId ?? ''}
                  onChange={(e) =>
                    onUpdateNode(inspectorNode.id, {
                      parentId: e.target.value || undefined,
                    })
                  }
                  className="w-full px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-lg"
                >
                  <option value="">无关联上级</option>
                  {nodes
                    .filter((n) =>
                      inspectorNode.level === 'department'
                        ? n.level === 'center'
                        : n.level === 'department',
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title.slice(0, 28)}
                      </option>
                    ))}
                </select>
              </label>
            )}

            {/* 12-Month KPI Grid */}
            <div className="space-y-2.5">
              <div className="font-semibold text-text-primary">
                12个月 KPI 指标拆解（1月–12月）
              </div>
              {inspectorNode.kpis.map((kpi) => (
                <div
                  key={kpi.id}
                  className="p-2.5 rounded-lg border border-border-button-default bg-background-secondary-default/70 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">
                      {kpi.name} ({kpi.unit})
                    </span>
                    <span className="font-mono-tabular text-[11px] text-text-secondary">
                      年目标 {kpi.annualTarget} / 均实绩 {kpi.annualActual}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MONTHS.map((m, idx) => (
                      <div
                        key={m}
                        className={`p-1.5 rounded border bg-background-primary-default ${
                          activeMonth === m ? 'border-accent-500' : 'border-border-button-default'
                        }`}
                      >
                        <div className="text-[10px] font-mono-tabular text-text-tertiary mb-0.5">
                          {m}月
                        </div>
                        <div className="flex items-center gap-1 font-mono-tabular text-[11px]">
                          <input
                            type="number"
                            aria-label={`${kpi.name} ${m}月实际`}
                            value={kpi.monthlyActuals[idx] ?? 0}
                            onChange={(e) =>
                              handleUpdateKpiMonthValue(
                                inspectorNode,
                                kpi.id,
                                idx,
                                'monthlyActuals',
                                Number(e.target.value),
                              )
                            }
                            className="w-10 px-1 py-0.5 border border-border-button-default rounded text-text-primary"
                          />
                          <span className="text-text-tertiary">/</span>
                          <input
                            type="number"
                            aria-label={`${kpi.name} ${m}月目标`}
                            value={kpi.monthlyTargets[idx] ?? 0}
                            onChange={(e) =>
                              handleUpdateKpiMonthValue(
                                inspectorNode,
                                kpi.id,
                                idx,
                                'monthlyTargets',
                                Number(e.target.value),
                              )
                            }
                            className="w-10 px-1 py-0.5 border border-border-button-default rounded text-text-tertiary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newKpiName.trim()) return;
                  const tVal = Math.max(1, Number(newKpiTarget) || 90);
                  const nextKpi: OkrKpiMetric = {
                    id: `kpi-${Date.now()}`,
                    name: newKpiName.trim(),
                    unit: newKpiUnit.trim() || '%',
                    annualTarget: tVal,
                    annualActual: 0,
                    monthlyTargets: Array(12).fill(tVal),
                    monthlyActuals: Array(12).fill(0),
                  };
                  onUpdateNode(inspectorNode.id, {
                    kpis: [...inspectorNode.kpis, nextKpi],
                  });
                  setNewKpiName('');
                }}
                className="grid grid-cols-12 gap-1.5"
              >
                <input
                  type="text"
                  value={newKpiName}
                  onChange={(e) => setNewKpiName(e.target.value)}
                  placeholder="新 KPI 指标名"
                  className="col-span-5 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                />
                <input
                  type="number"
                  value={newKpiTarget}
                  onChange={(e) => setNewKpiTarget(Number(e.target.value))}
                  placeholder="目标"
                  className="col-span-3 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md font-mono-tabular"
                />
                <input
                  type="text"
                  value={newKpiUnit}
                  onChange={(e) => setNewKpiUnit(e.target.value)}
                  placeholder="单位"
                  className="col-span-2 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                />
                <button
                  type="submit"
                  className="col-span-2 px-2 py-1.5 bg-accent-600 text-text-white rounded-md hover:bg-accent-700 cursor-pointer"
                >
                  +KPI
                </button>
              </form>
            </div>

            {/* Key Results Quick Editor */}
            <div className="pt-3 border-t border-separator-border space-y-2">
              <div className="font-semibold text-text-primary">关键结果 (KR)</div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newKrText.trim()) return;
                  handleAddInlineKr(inspectorNode, newKrText);
                  setNewKrText('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newKrText}
                  onChange={(e) => setNewKrText(e.target.value)}
                  placeholder="新增 KR..."
                  className="flex-1 px-2.5 py-1.5 bg-background-primary-default border border-border-button-default rounded-md"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-accent-600 text-text-white rounded-md hover:bg-accent-700 cursor-pointer"
                >
                  添加
                </button>
              </form>
            </div>

            {inspectorNode.level === 'personal' && (
              <div
                className="pt-3 border-t border-separator-border space-y-2"
                data-testid="okr-linked-requirements-panel"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-text-primary">关联需求</span>
                  <button
                    type="button"
                    onClick={onNavigateToRequirements}
                    className="text-[11px] font-medium text-accent-600 hover:underline cursor-pointer"
                  >
                    前往需求池
                  </button>
                </div>
                {inspectorNode.linkedRequirementIds.map((reqId) => {
                  const req = reqMap.get(reqId);
                  if (!req) return null;
                  return (
                    <div
                      key={req.id}
                      className="p-2 rounded-lg bg-status-cyan-background/20 border border-status-cyan-background/80 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular font-semibold text-status-cyan-text">
                          {req.code} · {req.requesterDept}
                        </div>
                        <div className="text-text-primary mt-0.5">{req.title}</div>
                      </div>
                      <button
                        type="button"
                        aria-label={`取消关联 ${req.code}`}
                        onClick={() =>
                          onUpdateNode(inspectorNode.id, {
                            linkedRequirementIds:
                              inspectorNode.linkedRequirementIds.filter(
                                (id) => id !== req.id,
                              ),
                          })
                        }
                        className="text-text-tertiary hover:text-text-error-primary cursor-pointer shrink-0"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
                {availableRequirementsToLink.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="选择要关联的原始需求"
                      value={reqSelectId || availableRequirementsToLink[0]?.id || ''}
                      onChange={(e) => setReqSelectId(e.target.value)}
                      className="flex-1 px-2 py-1.5 bg-background-primary-default border border-border-button-default rounded-md min-w-0"
                    >
                      {availableRequirementsToLink.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} · {r.title.slice(0, 20)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid="bind-req-to-okr-btn"
                      onClick={() => {
                        const targetReqId =
                          reqSelectId || availableRequirementsToLink[0]?.id;
                        if (!targetReqId) return;
                        onUpdateNode(inspectorNode.id, {
                          linkedRequirementIds: [
                            ...inspectorNode.linkedRequirementIds,
                            targetReqId,
                          ],
                        });
                        setReqSelectId('');
                      }}
                      className="px-2.5 py-1.5 bg-status-cyan-text hover:bg-status-cyan-text/85 text-text-white rounded-md cursor-pointer shrink-0"
                    >
                      关联
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-separator-border flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onDeleteNode(inspectorNode.id);
                  setInspectorNodeId(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-text-error-primary hover:bg-background-tertiary-error/60 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除此 OKR 节点</span>
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
