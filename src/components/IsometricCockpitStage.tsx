import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Compass,
  Layers,
  Users,
  Map as MapIcon,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlertTriangle,
  Zap,
  Maximize2,
  Minimize2,
  PanelRightOpen,
  PanelRightClose,
  X,
  Gem,
  Lock,
  Unlock,
  ThumbsUp,
  Database,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Play,
  Pause,
  RefreshCw,
  LayoutGrid,
} from 'lucide-react';
import {
  AiAgentWorker,
  CrystalShipment,
  DailyReportEntry,
  FdeProject,
  FdeTask,
  KnowledgeLayerId,
  KnowledgeTowerLayer,
  PerspectiveMode,
  SelectedEntity,
  SpatialEvent,
  TransferBeam,
  VacantBpSlot,
} from '../types/fde';
import {
  AI_AGENT_STATUS_META,
  MemberMetrics,
  evaluateKnowledgeLayerMaintenance,
} from '../utils/fdeMetrics';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { AgentBeeSvg } from './AgentBeeSvg';
import {
  CartDomHandle,
  CartRuntimeSpec,
  ExtrudedBox,
  ExtrudedMinecart3D,
} from './stage/ExtrudedPrimitives';
import { GroundTracksSvg, MemberProjectPair } from './stage/GroundTracksSvg';
import {
  KnowledgeTower3D,
  KnowledgeTowerHud,
  TowerScanStore,
  useTowerScanDriver,
} from './stage/KnowledgeTower3D';
import {
  BpExpansionHud,
  ProjectsGlanceHud,
  TeamWorkloadGlanceHud,
} from './stage/StageGlanceHuds';
import { CityUrbanLayer } from './stage/CityUrbanLayer';
import {
  BOARD_H,
  BOARD_W,
  BP_DORMANT_PIT_LAYOUT,
  FIXED_25D_CAMERA,
  TIME_PHASE_LABEL,
  TOWER_CENTER,
  createShadowProjector,
  getMoleToProjectPath,
  getMoleToResourcePath,
  getProjectRouteCoords,
  getResourceMineRouteCoords,
  resolveSceneLighting,
  resolveStageLayout,
} from './stage/stageGeometry';

interface IsometricCockpitStageProps {
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  tasks: FdeTask[];
  dailyReports: DailyReportEntry[];
  vacantBpSlots: VacantBpSlot[];
  knowledgeLayers: KnowledgeTowerLayer[];
  perspective: PerspectiveMode;
  onChangePerspective: (mode: PerspectiveMode) => void;
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  highlightBottlenecksOnly: boolean;
  onToggleBottleneckHighlight: () => void;
  onQuickDispatchFromEntity: (entity: { type: 'project' | 'member'; id: string }) => void;
  onRunAiAgentCycle?: (agentId: string) => void;
  onToggleAiAgentStatus?: (agentId: string) => void;
  spatialEvents: SpatialEvent[];
  activeTransferBeam: TransferBeam | null;
  activeCrystalShipments: CrystalShipment[];
  onTriggerPulse: () => void;
  onDispatchCrystalDemo: () => void;
  cheerCounts?: Record<string, number>;
  onCheerMember?: (memberId: string) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  bottleneckCount: number;
  inspectorSlot?: React.ReactNode;
}

const PERSPECTIVE_TABS: ReadonlyArray<{
  id: PerspectiveMode;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}> = [
  { id: 'isometric', icon: Compass, label: '全景' },
  { id: 'projects', icon: Layers, label: '项目' },
  { id: 'workload', icon: Users, label: '负荷' },
  { id: 'blueprint', icon: MapIcon, label: '风险与知识' },
];

const RESOURCE_CRYSTALS = [
  { left: 22, top: 24, size: 13, h: 22 },
  { left: 48, top: 24, size: 16, h: 32 },
  { left: 76, top: 22, size: 12, h: 19 },
] as const;

export const IsometricCockpitStage = React.memo(function IsometricCockpitStage({
  projects,
  memberMetrics,
  aiAgents,
  tasks,
  dailyReports,
  vacantBpSlots,
  knowledgeLayers,
  perspective,
  onChangePerspective,
  selected,
  onSelect,
  highlightBottlenecksOnly,
  onToggleBottleneckHighlight,
  onQuickDispatchFromEntity,
  onRunAiAgentCycle,
  onToggleAiAgentStatus,
  spatialEvents,
  activeTransferBeam,
  activeCrystalShipments,
  onTriggerPulse,
  onDispatchCrystalDemo,
  cheerCounts = {},
  onCheerMember,
  isFullscreen,
  onToggleFullscreen,
  inspectorOpen,
  onToggleInspector,
  bottleneckCount,
  inspectorSlot,
}: IsometricCockpitStageProps) {
  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const cameraReadoutRef = useRef<HTMLSpanElement | null>(null);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const agentNameplateRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const memberNameplateRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [autoFitZoom, setAutoFitZoom] = useState(0.68);
  const [zoomOffset, setZoomOffset] = useState(0);
  const [isCameraFixed, setIsCameraFixed] = useState(false);
  const [dragTool, setDragTool] = useState<'pan' | 'orbit'>('pan');
  const [showGlanceHuds, setShowGlanceHuds] = useState(true);
  const [timeLightingEnabled, setTimeLightingEnabled] = useState(false);
  const [sceneNow, setSceneNow] = useState<Date>(() => new Date());
  const [freeCamera, setFreeCamera] = useState({
    rotX: FIXED_25D_CAMERA.rotX as number,
    rotZ: FIXED_25D_CAMERA.rotZ as number,
    panX: FIXED_25D_CAMERA.panX as number,
    panY: FIXED_25D_CAMERA.panY as number,
  });
  const [isDraggingCamera, setIsDraggingCamera] = useState(false);
  const justDraggedRef = useRef(false);
  const liveCameraRef = useRef({
    rotX: FIXED_25D_CAMERA.rotX as number,
    rotZ: FIXED_25D_CAMERA.rotZ as number,
    panX: FIXED_25D_CAMERA.panX as number,
    panY: FIXED_25D_CAMERA.panY as number,
  });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    rotX: number;
    rotZ: number;
    panX: number;
    panY: number;
    mode: 'orbit' | 'pan';
    moved: boolean;
  } | null>(null);

  const [hoveredEntity, setHoveredEntity] = useState<SelectedEntity>(null);
  const [hoverAnchor, setHoverAnchor] = useState<{
    entityType: 'agent' | 'member';
    id: string;
    centerX: number;
    top: number;
    bottom: number;
    vpWidth: number;
    vpHeight: number;
  } | null>(null);
  const [hoveredLayerId, setHoveredLayerId] = useState<KnowledgeLayerId | null>(null);
  const [hoveredResourceMemberId, setHoveredResourceMemberId] = useState<string | null>(null);
  const [cheerBursts, setCheerBursts] = useState<Array<{ id: string; memberId: string }>>([]);
  const [justCheeredId, setJustCheeredId] = useState<string | null>(null);

  const towerScanStoreRef = useRef<TowerScanStore | null>(null);
  if (!towerScanStoreRef.current) {
    towerScanStoreRef.current = new TowerScanStore();
  }
  useTowerScanDriver(towerScanStoreRef.current, stageRootRef);

  const cartDomHandlesRef = useRef<Record<string, CartDomHandle>>({});
  const cartSpecsRef = useRef<CartRuntimeSpec[]>([]);
  const cameraAnglesRef = useRef<{ rotX: number; rotZ: number }>({
    rotX: FIXED_25D_CAMERA.rotX,
    rotZ: FIXED_25D_CAMERA.rotZ,
  });

  const bindCartHandle = useCallback((key: string, handle: CartDomHandle | null) => {
    if (handle) {
      cartDomHandlesRef.current[key] = handle;
    } else {
      delete cartDomHandlesRef.current[key];
    }
  }, []);

  const handleMoleMouseEnter = useCallback((memberId: string) => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setHoveredEntity({ type: 'member', id: memberId });
  }, []);

  const handleMoleMouseLeave = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      setHoveredEntity((prev) => (prev?.type === 'member' ? null : prev));
    }, 150);
  }, []);

  const handleAgentMouseEnter = useCallback((agentId: string) => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setHoveredEntity({ type: 'agent', id: agentId });
  }, []);

  const handleAgentMouseLeave = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      setHoveredEntity((prev) => (prev?.type === 'agent' ? null : prev));
    }, 150);
  }, []);

  const handleSendCheer = useCallback(
    (memberId: string) => {
      onCheerMember?.(memberId);
      const burstId = `cheer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setJustCheeredId(memberId);
      setCheerBursts((prev) => [...prev.slice(-6), { id: burstId, memberId }]);
      window.setTimeout(() => {
        setCheerBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, 1500);
      window.setTimeout(() => {
        setJustCheeredId((prev) => (prev === memberId ? null : prev));
      }, 1400);
    },
    [onCheerMember],
  );

  useEffect(() => {
    if (!timeLightingEnabled) return;
    setSceneNow(new Date());
    const timer = window.setInterval(() => {
      setSceneNow(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, [timeLightingEnabled]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateFit = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const fitScale = Math.min(rect.width / 1640, rect.height / 960);
      setAutoFitZoom(Math.max(0.42, Math.min(1.05, Number(fitScale.toFixed(3)))));
    };

    updateFit();
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || isCameraFixed) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      setZoomOffset((z) => Math.max(-0.32, Math.min(0.55, Number((z + delta).toFixed(3)))));
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isCameraFixed]);

  const activeRotX = isCameraFixed ? FIXED_25D_CAMERA.rotX : freeCamera.rotX;
  const activeRotZ = isCameraFixed ? FIXED_25D_CAMERA.rotZ : freeCamera.rotZ;
  const panX = isCameraFixed ? FIXED_25D_CAMERA.panX : freeCamera.panX;
  const panY = isCameraFixed ? FIXED_25D_CAMERA.panY : freeCamera.panY;
  const activeZoom = Math.max(0.38, Math.min(1.5, autoFitZoom + zoomOffset));

  cameraAnglesRef.current = { rotX: activeRotX, rotZ: activeRotZ };

  const measureHoverAnchor = useCallback((entityType: 'agent' | 'member', id: string) => {
    const vpEl = viewportRef.current;
    const targetEl =
      entityType === 'agent'
        ? agentNameplateRefs.current[id]
        : memberNameplateRefs.current[id];
    if (!vpEl || !targetEl) {
      setHoverAnchor(null);
      return;
    }
    const vpRect = vpEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    if (!vpRect.width || !vpRect.height) {
      setHoverAnchor(null);
      return;
    }
    setHoverAnchor({
      entityType,
      id,
      centerX: targetRect.left + targetRect.width / 2 - vpRect.left,
      top: targetRect.top - vpRect.top,
      bottom: targetRect.bottom - vpRect.top,
      vpWidth: vpRect.width,
      vpHeight: vpRect.height,
    });
  }, []);

  useLayoutEffect(() => {
    if (
      isDraggingCamera ||
      !hoveredEntity ||
      (hoveredEntity.type !== 'agent' && hoveredEntity.type !== 'member')
    ) {
      setHoverAnchor(null);
      return;
    }
    measureHoverAnchor(hoveredEntity.type, hoveredEntity.id);
  }, [
    hoveredEntity,
    isDraggingCamera,
    activeZoom,
    activeRotX,
    activeRotZ,
    panX,
    panY,
    isCameraFixed,
    isFullscreen,
    perspective,
    aiAgents,
    memberMetrics,
    measureHoverAnchor,
  ]);

  // Zero-re-render DOM-driven camera drag (commits once on pointerup)
  useEffect(() => {
    if (!isDraggingCamera) return;
    const viewportEl = viewportRef.current;
    viewportEl?.classList.add('iso-dragging');

    let dragRafId = 0;
    let pendingCam: typeof liveCameraRef.current | null = null;

    const flushCameraDom = () => {
      dragRafId = 0;
      const cam = pendingCam;
      if (!cam) return;
      pendingCam = null;
      liveCameraRef.current = cam;
      cameraAnglesRef.current = { rotX: cam.rotX, rotZ: cam.rotZ };
      if (worldRef.current) {
        worldRef.current.style.transform = `translate3d(${cam.panX}px, ${cam.panY}px, 0px) scale(${activeZoom}) rotateX(${cam.rotX}deg) rotateZ(${cam.rotZ}deg)`;
        worldRef.current.style.setProperty('--inv-rot-z', `${-cam.rotZ}deg`);
        worldRef.current.style.setProperty('--inv-rot-x', `${-cam.rotX}deg`);
      }
      if (cameraReadoutRef.current) {
        cameraReadoutRef.current.textContent = `${Math.round(cam.rotX)}° / ${Math.round(cam.rotZ)}°`;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        drag.moved = true;
        justDraggedRef.current = true;
      }

      if (drag.mode === 'pan') {
        const maxPanX = Math.max(360, Math.round(1150 * activeZoom - 320));
        const maxPanY = Math.max(320, Math.round(920 * activeZoom - 200));
        pendingCam = {
          rotX: drag.rotX,
          rotZ: drag.rotZ,
          panX: Math.max(-maxPanX, Math.min(maxPanX, Math.round(drag.panX + dx))),
          panY: Math.max(-maxPanY, Math.min(maxPanY, Math.round(drag.panY + dy))),
        };
      } else {
        pendingCam = {
          panX: drag.panX,
          panY: drag.panY,
          rotZ: Math.max(-85, Math.min(45, Number((drag.rotZ + dx * 0.25).toFixed(1)))),
          rotX: Math.max(16, Math.min(72, Number((drag.rotX - dy * 0.22).toFixed(1)))),
        };
      }

      if (!dragRafId) {
        dragRafId = window.requestAnimationFrame(flushCameraDom);
      }
    };

    const onPointerUp = () => {
      if (dragRafId) {
        window.cancelAnimationFrame(dragRafId);
        flushCameraDom();
      }
      viewportEl?.classList.remove('iso-dragging');
      dragRef.current = null;
      setFreeCamera(liveCameraRef.current);
      setIsDraggingCamera(false);
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      if (dragRafId) window.cancelAnimationFrame(dragRafId);
      viewportEl?.classList.remove('iso-dragging');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isDraggingCamera, activeZoom]);

  // Dirty-checked 60fps Ref-Driven 2.5D Minecart Bezier Engine (auto-pauses when tab hidden)
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const hideCart = (handle: CartDomHandle) => {
      if (handle.lastVisible !== false) {
        handle.root!.style.opacity = '0';
        handle.lastVisible = false;
      }
    };

    const evalCartFrame = (nowMs: number) => {
      const specs = cartSpecsRef.current;
      const { rotX, rotZ } = cameraAnglesRef.current;

      for (const spec of specs) {
        const handle = cartDomHandlesRef.current[spec.key];
        if (!handle?.root) continue;

        if (!spec.highlighted) {
          hideCart(handle);
          continue;
        }

        let u = 0;
        if (prefersReducedMotion) {
          u = 0.24;
        } else if (spec.express && spec.createdAt !== undefined) {
          const elapsedSec = (nowMs - spec.createdAt) / 1000;
          if (elapsedSec < 0 || elapsedSec >= spec.cycleDur) {
            hideCart(handle);
            continue;
          }
          u = elapsedSec / spec.cycleDur;
        } else {
          const tSec = nowMs / 1000 - spec.beginOffsetSec;
          u = (((tSec % spec.cycleDur) + spec.cycleDur) % spec.cycleDur) / spec.cycleDur;
        }

        const outEnd = spec.express ? 0.51 : 0.47;
        const retStart = spec.express ? 0.54 : 0.50;
        const retEnd = spec.express ? 0.99 : 0.97;

        let s = 0;
        let outbound = true;
        let visible = true;

        if (u < outEnd) {
          outbound = true;
          s = u / outEnd;
        } else if (u >= retStart && u < retEnd) {
          outbound = false;
          s = (u - retStart) / (retEnd - retStart);
        } else {
          visible = false;
        }

        if (!visible) {
          hideCart(handle);
          continue;
        }

        const b = outbound ? s : 1 - s;
        const mt = 1 - b;
        const { p0, ctrl, p1 } = spec;
        const x = mt * mt * p0.x + 2 * mt * b * ctrl.x + b * b * p1.x;
        const y = mt * mt * p0.y + 2 * mt * b * ctrl.y + b * b * p1.y;

        let dx = 2 * mt * (ctrl.x - p0.x) + 2 * b * (p1.x - ctrl.x);
        let dy = 2 * mt * (ctrl.y - p0.y) + 2 * b * (p1.y - ctrl.y);
        if (!outbound) {
          dx = -dx;
          dy = -dy;
        }
        const deg = Math.atan2(dy, dx) * (180 / Math.PI);
        const activeScale = outbound ? spec.scale : spec.scale * 0.95;

        if (handle.lastVisible !== true) {
          handle.root.style.opacity = '1';
          handle.lastVisible = true;
        }
        handle.root.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 3px) rotateZ(${deg.toFixed(1)}deg) scale(${activeScale.toFixed(2)})`;

        if (handle.lastOutbound !== outbound && handle.loaded && handle.empty) {
          handle.loaded.style.display = outbound ? 'block' : 'none';
          handle.empty.style.display = outbound ? 'none' : 'block';
          handle.lastOutbound = outbound;
        }
        if (handle.driver) {
          const nextDriverRot = `translate3d(-50%, -82%, 17px) rotateZ(${(-rotZ - deg).toFixed(1)}deg) rotateX(${(-rotX).toFixed(1)}deg)`;
          if (handle.lastDriverRot !== nextDriverRot) {
            handle.driver.style.transform = nextDriverRot;
            handle.lastDriverRot = nextDriverRot;
          }
        }
      }
    };

    if (prefersReducedMotion) {
      evalCartFrame(performance.now());
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (!document.hidden) {
        evalCartFrame(now);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleToggleCameraMode = () => {
    if (isCameraFixed) {
      const resetCam = {
        rotX: FIXED_25D_CAMERA.rotX as number,
        rotZ: FIXED_25D_CAMERA.rotZ as number,
        panX: FIXED_25D_CAMERA.panX as number,
        panY: FIXED_25D_CAMERA.panY as number,
      };
      liveCameraRef.current = resetCam;
      setFreeCamera(resetCam);
      setIsCameraFixed(false);
    } else {
      setIsCameraFixed(true);
    }
  };

  const handleResetView = () => {
    const resetCam = {
      rotX: FIXED_25D_CAMERA.rotX as number,
      rotZ: FIXED_25D_CAMERA.rotZ as number,
      panX: FIXED_25D_CAMERA.panX as number,
      panY: FIXED_25D_CAMERA.panY as number,
    };
    liveCameraRef.current = resetCam;
    setZoomOffset(0);
    setFreeCamera(resetCam);
    onSelect(null);
  };

  const hoveredMemberId =
    hoveredEntity?.type === 'member' ? hoveredEntity.id : null;
  const activeFocus = hoveredEntity ?? selected;

  const { resolvedProjects, resolvedMemberMetrics, resolvedAgents } = useMemo(
    () => resolveStageLayout(projects, memberMetrics, aiAgents),
    [projects, memberMetrics, aiAgents],
  );

  // O(1) indexed lookups (replaces repeated .find/.filter/.some in render loops)
  const {
    memberById,
    projectById,
    agentById,
    tasksByProjectId,
    tasksByMemberId,
    reportsByProjectId,
    eventsByEntityKey,
  } = useMemo(() => {
    const mMap = new Map<string, (typeof resolvedMemberMetrics)[number]>();
    for (const mm of resolvedMemberMetrics) mMap.set(mm.member.id, mm);

    const pMap = new Map<string, FdeProject>();
    for (const p of resolvedProjects) pMap.set(p.id, p);

    const aMap = new Map<string, AiAgentWorker>();
    for (const a of resolvedAgents) aMap.set(a.id, a);

    const tpMap = new Map<string, FdeTask[]>();
    const tmMap = new Map<string, FdeTask[]>();
    for (const t of tasks) {
      const pList = tpMap.get(t.projectId);
      if (pList) pList.push(t);
      else tpMap.set(t.projectId, [t]);

      const mList = tmMap.get(t.assigneeId);
      if (mList) mList.push(t);
      else tmMap.set(t.assigneeId, [t]);
    }

    const rMap = new Map<string, DailyReportEntry[]>();
    for (const r of dailyReports) {
      const list = rMap.get(r.projectId);
      if (list) list.push(r);
      else rMap.set(r.projectId, [r]);
    }

    const eMap = new Map<string, SpatialEvent[]>();
    for (const ev of spatialEvents) {
      const key = `${ev.entityType}::${ev.entityId}`;
      const list = eMap.get(key);
      if (list) list.push(ev);
      else eMap.set(key, [ev]);
    }

    return {
      memberById: mMap,
      projectById: pMap,
      agentById: aMap,
      tasksByProjectId: tpMap,
      tasksByMemberId: tmMap,
      reportsByProjectId: rMap,
      eventsByEntityKey: eMap,
    };
  }, [resolvedMemberMetrics, resolvedProjects, resolvedAgents, tasks, dailyReports, spatialEvents]);

  const focusedAgent =
    activeFocus?.type === 'agent' ? agentById.get(activeFocus.id) ?? null : null;

  const focusedProject =
    activeFocus?.type === 'project' ? projectById.get(activeFocus.id) ?? null : null;

  const ambientState = useMemo(() => {
    if (focusedProject) return focusedProject.status;
    if (projects.some((p) => p.status === 'critical')) return 'critical';
    if (projects.some((p) => p.status === 'warning')) return 'warning';
    return 'nominal';
  }, [focusedProject, projects]);

  const { lighting: ambientLight, phase: timePhase } = useMemo(
    () => resolveSceneLighting(ambientState, timeLightingEnabled, sceneNow),
    [ambientState, timeLightingEnabled, sceneNow],
  );

  const castVec = useMemo(
    () =>
      createShadowProjector(
        activeRotX,
        activeRotZ,
        ambientLight.sunAzimuthOffsetDeg,
        ambientLight.sunLengthScale,
      ),
    [activeRotX, activeRotZ, ambientLight.sunAzimuthOffsetDeg, ambientLight.sunLengthScale],
  );

  const formattedClock = sceneNow.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const TimePhaseIcon =
    timePhase === 'night'
      ? Moon
      : timePhase === 'dusk'
      ? Sunset
      : timePhase === 'dawn'
      ? Sunrise
      : Sun;

  const uniqueMemberProjectPairs = useMemo<MemberProjectPair[]>(() => {
    const pairRecord: Record<string, MemberProjectPair> = {};
    for (const t of tasks) {
      const mm = memberById.get(t.assigneeId);
      const proj = projectById.get(t.projectId);
      if (!mm || !proj) continue;
      const key = `${mm.member.id}::${proj.id}`;
      if (!pairRecord[key]) {
        pairRecord[key] = { mm, proj, task: t };
      }
    }
    return Object.values(pairRecord);
  }, [tasks, memberById, projectById]);

  const mainRailTracks = useMemo<string[]>(
    () => [
      ...resolvedProjects.map((p) => getProjectRouteCoords(p).forwardPath),
      ...resolvedMemberMetrics.map((mm) => getResourceMineRouteCoords(mm.member).forwardPath),
      ...uniqueMemberProjectPairs.map(({ mm, proj }) =>
        getMoleToProjectPath(mm.member.gridPos, proj.gridPos),
      ),
      ...resolvedMemberMetrics.map((mm) => getMoleToResourcePath(mm.member)),
    ],
    [resolvedProjects, resolvedMemberMetrics, uniqueMemberProjectPairs],
  );

  const cartSpecs: CartRuntimeSpec[] = useMemo(
    () => [
      ...resolvedProjects.map((proj, idx) => {
        const route = getProjectRouteCoords(proj);
        const pTasks = tasksByProjectId.get(proj.id) ?? [];
        const primaryTask = pTasks[0];
        const driverMember =
          (primaryTask ? memberById.get(primaryTask.assigneeId)?.member : undefined) ??
          resolvedMemberMetrics[idx % resolvedMemberMetrics.length]?.member;
        const isFocusedProject =
          activeFocus?.type === 'project' && activeFocus.id === proj.id;
        const isFocusedDriver =
          activeFocus?.type === 'member' &&
          pTasks.some((t) => t.assigneeId === activeFocus.id);
        const highlighted = highlightBottlenecksOnly
          ? proj.status === 'critical' || proj.status === 'warning'
          : perspective === 'blueprint' ||
            !activeFocus ||
            isFocusedProject ||
            isFocusedDriver ||
            activeFocus.type === 'knowledge-tower';
        const cycleDur =
          proj.status === 'critical' ? 10.6 : proj.status === 'warning' ? 9.6 : 8.4;
        return {
          key: `proj-cart-${proj.id}`,
          p0: route.p0,
          ctrl: route.ctrl,
          p1: route.p1,
          cycleDur,
          beginOffsetSec: -(idx * 1.35),
          scale: 0.96,
          express: false,
          driverVariant: driverMember?.moleVariant ?? 'foreman',
          highlighted,
        };
      }),
      ...resolvedMemberMetrics.map((mm, idx) => {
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
        return {
          key: `res-cart-${member.id}`,
          p0: route.p0,
          ctrl: route.ctrl,
          p1: route.p1,
          cycleDur: 9.0 + (idx % 3) * 0.7,
          beginOffsetSec: -(idx * 1.15 + 0.6),
          scale: 0.92,
          express: false,
          driverVariant: member.moleVariant,
          highlighted: resHighlighted,
        };
      }),
      ...activeCrystalShipments.flatMap((shipment, sIdx) => {
        const senderMember = memberById.get(shipment.fromMemberId)?.member;
        if (!senderMember) return [];
        const senderTask = (tasksByMemberId.get(senderMember.id) ?? [])[0];
        const senderProj = senderTask ? projectById.get(senderTask.projectId) : undefined;
        const route =
          sIdx % 2 === 1 || !senderProj
            ? getResourceMineRouteCoords(senderMember)
            : getProjectRouteCoords(senderProj);
        return [
          {
            key: `express-cart-${shipment.id}`,
            p0: route.p0,
            ctrl: route.ctrl,
            p1: route.p1,
            cycleDur: 1.8,
            beginOffsetSec: 0,
            createdAt: shipment.createdAt,
            scale: 1.18,
            express: true,
            driverVariant: senderMember.moleVariant,
            highlighted: true,
          },
        ];
      }),
    ],
    [
      resolvedProjects,
      resolvedMemberMetrics,
      tasksByProjectId,
      tasksByMemberId,
      memberById,
      projectById,
      activeFocus,
      hoveredResourceMemberId,
      highlightBottlenecksOnly,
      perspective,
      activeCrystalShipments,
    ],
  );
  cartSpecsRef.current = cartSpecs;

  const { totalTowerItems, maintenanceLayerCount } = useMemo(() => {
    let total = 0;
    let maint = 0;
    for (const layer of knowledgeLayers) {
      total += layer.items.length;
      if (evaluateKnowledgeLayerMaintenance(layer).needsMaintenance) maint += 1;
    }
    return { totalTowerItems: total, maintenanceLayerCount: maint };
  }, [knowledgeLayers]);

  const selectedTowerLayerId =
    selected?.type === 'knowledge-tower' ? selected.layerId ?? 'ai-trends' : null;
  const activeTowerLayer = useMemo(
    () =>
      knowledgeLayers.find((l) => l.id === (hoveredLayerId ?? selectedTowerLayerId)) ??
      null,
    [knowledgeLayers, hoveredLayerId, selectedTowerLayerId],
  );

  return (
    <div
      ref={stageRootRef}
      data-testid="cockpit-stage"
      data-perspective={perspective}
      data-ambient-state={ambientState}
      data-lighting-mode={timeLightingEnabled ? 'realtime' : 'status'}
      data-time-phase={timePhase}
      data-tower-scan="sweeping"
      data-camera-fixed={isCameraFixed ? 'true' : 'false'}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-white flex flex-col select-none'
          : 'relative flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden select-none'
      }
    >
      {/* Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 border-b border-slate-200 bg-slate-50/90 z-20 shrink-0">
        <div
          role="tablist"
          aria-label="驾驶舱图层"
          className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg overflow-x-auto"
        >
          {PERSPECTIVE_TABS.map((item) => {
            const Icon = item.icon;
            const active = perspective === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-perspective-tab={item.id}
                onClick={() => onChangePerspective(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDispatchCrystalDemo}
            data-testid="dispatch-crystal-btn"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-cyan-800 bg-cyan-50 border border-cyan-200 hover:bg-cyan-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gem className="w-3.5 h-3.5 text-cyan-600" />
            <span>运送晶石</span>
          </button>

          <button
            type="button"
            onClick={onTriggerPulse}
            data-testid="trigger-pulse-btn"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            <span>推进一次</span>
          </button>

          <button
            type="button"
            aria-pressed={highlightBottlenecksOnly}
            onClick={onToggleBottleneckHighlight}
            data-testid="toggle-bottlenecks-btn"
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              highlightBottlenecksOnly
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>仅看风险</span>
          </button>

          <button
            type="button"
            aria-pressed={showGlanceHuds}
            onClick={() => setShowGlanceHuds((v) => !v)}
            data-testid="toggle-glance-huds-btn"
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showGlanceHuds
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>态势总览</span>
          </button>

          <button
            type="button"
            aria-expanded={inspectorOpen}
            onClick={onToggleInspector}
            data-testid="toggle-inspector-btn"
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              inspectorOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span className="font-mono-tabular">
              详情{bottleneckCount > 0 ? ` (${bottleneckCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={timeLightingEnabled}
            onClick={() => {
              setSceneNow(new Date());
              setTimeLightingEnabled((prev) => !prev);
            }}
            data-testid="toggle-time-lighting-btn"
            data-time-phase={timePhase}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              timeLightingEnabled
                ? ambientLight.isDarkScene
                  ? 'bg-slate-900 text-cyan-200 border-cyan-500/60 hover:bg-slate-800'
                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <TimePhaseIcon
              className={`w-3.5 h-3.5 ${
                timeLightingEnabled
                  ? ambientLight.isDarkScene
                    ? 'text-cyan-300'
                    : 'text-amber-600'
                  : 'text-slate-500'
              }`}
            />
            <span className="font-mono-tabular">
              {timeLightingEnabled
                ? `${TIME_PHASE_LABEL[timePhase]} ${formattedClock}`
                : '实时光照'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={!isCameraFixed}
            onClick={handleToggleCameraMode}
            data-testid="toggle-camera-btn"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCameraFixed
                ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                : 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100'
            }`}
          >
            {isCameraFixed ? (
              <Lock className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span>{isCameraFixed ? '固定视角' : '自由视角'}</span>
          </button>

          <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
            <button
              type="button"
              aria-label="缩小画布"
              onClick={() => setZoomOffset((z) => Math.max(-0.32, z - 0.08))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono-tabular text-slate-500 border-x border-slate-200">
              {Math.round(activeZoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="放大画布"
              onClick={() => setZoomOffset((z) => Math.min(0.55, z + 0.08))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="重置视角"
              onClick={handleResetView}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 border-l border-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            aria-pressed={isFullscreen}
            onClick={onToggleFullscreen}
            data-testid="toggle-fullscreen-btn"
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFullscreen
                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
          </button>
        </div>
      </div>

      {/* 2.5D City & Mining Canvas */}
      <div
        ref={viewportRef}
        className={`relative iso-viewport w-full overflow-hidden ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[clamp(500px,72vh,880px)]'
        } ${
          isCameraFixed
            ? ''
            : isDraggingCamera
            ? 'cursor-grabbing touch-none'
            : 'cursor-grab touch-none'
        }`}
        style={{
          perspectiveOrigin: '50% 50%',
          backgroundColor: ambientLight.viewportBg,
          backgroundImage: ambientLight.viewportOverlay,
          backgroundSize: '100% 100%',
          transition: 'background-color 650ms ease',
        }}
        onPointerDown={(e) => {
          if (isCameraFixed) return;
          if (e.button !== 0 && e.button !== 2) return;
          if (hoverLeaveTimerRef.current !== null) {
            window.clearTimeout(hoverLeaveTimerRef.current);
            hoverLeaveTimerRef.current = null;
          }
          setHoveredEntity(null);
          setHoverAnchor(null);
          justDraggedRef.current = false;
          liveCameraRef.current = { ...freeCamera };
          const isSecondaryGesture = e.button === 2 || e.shiftKey || e.altKey;
          const effectiveMode = isSecondaryGesture
            ? dragTool === 'pan'
              ? 'orbit'
              : 'pan'
            : dragTool;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            rotX: freeCamera.rotX,
            rotZ: freeCamera.rotZ,
            panX: freeCamera.panX,
            panY: freeCamera.panY,
            mode: effectiveMode,
            moved: false,
          };
          setIsDraggingCamera(true);
        }}
        onContextMenu={(e) => {
          if (!isCameraFixed) {
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          if (justDraggedRef.current) return;
          if (e.target === e.currentTarget) {
            onSelect(null);
          }
        }}
      >
        {/* Top-Left 10-Layer Knowledge Tower Index (isolated scan subscription) */}
        {showGlanceHuds && (
          <KnowledgeTowerHud
            store={towerScanStoreRef.current}
            knowledgeLayers={knowledgeLayers}
            selected={selected}
            hoveredLayerId={hoveredLayerId}
            onHoverLayer={setHoveredLayerId}
            onSelect={onSelect}
            ambientLight={ambientLight}
            totalTowerItems={totalTowerItems}
            maintenanceLayerCount={maintenanceLayerCount}
          />
        )}

        {/* Bottom-Left 7 BP Expansion Bays Glance Ledger */}
        {showGlanceHuds && (
          <BpExpansionHud
            vacantBpSlots={vacantBpSlots}
            memberMetrics={resolvedMemberMetrics}
            selected={selected}
            onSelect={onSelect}
            ambientLight={ambientLight}
          />
        )}

        {/* Top-Right & Bottom-Right Single-Glance Telemetry Wings (yield to InspectorPanel when open) */}
        {showGlanceHuds && !inspectorOpen && (
          <>
            <ProjectsGlanceHud
              projects={resolvedProjects}
              selected={selected}
              onSelect={onSelect}
              ambientLight={ambientLight}
            />
            <TeamWorkloadGlanceHud
              memberMetrics={resolvedMemberMetrics}
              aiAgents={resolvedAgents}
              tasks={tasks}
              selected={selected}
              onSelect={onSelect}
              ambientLight={ambientLight}
            />
          </>
        )}

        {/* Free Camera Angle Presets & Pan/Orbit Mode (centered bottom, accessible on small screens) */}
        {!isCameraFixed && (
          <div
            className={`flex max-w-[calc(100%-24px)] overflow-x-auto whitespace-nowrap absolute bottom-3 left-1/2 -translate-x-1/2 z-20 items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border shadow-sm transition-colors ${
              ambientLight.isDarkScene
                ? 'bg-slate-900/95 border-cyan-500/35 text-slate-200'
                : 'bg-white/95 border-blue-200 text-slate-700'
            }`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            data-testid="free-camera-controls"
          >
            <div
              className={`flex items-center p-0.5 rounded-md ${
                ambientLight.isDarkScene ? 'bg-slate-800' : 'bg-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => setDragTool('pan')}
                className={`px-1.5 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  dragTool === 'pan'
                    ? ambientLight.isDarkScene
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white text-blue-700 shadow-xs'
                    : ambientLight.isDarkScene
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                平移
              </button>
              <button
                type="button"
                onClick={() => setDragTool('orbit')}
                className={`px-1.5 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  dragTool === 'orbit'
                    ? ambientLight.isDarkScene
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white text-blue-700 shadow-xs'
                    : ambientLight.isDarkScene
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                旋转
              </button>
            </div>
            <span
              aria-hidden="true"
              className={ambientLight.isDarkScene ? 'text-slate-700' : 'text-slate-300'}
            >
              |
            </span>
            <span
              ref={cameraReadoutRef}
              className={`font-mono-tabular ${
                ambientLight.isDarkScene ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {Math.round(activeRotX)}° / {Math.round(activeRotZ)}°
            </span>
            <span
              aria-hidden="true"
              className={ambientLight.isDarkScene ? 'text-slate-700' : 'text-slate-300'}
            >
              |
            </span>
            <button
              type="button"
              onClick={() => {
                const cam = {
                  rotX: FIXED_25D_CAMERA.rotX,
                  rotZ: FIXED_25D_CAMERA.rotZ,
                  panX: FIXED_25D_CAMERA.panX,
                  panY: FIXED_25D_CAMERA.panY,
                };
                liveCameraRef.current = cam;
                setFreeCamera(cam);
              }}
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                ambientLight.isDarkScene ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
              }`}
            >
              标准
            </button>
            <button
              type="button"
              onClick={() =>
                setFreeCamera((p) => {
                  const cam = { ...p, rotX: 24, rotZ: -12 };
                  liveCameraRef.current = cam;
                  return cam;
                })
              }
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                ambientLight.isDarkScene ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
              }`}
            >
              俯视
            </button>
            <button
              type="button"
              onClick={() =>
                setFreeCamera((p) => {
                  const cam = { ...p, rotX: 64, rotZ: -44 };
                  liveCameraRef.current = cam;
                  return cam;
                })
              }
              className={`px-1.5 py-0.5 rounded cursor-pointer ${
                ambientLight.isDarkScene ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
              }`}
            >
              斜视
            </button>
            <button
              type="button"
              onClick={() => setIsCameraFixed(true)}
              className={`px-1.5 py-0.5 rounded font-medium cursor-pointer ${
                ambientLight.isDarkScene
                  ? 'bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
            >
              锁定
            </button>
          </div>
        )}

        {/* Screen-space Hover Info Cards (lifted above 3D Knowledge Tower & extrusions) */}
        {hoverAnchor && (() => {
          const safeHalf = Math.min(142, Math.floor(hoverAnchor.vpWidth / 2));
          const clampedLeft = Math.max(
            safeHalf,
            Math.min(hoverAnchor.vpWidth - safeHalf, hoverAnchor.centerX),
          );
          const openBelow = hoverAnchor.top < 230;
          const anchorTop = openBelow ? hoverAnchor.bottom + 6 : hoverAnchor.top - 6;
          const anchorTransform = openBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';

          if (hoverAnchor.entityType === 'agent') {
            const hoveredAgent = agentById.get(hoverAnchor.id);
            if (!hoveredAgent) return null;
            const isPaused = hoveredAgent.status === 'paused';
            const statusMeta = AI_AGENT_STATUS_META[hoveredAgent.status];
            return (
              <div
                data-testid="agent-hover-card"
                className="absolute z-[25] w-[248px] bg-white border border-slate-300 rounded-lg shadow-xl p-2.5 text-left space-y-2"
                style={{
                  left: `${clampedLeft}px`,
                  top: `${anchorTop}px`,
                  transform: anchorTransform,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onMouseEnter={() => handleAgentMouseEnter(hoveredAgent.id)}
                onMouseLeave={handleAgentMouseLeave}
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {hoveredAgent.name} · {hoveredAgent.role}
                  </span>
                  <span className={`text-[11px] font-medium shrink-0 ${statusMeta.textColor}`}>
                    {statusMeta.label}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 rounded p-1.5 border border-slate-100 font-mono-tabular">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {hoveredAgent.tasksCompletedToday}
                    </div>
                    <div className="text-[9.5px] text-slate-500">今日处理</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {hoveredAgent.pendingQueue}
                    </div>
                    <div className="text-[9.5px] text-slate-500">队列</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {hoveredAgent.avgLatencySec}s
                    </div>
                    <div className="text-[9.5px] text-slate-500">均值耗时</div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {hoveredAgent.currentJob}
                </p>

                <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5">
                  {onRunAiAgentCycle && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRunAiAgentCycle(hoveredAgent.id);
                      }}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-slate-900 text-white hover:bg-blue-600 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>巡检一次</span>
                    </button>
                  )}
                  {onToggleAiAgentStatus && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleAiAgentStatus(hoveredAgent.id);
                      }}
                      className="flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-3 h-3" />
                          <span>恢复</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3 h-3" />
                          <span>暂停</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          }

          const hoveredMm = memberById.get(hoverAnchor.id);
          if (!hoveredMm) return null;
          const { member } = hoveredMm;
          const mTasks = tasksByMemberId.get(member.id) ?? [];
          const linkedProjects = projects.filter((p) =>
            mTasks.some((t) => t.projectId === p.id),
          );
          const memberCheerCount = cheerCounts[member.id] ?? 0;

          return (
            <div
              data-testid="member-hover-card"
              className="absolute z-[25] w-[244px] bg-white border border-slate-300 rounded-lg shadow-xl p-2.5 text-left space-y-2"
              style={{
                left: `${clampedLeft}px`,
                top: `${anchorTop}px`,
                transform: anchorTransform,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => handleMoleMouseEnter(member.id)}
              onMouseLeave={handleMoleMouseLeave}
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {member.name} · {member.role}
                </span>
                <span className="text-[11px] font-mono-tabular text-slate-600 shrink-0">
                  {hoveredMm.assignedHours}/{member.capacityHours}h
                </span>
              </div>

              <div className="space-y-1.5">
                {linkedProjects.map((proj) => (
                  <div key={proj.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-slate-800 truncate">{proj.name}</span>
                      <span
                        className={`font-mono-tabular font-semibold shrink-0 ${
                          proj.status === 'critical'
                            ? 'text-red-600'
                            : proj.status === 'warning'
                            ? 'text-amber-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {proj.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className={`h-full rounded-xs ${
                          proj.status === 'critical'
                            ? 'bg-red-600'
                            : proj.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-blue-600'
                        }`}
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 pt-1 border-t border-slate-100">
                {mTasks.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 text-[10px] text-slate-700"
                  >
                    <span className="truncate">{t.title}</span>
                    <span
                      className={`font-mono-tabular shrink-0 ${
                        t.isBottleneck ? 'text-red-600 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {t.progress}% · {t.hours}h
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSendCheer(member.id);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                    justCheeredId === member.id
                      ? 'bg-emerald-600 text-white shadow-sm scale-[1.02]'
                      : 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{justCheeredId === member.id ? '已加油' : '加油'}</span>
                </button>
                {memberCheerCount > 0 && (
                  <span className="text-[10px] font-mono-tabular text-amber-700 font-semibold shrink-0">
                    {memberCheerCount}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {/* Slide-Over Detail & Dispatch Inspector Drawer */}
        {inspectorOpen && inspectorSlot && (
          <div
            className="absolute top-3.5 right-3.5 bottom-3.5 w-[320px] xl:w-[360px] 2xl:w-[400px] max-w-[92vw] z-30 shadow-2xl rounded-xl overflow-hidden flex flex-col"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            data-testid="stage-inspector-drawer"
          >
            {!selected && (
              <button
                type="button"
                onClick={onToggleInspector}
                aria-label="收起详情面板"
                className="absolute top-3 right-3 z-20 p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="flex-1 min-h-0">{inspectorSlot}</div>
          </div>
        )}

        {/* 3D Transformed City & Mining Plateau (absolutely centered so flex never shrinks 2800x2200) */}
        <div
          ref={worldRef}
          className="iso-world absolute left-1/2 top-1/2 shrink-0"
          onClickCapture={(e) => {
            if (justDraggedRef.current) {
              e.stopPropagation();
            }
          }}
          style={
            {
              width: `${BOARD_W}px`,
              height: `${BOARD_H}px`,
              marginLeft: `${-BOARD_W / 2}px`,
              marginTop: `${-BOARD_H / 2}px`,
              transformOrigin: 'center center',
              '--inv-rot-z': `${-activeRotZ}deg`,
              '--inv-rot-x': `${-activeRotX}deg`,
              transform: `translate3d(${panX}px, ${panY}px, 0px) scale(${activeZoom}) rotateX(${activeRotX}deg) rotateZ(${activeRotZ}deg)`,
            } as React.CSSProperties
          }
        >
          {/* Full-Screen 2.5D Isometric City Ground Plane (No Disc) */}
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: ambientLight.slabBg,
              transition: 'background-color 650ms ease',
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (justDraggedRef.current) return;
              onSelect(null);
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: ambientLight.slabWash,
                transition: 'background 650ms ease',
              }}
            />

            <CityUrbanLayer
              memberMetrics={resolvedMemberMetrics}
              projectById={projectById}
              selected={selected}
              hoveredMemberId={hoveredMemberId}
              hoveredResourceMemberId={hoveredResourceMemberId}
              ambientLight={ambientLight}
              castVec={castVec}
            />
          </div>

          {/* 4 Civic Plaza Corner Beacons around Central Knowledge Skyscraper */}
          {[
            { dx: -124, dy: -82 },
            { dx: 124, dy: -82 },
            { dx: 124, dy: 82 },
            { dx: -124, dy: 82 },
          ].map((off, idx) => (
            <div
              key={`plaza-beacon-${idx}`}
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: `${TOWER_CENTER.x + off.dx - 7}px`,
                top: `${TOWER_CENTER.y + off.dy - 7}px`,
                width: '14px',
                height: '14px',
                transformStyle: 'preserve-3d',
              }}
            >
              <ExtrudedBox
                width={14}
                depth={14}
                height={20}
                baseZ={0}
                topColor={ambientLight.isDarkScene ? '#67E8F9' : '#A5F3FC'}
                southColor={ambientLight.isDarkScene ? '#0891B2' : '#06B6D4'}
                eastColor={ambientLight.isDarkScene ? '#164E63' : '#0E7490'}
                borderColor="rgba(255,255,255,0.45)"
              />
            </div>
          ))}

          {/* 7 Spacious 2.5D SW City BP Expansion Plots (114x76) */}
          {vacantBpSlots.map((slot) => {
            const pos = BP_DORMANT_PIT_LAYOUT[slot.id] ?? {
              x: 920,
              y: 1345,
              shortLabel: slot.department,
              tier: 'outer' as const,
              ringLink: { x: 920, y: 1300 },
            };
            const pitW = 114;
            const pitD = 76;
            const pitH = 11;
            const isCovered = Boolean(slot.coveredByMemberId);
            const coveringMember = slot.coveredByMemberId
              ? memberById.get(slot.coveredByMemberId)?.member
              : undefined;
            const isSlotSelected =
              selected?.type === 'vacant-bp' &&
              (!selected.slotId || selected.slotId === slot.id);
            const isExactSlotSelected =
              selected?.type === 'vacant-bp' && selected.slotId === slot.id;
            const pitShadow = castVec(pitH + 5, isExactSlotSelected ? 6 : 0);

            return (
              <div
                key={slot.id}
                className="iso-node"
                data-entity-type="vacant-bp"
                data-entity-id={slot.id}
                data-status={isCovered ? 'covered' : 'halted'}
                style={{
                  position: 'absolute',
                  left: `${pos.x - pitW / 2}px`,
                  top: `${pos.y - pitD / 2}px`,
                  width: `${pitW}px`,
                  height: `${pitD}px`,
                  zIndex: isExactSlotSelected ? 52 : isSlotSelected ? 40 : 14,
                  opacity: highlightBottlenecksOnly ? 0.42 : isCovered ? 0.98 : 0.92,
                  transform: isExactSlotSelected ? 'translateZ(5px)' : 'translateZ(0px)',
                }}
              >
                {isExactSlotSelected && (
                  <div
                    className="absolute -inset-2.5 rounded-xl border-2 border-amber-600 pointer-events-none"
                    style={{
                      transform: 'translateZ(2px)',
                      boxShadow: '0 0 0 5px rgba(217, 119, 6, 0.2)',
                    }}
                  />
                )}

                <div
                  className="absolute inset-0 rounded-xl pointer-events-none"
                  style={{
                    backgroundColor: ambientLight.umbraColor,
                    boxShadow: `0 0 ${pitShadow.blur * 2}px ${Math.round(pitShadow.blur * 0.35)}px ${ambientLight.umbraColor}`,
                    transform: `translate3d(${pitShadow.dx}px, ${pitShadow.dy}px, 1px)`,
                  }}
                />

                {/* Outer Dock Base */}
                <ExtrudedBox
                  width={pitW}
                  depth={pitD}
                  height={pitH}
                  baseZ={0}
                  topColor={
                    ambientLight.isDarkScene
                      ? isCovered
                        ? '#065F46'
                        : '#1E293B'
                      : isCovered
                      ? '#D1FAE5'
                      : '#E5E0D5'
                  }
                  southColor={
                    ambientLight.isDarkScene
                      ? isCovered
                        ? '#047857'
                        : '#334155'
                      : isCovered
                      ? '#34D399'
                      : '#B4ABA0'
                  }
                  eastColor={
                    ambientLight.isDarkScene
                      ? isCovered
                        ? '#064E3B'
                        : '#0F172A'
                      : isCovered
                      ? '#059669'
                      : '#8A8176'
                  }
                  borderColor={
                    isExactSlotSelected
                      ? 'rgba(217, 119, 6, 0.9)'
                      : isCovered
                      ? 'rgba(16, 185, 129, 0.72)'
                      : ambientLight.isDarkScene
                      ? 'rgba(245, 158, 11, 0.45)'
                      : 'rgba(180, 83, 9, 0.42)'
                  }
                />

                {/* Upper Dock Apron */}
                <div
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '7px',
                    width: `${pitW - 16}px`,
                    height: `${pitD - 14}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={pitW - 16}
                    depth={pitD - 14}
                    height={6}
                    baseZ={pitH}
                    topColor={
                      ambientLight.isDarkScene
                        ? isCovered
                          ? '#064E3B'
                          : '#273549'
                        : isCovered
                        ? '#ECFDF5'
                        : '#F7F4EC'
                    }
                    southColor={ambientLight.isDarkScene ? '#475569' : '#D6CFC2'}
                    eastColor={ambientLight.isDarkScene ? '#1E293B' : '#B8B0A2'}
                    borderColor={
                      isCovered
                        ? 'rgba(16, 185, 129, 0.5)'
                        : 'rgba(180, 83, 9, 0.3)'
                    }
                  />
                </div>

                {/* Inner Mineral Pit / Active Console */}
                <div
                  style={{
                    position: 'absolute',
                    left: '16px',
                    top: '16px',
                    width: '62px',
                    height: '44px',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={62}
                    depth={44}
                    height={4}
                    baseZ={pitH + 6}
                    topColor={isCovered ? '#047857' : '#1E293B'}
                    southColor="#334155"
                    eastColor="#0F172A"
                    borderColor={
                      isCovered
                        ? 'rgba(52, 211, 153, 0.6)'
                        : 'rgba(245, 158, 11, 0.45)'
                    }
                  >
                    <div className="w-full h-full relative flex items-center justify-center">
                      {isCovered ? (
                        <div className="w-7 h-3 rounded-xs bg-emerald-400/75" />
                      ) : (
                        <>
                          <div className="w-full h-[2px] bg-amber-400/55 rotate-12" />
                          <div className="absolute w-full h-[2px] bg-amber-400/55 -rotate-12" />
                        </>
                      )}
                    </div>
                  </ExtrudedBox>
                </div>

                {/* Corner Status Beacon Pylon */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${pitW - 24}px`,
                    top: '14px',
                    width: '13px',
                    height: '13px',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={13}
                    depth={13}
                    height={isCovered ? 24 : 13}
                    baseZ={pitH + 6}
                    topColor={isCovered ? '#6EE7B7' : '#FDE68A'}
                    southColor={isCovered ? '#10B981' : '#D97706'}
                    eastColor={isCovered ? '#047857' : '#92400E'}
                    borderColor="rgba(15, 23, 42, 0.35)"
                  />
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'vacant-bp', slotId: slot.id });
                  }}
                  aria-label={`${slot.department} · ${isCovered ? '兼管中' : '停工中'}`}
                  className="absolute inset-0 cursor-pointer bg-transparent"
                  style={{ transform: `translateZ(${pitH + 26}px)` }}
                />

                <div
                  className="iso-billboard pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: `${pitW / 2}px`,
                      top: `${pitD / 2}px`,
                      '--bb-z': `${pitH + 34}px`,
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'vacant-bp', slotId: slot.id });
                    }}
                    className={`pointer-events-auto cursor-pointer text-left px-2.5 py-1 rounded-lg border shadow-sm text-[10.5px] whitespace-nowrap transition-colors ${
                      isExactSlotSelected
                        ? 'bg-amber-900 text-white border-amber-950 shadow-md'
                        : isCovered
                        ? 'bg-emerald-50/95 text-emerald-950 border-emerald-400'
                        : 'bg-white/95 text-slate-800 border-amber-300 hover:border-amber-500'
                    }`}
                  >
                    <div className="font-semibold leading-tight">{pos.shortLabel}</div>
                    <div
                      className={`text-[9.5px] font-mono-tabular mt-0.5 ${
                        isExactSlotSelected
                          ? 'text-amber-200'
                          : isCovered
                          ? 'text-emerald-700 font-medium'
                          : 'text-amber-700'
                      }`}
                    >
                      {isCovered
                        ? coveringMember
                          ? `${coveringMember.name}兼管中`
                          : '兼管中'
                        : '停工中 · 待补位'}
                    </div>
                  </button>
                </div>
              </div>
            );
          })}

          {/* Ground-Plane Cross-Zone Minecart Tracks */}
          <GroundTracksSvg
            projects={resolvedProjects}
            memberMetrics={resolvedMemberMetrics}
            aiAgents={resolvedAgents}
            tasks={tasks}
            vacantBpSlots={vacantBpSlots}
            uniqueMemberProjectPairs={uniqueMemberProjectPairs}
            mainRailTracks={mainRailTracks}
            activeTransferBeam={activeTransferBeam}
            activeCrystalShipments={activeCrystalShipments}
            hoveredMemberId={hoveredMemberId}
            hoveredResourceMemberId={hoveredResourceMemberId}
            activeFocus={activeFocus}
            highlightBottlenecksOnly={highlightBottlenecksOnly}
            perspective={perspective}
            ambientLight={ambientLight}
          />

          {/* True 2.5D Extruded Mole Rail Minecart Fleet */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {cartSpecs.map((spec) => (
              <ExtrudedMinecart3D
                key={spec.key}
                cartKey={spec.key}
                driverVariant={spec.driverVariant}
                express={spec.express}
                isLowLight={ambientLight.isLowLight}
                onBindHandle={bindCartHandle}
              />
            ))}
          </div>

          {/* Central 10-Layer Knowledge Tower (isolated scan subscription) */}
          <KnowledgeTower3D
            store={towerScanStoreRef.current}
            knowledgeLayers={knowledgeLayers}
            selected={selected}
            hoveredEntity={hoveredEntity}
            hoveredLayerId={hoveredLayerId}
            onHoverLayer={setHoveredLayerId}
            onHoverEntity={setHoveredEntity}
            onSelect={onSelect}
            highlightBottlenecksOnly={highlightBottlenecksOnly}
            spatialEvents={spatialEvents}
            activeCrystalShipments={activeCrystalShipments}
            ambientLight={ambientLight}
            castVec={castVec}
            totalTowerItems={totalTowerItems}
            maintenanceLayerCount={maintenanceLayerCount}
            activeTowerLayer={activeTowerLayer}
          />

          {/* 2.5D Per-Miner Dedicated Resource Mines */}
          {resolvedMemberMetrics.map((mm) => {
            const { member } = mm;
            const resW = 114;
            const resD = 62;
            const resH = 16;
            const isResFocused =
              hoveredResourceMemberId === member.id || hoveredMemberId === member.id;
            const isResDimmed =
              highlightBottlenecksOnly ||
              (activeFocus !== null &&
                activeFocus.type === 'member' &&
                activeFocus.id !== member.id);
            const resLift = isResFocused ? 8 : 0;
            const padShadow = castVec(resH + 4, resLift);
            const crystalClusterShadow = castVec(resH + 32, resLift);

            return (
              <div
                key={`res-mine-${member.id}`}
                className="iso-node"
                data-entity-type="resource-mine"
                data-entity-id={member.id}
                style={{
                  position: 'absolute',
                  left: `${member.resourceMinePos.x - resW / 2}px`,
                  top: `${member.resourceMinePos.y - resD / 2}px`,
                  width: `${resW}px`,
                  height: `${resD}px`,
                  zIndex: isResFocused ? 42 : 14,
                  opacity: isResDimmed ? 0.28 : 1,
                  transform: isResFocused ? 'translateZ(6px)' : 'translateZ(0px)',
                }}
              >
                <div
                  className="absolute inset-0 rounded-lg pointer-events-none"
                  style={{
                    backgroundColor: ambientLight.umbraColor,
                    boxShadow: `0 0 ${padShadow.blur * 2}px ${Math.round(padShadow.blur * 0.35)}px ${ambientLight.umbraColor}`,
                    transform: `translate3d(${padShadow.dx}px, ${padShadow.dy}px, 1px)`,
                  }}
                />
                <div
                  className="absolute rounded-md pointer-events-none"
                  style={{
                    left: '22px',
                    top: '14px',
                    width: '68px',
                    height: '32px',
                    backgroundColor: 'rgba(8, 145, 178, 0.22)',
                    boxShadow: `0 0 ${crystalClusterShadow.blur * 2}px ${Math.round(crystalClusterShadow.blur * 0.35)}px rgba(8, 145, 178, 0.22)`,
                    transform: `translate3d(${crystalClusterShadow.dx}px, ${crystalClusterShadow.dy}px, 1px)`,
                  }}
                />

                <ExtrudedBox
                  width={resW}
                  depth={resD}
                  height={9}
                  baseZ={0}
                  topColor={ambientLight.isDarkScene ? '#1E293B' : '#E2E8F0'}
                  southColor={ambientLight.isDarkScene ? '#334155' : '#94A3B8'}
                  eastColor={ambientLight.isDarkScene ? '#0F172A' : '#64748B'}
                  borderColor={
                    ambientLight.isDarkScene
                      ? 'rgba(34, 211, 238, 0.52)'
                      : 'rgba(8, 145, 178, 0.42)'
                  }
                />

                <div
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '7px',
                    width: `${resW - 16}px`,
                    height: `${resD - 14}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={resW - 16}
                    depth={resD - 14}
                    height={7}
                    baseZ={9}
                    topColor={
                      ambientLight.isDarkScene
                        ? isResFocused
                          ? '#0E7490'
                          : '#164E63'
                        : isResFocused
                        ? '#CFFAFE'
                        : '#ECFEFF'
                    }
                    southColor="#67E8F9"
                    eastColor="#22D3EE"
                    borderColor={
                      isResFocused ? 'rgba(8, 145, 178, 0.85)' : 'rgba(8, 145, 178, 0.5)'
                    }
                  />
                </div>

                <div
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '23px',
                    width: '6px',
                    height: '16px',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={6}
                    depth={16}
                    height={7}
                    baseZ={resH}
                    topColor="#FDE68A"
                    southColor="#B45309"
                    eastColor="#78350F"
                  />
                </div>

                {RESOURCE_CRYSTALS.map((c, idx) => (
                  <div
                    key={`res-crystal-${member.id}-${idx}`}
                    className="crystal-pulse pointer-events-none"
                    style={{
                      position: 'absolute',
                      left: `${c.left}px`,
                      top: `${c.top}px`,
                      width: `${c.size}px`,
                      height: `${c.size}px`,
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    <ExtrudedBox
                      width={c.size}
                      depth={c.size}
                      height={c.h}
                      baseZ={resH}
                      topColor="#A5F3FC"
                      southColor="#06B6D4"
                      eastColor="#0E7490"
                      borderColor="rgba(255,255,255,0.65)"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseEnter={() => setHoveredResourceMemberId(member.id)}
                  onMouseLeave={() =>
                    setHoveredResourceMemberId((prev) => (prev === member.id ? null : prev))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      type: 'knowledge-tower',
                      layerId: member.primaryKnowledgeLayerId,
                    });
                  }}
                  aria-label={member.resourceMineName}
                  className="absolute inset-0 cursor-pointer bg-transparent"
                  style={{ transform: `translateZ(${resH + 34}px)` }}
                />

                <div
                  className="iso-billboard pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: `${resW / 2}px`,
                      top: `${resD / 2}px`,
                      '--bb-z': `${resH + 46}px`,
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseEnter={() => setHoveredResourceMemberId(member.id)}
                    onMouseLeave={() =>
                      setHoveredResourceMemberId((prev) => (prev === member.id ? null : prev))
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({
                        type: 'knowledge-tower',
                        layerId: member.primaryKnowledgeLayerId,
                      });
                    }}
                    className={`pointer-events-auto cursor-pointer flex items-center gap-1 px-2 py-0.5 rounded border shadow-xs text-[10px] whitespace-nowrap transition-colors ${
                      isResFocused
                        ? 'bg-cyan-900 text-white border-cyan-950'
                        : 'bg-white/95 text-slate-800 border-cyan-300 hover:border-cyan-600'
                    }`}
                  >
                    <Database
                      className={`w-2.5 h-2.5 shrink-0 ${
                        isResFocused ? 'text-cyan-300' : 'text-cyan-600'
                      }`}
                    />
                    <span className="font-semibold">{member.resourceMineName}</span>
                    <span
                      className={`font-mono-tabular ${
                        isResFocused ? 'text-cyan-200' : 'text-cyan-700'
                      }`}
                    >
                      {member.knowledgeContributed}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* 2.5D Project Mines */}
          {resolvedProjects.map((project) => {
            const pTasks = tasksByProjectId.get(project.id) ?? [];
            let dimmed = false;
            if (highlightBottlenecksOnly) {
              dimmed = project.status !== 'critical' && project.status !== 'warning';
            } else if (activeFocus) {
              if (activeFocus.type === 'project') {
                dimmed = activeFocus.id !== project.id;
              } else if (activeFocus.type === 'member') {
                dimmed = !pTasks.some((t) => t.assigneeId === activeFocus.id);
              } else if (focusedAgent) {
                dimmed =
                  focusedAgent.linkedEntityType !== 'project' ||
                  !focusedAgent.linkedEntityIds.includes(project.id);
              }
            }

            const isSelected = selected?.type === 'project' && selected.id === project.id;
            const isHovered =
              hoveredEntity?.type === 'project' && hoveredEntity.id === project.id;
            const isLinkedToHoveredMember =
              hoveredMemberId !== null &&
              pTasks.some((t) => t.assigneeId === hoveredMemberId);
            const platformW = 136;
            const platformD = 96;
            const platformH = 18;
            const towerSize = 38;
            const towerH = Math.round(28 + (project.progress / 100) * 82);
            const targetH = Math.round(28 + (project.targetProgress / 100) * 82);
            const crystalH = Math.min(56, 15 + project.knowledgeDocsCount * 9);

            const towerColors =
              project.status === 'critical'
                ? { top: '#FCA5A5', south: '#DC2626', east: '#991B1B' }
                : project.status === 'warning'
                ? { top: '#FCD34D', south: '#D97706', east: '#92400E' }
                : { top: '#93C5FD', south: '#2563EB', east: '#1E40AF' };

            const projectReports = reportsByProjectId.get(project.id) ?? [];
            let openRisks = 0;
            for (const rep of projectReports) {
              for (const rk of rep.risks) {
                if (!rk.resolved) openRisks += 1;
              }
            }
            const projectEvents =
              eventsByEntityKey.get(`project::${project.id}`) ?? [];
            const projLift = isHovered || isLinkedToHoveredMember ? 8 : 0;
            const terraceShadow = castVec(platformH + 2, projLift);
            const oreTowerShadow = castVec(platformH + towerH, projLift);
            const terraceShadowColor =
              project.status === 'critical'
                ? 'rgba(127, 29, 29, 0.26)'
                : ambientLight.umbraColor;
            const oreShadowColor =
              project.status === 'critical'
                ? 'rgba(153, 27, 27, 0.24)'
                : ambientLight.penumbraColor;

            return (
              <div
                key={project.id}
                className="iso-node"
                data-entity-type="project"
                data-entity-id={project.id}
                data-status={project.status}
                data-progress={project.progress}
                style={{
                  position: 'absolute',
                  left: `${project.gridPos.x - platformW / 2}px`,
                  top: `${project.gridPos.y - platformD / 2}px`,
                  width: `${platformW}px`,
                  height: `${platformD}px`,
                  zIndex: isSelected
                    ? 50
                    : isLinkedToHoveredMember
                    ? 44
                    : isHovered
                    ? 40
                    : 14,
                  opacity: dimmed ? 0.25 : 1,
                  transform:
                    isHovered || isLinkedToHoveredMember
                      ? 'translateZ(6px)'
                      : 'translateZ(0px)',
                }}
              >
                {project.status === 'critical' && !dimmed && (
                  <div className="iso-beacon-ripple absolute -inset-2.5 rounded-2xl border-2 border-red-500/75 pointer-events-none" />
                )}

                {(isSelected || isLinkedToHoveredMember) && (
                  <div
                    className={`absolute -inset-2.5 rounded-2xl border-2 pointer-events-none ${
                      isLinkedToHoveredMember && !isSelected
                        ? 'border-cyan-500'
                        : 'border-blue-600'
                    }`}
                    style={{
                      transform: 'translateZ(3px)',
                      boxShadow:
                        isLinkedToHoveredMember && !isSelected
                          ? '0 0 0 6px rgba(6, 182, 212, 0.22)'
                          : '0 0 0 6px rgba(37, 99, 235, 0.14)',
                    }}
                  />
                )}

                <div
                  className="absolute inset-0 rounded-xl pointer-events-none"
                  style={{
                    backgroundColor: terraceShadowColor,
                    boxShadow: `0 0 ${terraceShadow.blur * 2}px ${Math.round(terraceShadow.blur * 0.35)}px ${terraceShadowColor}`,
                    transform: `translate3d(${terraceShadow.dx}px, ${terraceShadow.dy}px, 1px)`,
                  }}
                />
                <div
                  className="absolute rounded-md pointer-events-none"
                  style={{
                    left: `${(platformW - towerSize) / 2 + 4}px`,
                    top: `${(platformD - towerSize) / 2}px`,
                    width: `${towerSize}px`,
                    height: `${towerSize}px`,
                    backgroundColor: oreShadowColor,
                    boxShadow: `0 0 ${oreTowerShadow.blur * 2}px ${Math.round(oreTowerShadow.blur * 0.35)}px ${oreShadowColor}`,
                    transform: `translate3d(${oreTowerShadow.dx}px, ${oreTowerShadow.dy}px, 1px)`,
                  }}
                />

                <ExtrudedBox
                  width={platformW}
                  depth={platformD}
                  height={10}
                  baseZ={0}
                  topColor={ambientLight.isDarkScene ? '#1E293B' : '#E7E0D3'}
                  southColor={ambientLight.isDarkScene ? '#334155' : '#B8AFA0'}
                  eastColor={ambientLight.isDarkScene ? '#0F172A' : '#968D7E'}
                  borderColor={
                    project.status === 'critical'
                      ? 'rgba(220, 38, 38, 0.6)'
                      : isSelected || isLinkedToHoveredMember
                      ? 'rgba(37, 99, 235, 0.78)'
                      : ambientLight.isDarkScene
                      ? 'rgba(56, 189, 248, 0.35)'
                      : 'rgba(120, 113, 108, 0.4)'
                  }
                />

                <div
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '7px',
                    width: `${platformW - 16}px`,
                    height: `${platformD - 14}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={platformW - 16}
                    depth={platformD - 14}
                    height={8}
                    baseZ={10}
                    topColor={
                      ambientLight.isDarkScene
                        ? isSelected || isLinkedToHoveredMember
                          ? '#1E3A5F'
                          : '#273549'
                        : isSelected || isLinkedToHoveredMember
                        ? '#EFF6FF'
                        : '#FAF8F5'
                    }
                    southColor={ambientLight.isDarkScene ? '#475569' : '#D6CFC2'}
                    eastColor={ambientLight.isDarkScene ? '#1E293B' : '#B8B0A2'}
                    borderColor={
                      project.status === 'critical'
                        ? 'rgba(220, 38, 38, 0.45)'
                        : 'rgba(120, 113, 108, 0.32)'
                    }
                  >
                    <div className="w-full h-full p-2 flex flex-col justify-end">
                      <div className="flex items-center gap-1">
                        {project.milestones.map((ms) => (
                          <span
                            key={ms.id}
                            className={`h-1.5 flex-1 rounded-xs ${
                              ms.done
                                ? 'bg-emerald-500'
                                : ms.blocked
                                ? 'bg-red-500'
                                : 'bg-stone-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </ExtrudedBox>
                </div>

                <div
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '22px',
                    width: '16px',
                    height: '16px',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={16}
                    depth={16}
                    height={crystalH}
                    baseZ={platformH}
                    topColor="#67E8F9"
                    southColor="#06B6D4"
                    eastColor="#0E7490"
                    borderColor="rgba(255,255,255,0.45)"
                  >
                    <div className="w-full h-full flex items-center justify-center text-[8.5px] font-mono-tabular font-bold text-cyan-950">
                      {project.knowledgeDocsCount}
                    </div>
                  </ExtrudedBox>
                </div>

                {openRisks > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '98px',
                      top: '58px',
                      width: '18px',
                      height: '16px',
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    <ExtrudedBox
                      width={18}
                      depth={16}
                      height={14}
                      baseZ={platformH}
                      topColor="#FCA5A5"
                      southColor="#B91C1C"
                      eastColor="#7F1D1D"
                    >
                      <div className="w-full h-full flex items-center justify-center text-[8.5px] font-mono-tabular font-bold text-red-950">
                        !
                      </div>
                    </ExtrudedBox>
                  </div>
                )}

                <div
                  style={{
                    position: 'absolute',
                    left: `${(platformW - towerSize) / 2 + 4}px`,
                    top: `${(platformD - towerSize) / 2}px`,
                    width: `${towerSize}px`,
                    height: `${towerSize}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={towerSize}
                    depth={towerSize}
                    height={towerH}
                    baseZ={platformH}
                    animated
                    topColor={towerColors.top}
                    southColor={towerColors.south}
                    eastColor={towerColors.east}
                    borderColor="rgba(255,255,255,0.32)"
                    sideBackgroundImage="repeating-linear-gradient(to bottom, transparent, transparent 14px, rgba(255,255,255,0.22) 14px, rgba(255,255,255,0.22) 15.5px)"
                  >
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-tabular font-bold text-slate-900">
                      {project.progress}%
                    </div>
                  </ExtrudedBox>

                  {project.targetProgress > project.progress && (
                    <div
                      className="pointer-events-none"
                      style={{
                        position: 'absolute',
                        inset: -2,
                        border: '1.5px dashed rgba(15, 23, 42, 0.52)',
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        transform: `translateZ(${platformH + targetH}px)`,
                      }}
                    />
                  )}

                  {project.status === 'critical' && (
                    <div
                      className="iso-bob pointer-events-none"
                      style={{
                        position: 'absolute',
                        left: `${towerSize / 2 - 7}px`,
                        top: `${towerSize / 2 - 7}px`,
                        width: '14px',
                        height: '14px',
                        transform: `translateZ(${platformH + Math.max(towerH, targetH) + 12}px)`,
                      }}
                    >
                      <div
                        className="w-3.5 h-3.5 bg-red-600 border border-white shadow-sm"
                        style={{ transform: 'rotate(45deg)' }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'project', id: project.id });
                  }}
                  onMouseEnter={() => setHoveredEntity({ type: 'project', id: project.id })}
                  onMouseLeave={() => setHoveredEntity(null)}
                  aria-label={`${project.name} ${project.progress}%`}
                  className="absolute inset-0 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-blue-600"
                  style={{ transform: `translateZ(${platformH + towerH + 6}px)` }}
                />

                <div
                  className="iso-billboard pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: `${platformW / 2}px`,
                      top: `${platformD / 2}px`,
                      '--bb-z': `${platformH + Math.max(towerH, targetH) + 30}px`,
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'project', id: project.id });
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onQuickDispatchFromEntity({ type: 'project', id: project.id });
                    }}
                    className={`pointer-events-auto cursor-pointer text-left px-2.5 py-1 rounded-lg border shadow-sm transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                        : isLinkedToHoveredMember
                        ? 'bg-blue-50/95 text-slate-900 border-blue-500 shadow-md ring-2 ring-blue-500/20'
                        : project.status === 'critical'
                        ? 'bg-white/95 text-slate-900 border-red-300 shadow-sm'
                        : 'bg-white/95 text-slate-900 border-stone-300 hover:border-slate-500'
                    }`}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2.5 text-[11px] leading-tight">
                      <span className="font-semibold truncate max-w-[164px]">
                        {project.name}
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          isSelected
                            ? 'text-amber-300'
                            : project.status === 'critical'
                            ? 'text-red-600'
                            : project.status === 'warning'
                            ? 'text-amber-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {project.progress}%
                      </span>
                    </div>
                    {!isLinkedToHoveredMember && (
                      <div
                        className={`mt-0.5 flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular ${
                          isSelected
                            ? 'text-slate-300'
                            : project.status === 'critical'
                            ? 'text-red-600 font-medium'
                            : 'text-slate-500'
                        }`}
                      >
                        <span>
                          {perspective === 'projects'
                            ? `月标 ${project.monthlyGoalPct}%/${project.monthlyGoalTarget}%`
                            : `目标 ${project.targetProgress}% · ${project.knowledgeDocsCount}文档`}
                        </span>
                        {project.status === 'critical' && (
                          <span>阻塞 · {project.slaDaysLeft}d</span>
                        )}
                      </div>
                    )}
                    {isLinkedToHoveredMember && (
                      <div className="mt-1 space-y-0.5">
                        <div className="h-1.5 w-full bg-blue-100 rounded-xs overflow-hidden">
                          <div
                            className={`h-full rounded-xs ${
                              project.status === 'critical'
                                ? 'bg-red-600'
                                : project.status === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-blue-600'
                            }`}
                            style={{ width: `${project.progress}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-mono-tabular text-blue-800">
                          <span>{project.progress}%</span>
                          <span>目标 {project.targetProgress}%</span>
                        </div>
                      </div>
                    )}
                  </button>

                  {projectEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`iso-float-event absolute left-1/2 -top-7 px-2 py-0.5 rounded text-[10px] font-medium shadow-sm border whitespace-nowrap ${
                        ev.tone === 'alert'
                          ? 'bg-red-600 text-white border-red-700'
                          : ev.tone === 'success'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-cyan-700 text-white border-cyan-800'
                      }`}
                    >
                      {ev.text}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* 2.5D Mining Mole Worker Stations */}
          {resolvedMemberMetrics.map((mm) => {
            const { member, loadPct, status, tasks: mTasks } = mm;
            let dimmed = false;
            if (highlightBottlenecksOnly) {
              dimmed = mm.loadPct < 88 && mm.bottleneckCount === 0;
            } else if (activeFocus) {
              if (activeFocus.type === 'member') {
                dimmed = activeFocus.id !== member.id;
              } else if (activeFocus.type === 'project') {
                dimmed = !mTasks.some((t) => t.projectId === activeFocus.id);
              } else if (focusedAgent) {
                dimmed =
                  focusedAgent.linkedEntityType !== 'member' ||
                  !focusedAgent.linkedEntityIds.includes(member.id);
              }
            }

            const isSelected = selected?.type === 'member' && selected.id === member.id;
            const isHovered =
              hoveredEntity?.type === 'member' && hoveredEntity.id === member.id;
            const baseSize = 82;
            const baseH = 13;
            const colSize = 20;

            const capRefHeight = 62;
            const colH = Math.max(16, Math.round((loadPct / 100) * capRefHeight));

            const colColors =
              loadPct > 100
                ? { top: '#FCA5A5', south: '#DC2626', east: '#991B1B' }
                : loadPct >= 88
                ? { top: '#FCD34D', south: '#D97706', east: '#92400E' }
                : loadPct <= 68
                ? { top: '#6EE7B7', south: '#16A34A', east: '#15803D' }
                : { top: '#93C5FD', south: '#2563EB', east: '#1E40AF' };

            const memberEvents =
              eventsByEntityKey.get(`member::${member.id}`) ?? [];
            const memberCheerCount = cheerCounts[member.id] ?? 0;
            const memberBursts = cheerBursts.filter((b) => b.memberId === member.id);
            const moleLift = isHovered ? 8 : 0;
            const padShadow = castVec(baseH + 3, moleLift);
            const loadColShadow = castVec(baseH + colH, moleLift);
            const padShadowColor =
              loadPct > 100 ? 'rgba(127, 29, 29, 0.26)' : ambientLight.umbraColor;
            const colShadowColor =
              loadPct > 100 ? 'rgba(153, 27, 27, 0.24)' : ambientLight.penumbraColor;

            return (
              <div
                key={member.id}
                className="iso-node"
                data-entity-type="member"
                data-entity-id={member.id}
                data-status={status}
                data-load-pct={loadPct}
                style={{
                  position: 'absolute',
                  left: `${member.gridPos.x - baseSize / 2}px`,
                  top: `${member.gridPos.y - baseSize / 2}px`,
                  width: `${baseSize}px`,
                  height: `${baseSize}px`,
                  zIndex: isHovered ? 65 : isSelected ? 50 : 16,
                  opacity: dimmed ? 0.25 : 1,
                  transform: isHovered ? 'translateZ(6px)' : 'translateZ(0px)',
                }}
              >
                {loadPct > 100 && !dimmed && (
                  <div className="iso-beacon-ripple absolute -inset-2 rounded-xl border-2 border-red-500/75 pointer-events-none" />
                )}

                {isSelected && (
                  <div
                    className="absolute -inset-2 rounded-xl border-2 border-blue-600 pointer-events-none"
                    style={{
                      transform: 'translateZ(3px)',
                      boxShadow: '0 0 0 5px rgba(37, 99, 235, 0.16)',
                    }}
                  />
                )}

                <div
                  className="absolute inset-0 rounded-lg pointer-events-none"
                  style={{
                    backgroundColor: padShadowColor,
                    boxShadow: `0 0 ${padShadow.blur * 2}px ${Math.round(padShadow.blur * 0.35)}px ${padShadowColor}`,
                    transform: `translate3d(${padShadow.dx}px, ${padShadow.dy}px, 1px)`,
                  }}
                />
                <div
                  className="absolute rounded-xs pointer-events-none"
                  style={{
                    left: '50px',
                    top: '12px',
                    width: `${colSize}px`,
                    height: `${colSize}px`,
                    backgroundColor: colShadowColor,
                    boxShadow: `0 0 ${loadColShadow.blur * 2}px ${Math.round(loadColShadow.blur * 0.35)}px ${colShadowColor}`,
                    transform: `translate3d(${loadColShadow.dx}px, ${loadColShadow.dy}px, 1px)`,
                  }}
                />

                <ExtrudedBox
                  width={baseSize}
                  depth={baseSize}
                  height={7}
                  baseZ={0}
                  topColor={ambientLight.isDarkScene ? '#1E293B' : '#DDD6C7'}
                  southColor={ambientLight.isDarkScene ? '#334155' : '#A89F91'}
                  eastColor={ambientLight.isDarkScene ? '#0F172A' : '#78716C'}
                  borderColor={
                    status === 'critical'
                      ? 'rgba(220, 38, 38, 0.78)'
                      : isHovered
                      ? 'rgba(37, 99, 235, 0.75)'
                      : ambientLight.isDarkScene
                      ? 'rgba(56, 189, 248, 0.35)'
                      : 'rgba(68, 64, 60, 0.42)'
                  }
                />

                <div
                  style={{
                    position: 'absolute',
                    left: '6px',
                    top: '6px',
                    width: `${baseSize - 12}px`,
                    height: `${baseSize - 12}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={baseSize - 12}
                    depth={baseSize - 12}
                    height={6}
                    baseZ={7}
                    topColor={
                      ambientLight.isDarkScene
                        ? isSelected || isHovered
                          ? '#283B57'
                          : '#243247'
                        : isSelected || isHovered
                        ? '#FEF3C7'
                        : '#F3EDE0'
                    }
                    southColor={ambientLight.isDarkScene ? '#475569' : '#C7BEB0'}
                    eastColor={ambientLight.isDarkScene ? '#1E293B' : '#A89F91'}
                    borderColor={
                      ambientLight.isDarkScene
                        ? 'rgba(71, 85, 105, 0.55)'
                        : 'rgba(120, 113, 108, 0.35)'
                    }
                  />
                </div>

                {mTasks.slice(0, 4).map((t, idx) => (
                  <div
                    key={t.id}
                    style={{
                      position: 'absolute',
                      left: '52px',
                      top: '52px',
                      width: '14px',
                      height: '14px',
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    <ExtrudedBox
                      width={14}
                      depth={14}
                      height={8}
                      baseZ={baseH + idx * 9}
                      topColor={t.isBottleneck ? '#FCA5A5' : '#FDE68A'}
                      southColor={t.isBottleneck ? '#DC2626' : '#D97706'}
                      eastColor={t.isBottleneck ? '#991B1B' : '#92400E'}
                      borderColor="rgba(41,37,36,0.28)"
                    />
                  </div>
                ))}

                <div
                  className="crystal-pulse pointer-events-none"
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '52px',
                    width: '14px',
                    height: '14px',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={12}
                    depth={12}
                    height={13}
                    baseZ={baseH}
                    topColor="#A5F3FC"
                    southColor="#06B6D4"
                    eastColor="#0E7490"
                    borderColor="rgba(255,255,255,0.65)"
                  />
                </div>

                <div
                  className="iso-billboard-mole pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: '32px',
                      top: '48px',
                      '--bb-z': `${baseH + 4}px`,
                    } as React.CSSProperties
                  }
                >
                  <MoleCharacterSvg
                    variant={member.moleVariant}
                    status={status}
                    size={50}
                  />
                </div>

                <div
                  style={{
                    position: 'absolute',
                    left: '50px',
                    top: '12px',
                    width: `${colSize}px`,
                    height: `${colSize}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={colSize}
                    depth={colSize}
                    height={colH}
                    baseZ={baseH}
                    animated
                    topColor={colColors.top}
                    southColor={colColors.south}
                    eastColor={colColors.east}
                    borderColor="rgba(255,255,255,0.28)"
                  >
                    <div className="w-full h-full flex items-center justify-center text-[8px] font-mono-tabular font-bold text-slate-900">
                      {loadPct}%
                    </div>
                  </ExtrudedBox>

                  <div
                    className="pointer-events-none"
                    style={{
                      position: 'absolute',
                      inset: -4,
                      border:
                        loadPct > 100
                          ? '1.5px solid rgba(220, 38, 38, 0.85)'
                          : '1px dashed rgba(100, 116, 139, 0.5)',
                      transform: `translateZ(${baseH + capRefHeight}px)`,
                    }}
                  />
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'member', id: member.id });
                  }}
                  onMouseEnter={() => handleMoleMouseEnter(member.id)}
                  onMouseLeave={handleMoleMouseLeave}
                  aria-label={`${member.name} 负荷 ${loadPct}%`}
                  className="absolute inset-0 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-blue-600"
                  style={{ transform: `translateZ(${baseH + colH + 8}px)` }}
                />

                <div
                  className="iso-billboard pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: `${baseSize / 2}px`,
                      top: `${baseSize / 2}px`,
                      '--bb-z': `${baseH + Math.max(colH, capRefHeight) + 26}px`,
                    } as React.CSSProperties
                  }
                >
                  <div
                    ref={(el) => {
                      memberNameplateRefs.current[member.id] = el;
                    }}
                    className="relative pointer-events-auto"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseEnter={() => handleMoleMouseEnter(member.id)}
                    onMouseLeave={handleMoleMouseLeave}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect({ type: 'member', id: member.id });
                      }}
                      className={`cursor-pointer px-2 py-1 rounded-md border shadow-sm transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                          : isHovered
                          ? 'bg-blue-50 text-slate-950 border-blue-500 shadow-md'
                          : loadPct > 100
                          ? 'bg-red-50/95 text-red-950 border-red-300'
                          : 'bg-white/95 text-slate-900 border-stone-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                        <span className="font-semibold">{member.name}</span>
                        <span
                          className={`font-mono-tabular font-semibold ${
                            isSelected
                              ? 'text-blue-300'
                              : loadPct > 100
                              ? 'text-red-600'
                              : loadPct >= 88
                              ? 'text-amber-600'
                              : loadPct <= 68
                              ? 'text-emerald-700'
                              : 'text-blue-600'
                          }`}
                        >
                          {loadPct}%
                        </span>
                        {memberCheerCount > 0 && (
                          <span
                            className={`text-[10px] font-mono-tabular ${
                              isSelected ? 'text-amber-300' : 'text-amber-600'
                            }`}
                          >
                            +{memberCheerCount}
                          </span>
                        )}
                      </div>
                      {!isHovered && (
                        <div
                          className={`text-[9.5px] font-mono-tabular ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {mm.assignedHours}/{member.capacityHours}h · {mTasks.length}任务
                        </div>
                      )}
                    </button>
                  </div>

                  {memberBursts.map((burst) => (
                    <div
                      key={burst.id}
                      className="cheer-burst absolute left-1/2 -top-9 px-2.5 py-1 rounded-md text-[11px] font-bold shadow-md border bg-amber-500 text-white border-amber-600 whitespace-nowrap pointer-events-none"
                    >
                      加油 +1
                    </div>
                  ))}

                  {memberEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`iso-float-event absolute left-1/2 -top-7 px-2 py-0.5 rounded text-[10px] font-medium shadow-sm border whitespace-nowrap ${
                        ev.tone === 'alert'
                          ? 'bg-red-600 text-white border-red-700'
                          : ev.tone === 'success'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-blue-600 text-white border-blue-700'
                      }`}
                    >
                      {ev.text}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* 2.5D AI Agent Bee Worker Stations (Inner Perimeter Ring) */}
          {resolvedAgents.map((agent) => {
            const isSelected = selected?.type === 'agent' && selected.id === agent.id;
            const isHovered =
              hoveredEntity?.type === 'agent' && hoveredEntity.id === agent.id;
            const isPaused = agent.status === 'paused';
            const dimmed =
              highlightBottlenecksOnly ||
              (activeFocus !== null &&
                activeFocus.type === 'agent' &&
                activeFocus.id !== agent.id);
            const padSize = 62;
            const baseH = 10;
            const colSize = 14;
            const colH = isPaused
              ? 10
              : Math.min(46, 14 + Math.round(agent.tasksCompletedToday * 0.65));
            const agentLift = isHovered ? 8 : 0;
            const padShadow = castVec(baseH + 3, agentLift);
            const colShadow = castVec(baseH + colH, agentLift);
            const agentEvents = eventsByEntityKey.get(`agent::${agent.id}`) ?? [];

            return (
              <div
                key={agent.id}
                className="iso-node"
                data-entity-type="agent"
                data-entity-id={agent.id}
                data-status={agent.status}
                data-tasks-today={agent.tasksCompletedToday}
                style={{
                  position: 'absolute',
                  left: `${agent.gridPos.x - padSize / 2}px`,
                  top: `${agent.gridPos.y - padSize / 2}px`,
                  width: `${padSize}px`,
                  height: `${padSize}px`,
                  zIndex: isHovered ? 66 : isSelected ? 52 : 18,
                  opacity: dimmed ? 0.28 : isPaused ? 0.72 : 1,
                  transform: isHovered ? 'translateZ(6px)' : 'translateZ(0px)',
                }}
              >
                {isSelected && (
                  <div
                    className="absolute -inset-2 rounded-xl border-2 pointer-events-none"
                    style={{
                      borderColor: agent.accentHex,
                      transform: 'translateZ(3px)',
                      boxShadow: `0 0 0 5px ${agent.accentHex}29`,
                    }}
                  />
                )}

                {/* Ground Shadow */}
                <div
                  className="absolute inset-0 rounded-lg pointer-events-none"
                  style={{
                    backgroundColor: ambientLight.umbraColor,
                    boxShadow: `0 0 ${padShadow.blur * 2}px ${Math.round(padShadow.blur * 0.35)}px ${ambientLight.umbraColor}`,
                    transform: `translate3d(${padShadow.dx}px, ${padShadow.dy}px, 1px)`,
                  }}
                />
                <div
                  className="absolute rounded-xs pointer-events-none"
                  style={{
                    left: '40px',
                    top: '9px',
                    width: `${colSize}px`,
                    height: `${colSize}px`,
                    backgroundColor: ambientLight.penumbraColor,
                    boxShadow: `0 0 ${colShadow.blur * 2}px ${Math.round(colShadow.blur * 0.35)}px ${ambientLight.penumbraColor}`,
                    transform: `translate3d(${colShadow.dx}px, ${colShadow.dy}px, 1px)`,
                  }}
                />

                {/* Tech Docking Pad Base */}
                <ExtrudedBox
                  width={padSize}
                  depth={padSize}
                  height={6}
                  baseZ={0}
                  topColor={ambientLight.isDarkScene ? '#1E293B' : '#E2E8F0'}
                  southColor={ambientLight.isDarkScene ? '#334155' : '#94A3B8'}
                  eastColor={ambientLight.isDarkScene ? '#0F172A' : '#64748B'}
                  borderColor={
                    isSelected || isHovered
                      ? agent.accentHex
                      : ambientLight.isDarkScene
                      ? 'rgba(56, 189, 248, 0.45)'
                      : 'rgba(71, 85, 105, 0.45)'
                  }
                />

                <div
                  style={{
                    position: 'absolute',
                    left: '6px',
                    top: '6px',
                    width: `${padSize - 12}px`,
                    height: `${padSize - 12}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={padSize - 12}
                    depth={padSize - 12}
                    height={4}
                    baseZ={6}
                    topColor={
                      ambientLight.isDarkScene
                        ? isSelected || isHovered
                          ? '#1E3A5F'
                          : '#17253B'
                        : isSelected || isHovered
                        ? '#F0F9FF'
                        : '#F8FAFC'
                    }
                    southColor={ambientLight.isDarkScene ? '#475569' : '#CBD5E1'}
                    eastColor={ambientLight.isDarkScene ? '#1E293B' : '#94A3B8'}
                    borderColor={
                      isSelected || isHovered
                        ? agent.accentHex
                        : 'rgba(148, 163, 184, 0.45)'
                    }
                  />
                </div>

                {/* Daily Throughput Bar */}
                <div
                  style={{
                    position: 'absolute',
                    left: '40px',
                    top: '9px',
                    width: `${colSize}px`,
                    height: `${colSize}px`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <ExtrudedBox
                    width={colSize}
                    depth={colSize}
                    height={colH}
                    baseZ={baseH}
                    animated
                    topColor={isPaused ? '#CBD5E1' : '#E0F2FE'}
                    southColor={isPaused ? '#94A3B8' : agent.accentHex}
                    eastColor={isPaused ? '#64748B' : '#1E293B'}
                    borderColor="rgba(255,255,255,0.35)"
                  >
                    <div className="w-full h-full flex items-center justify-center text-[7.5px] font-mono-tabular font-bold text-slate-900">
                      {agent.tasksCompletedToday}
                    </div>
                  </ExtrudedBox>
                </div>

                {/* Billboarded Robotic Bee Worker */}
                <div
                  className="iso-billboard-mole pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: '24px',
                      top: '36px',
                      '--bb-z': `${baseH + 4}px`,
                    } as React.CSSProperties
                  }
                >
                  <AgentBeeSvg
                    variant={agent.variant}
                    status={agent.status}
                    size={42}
                  />
                </div>

                {/* Hitbox */}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'agent', id: agent.id });
                  }}
                  onMouseEnter={() => handleAgentMouseEnter(agent.id)}
                  onMouseLeave={handleAgentMouseLeave}
                  aria-label={`${agent.name} · ${agent.role} · 今日处理 ${agent.tasksCompletedToday}`}
                  className="absolute inset-0 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-blue-600"
                  style={{ transform: `translateZ(${baseH + colH + 10}px)` }}
                />

                {/* Billboard Nameplate & Hover Card */}
                <div
                  className="iso-billboard pointer-events-none"
                  style={
                    {
                      position: 'absolute',
                      left: `${padSize / 2}px`,
                      top: `${padSize / 2}px`,
                      '--bb-z': `${baseH + Math.max(colH, 34) + 22}px`,
                    } as React.CSSProperties
                  }
                >
                  <div
                    ref={(el) => {
                      agentNameplateRefs.current[agent.id] = el;
                    }}
                    className="relative pointer-events-auto"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseEnter={() => handleAgentMouseEnter(agent.id)}
                    onMouseLeave={handleAgentMouseLeave}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect({ type: 'agent', id: agent.id });
                      }}
                      className={`cursor-pointer px-2 py-0.5 rounded-md border shadow-sm transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                          : isHovered
                          ? 'bg-sky-50 text-slate-950 border-sky-500 shadow-md'
                          : isPaused
                          ? 'bg-slate-100/95 text-slate-500 border-slate-300'
                          : 'bg-white/95 text-slate-900 border-indigo-200 hover:border-indigo-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10.5px] leading-tight">
                        <span className="font-semibold">{agent.name}</span>
                        <span
                          className={`font-mono-tabular font-semibold ${
                            isSelected
                              ? 'text-cyan-300'
                              : isPaused
                              ? 'text-slate-400'
                              : ''
                          }`}
                          style={
                            !isSelected && !isPaused ? { color: agent.accentHex } : undefined
                          }
                        >
                          {isPaused ? '暂停' : `${agent.tasksCompletedToday}次`}
                        </span>
                      </div>
                      {(perspective === 'workload' || perspective === 'blueprint') && !isHovered && (
                        <div
                          className={`text-[9.5px] ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {agent.role.replace(' Agent', '')}
                        </div>
                      )}
                    </button>
                  </div>

                  {agentEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`iso-float-event absolute left-1/2 -top-7 px-2 py-0.5 rounded text-[10px] font-medium shadow-sm border whitespace-nowrap ${
                        ev.tone === 'alert'
                          ? 'bg-red-600 text-white border-red-700'
                          : ev.tone === 'success'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-indigo-600 text-white border-indigo-700'
                      }`}
                    >
                      {ev.text}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
