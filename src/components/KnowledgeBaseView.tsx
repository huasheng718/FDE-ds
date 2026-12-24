import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  FileText,
  Folder,
  FolderGit2,
  FolderOpen,
  FolderTree,
  Layers,
  Plus,
  Sparkles,
  Wrench,
  X,
  Search,
} from 'lucide-react';
import { InputBase } from '@/components/base/input/input';
import {
  AiAgentWorker,
  FdeMember,
  FdeProject,
  KnowledgeCategory,
  KnowledgeLayerId,
  KnowledgeTowerItem,
  KnowledgeTowerLayer,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  SelectedEntity,
} from '../types/fde';
import {
  KNOWLEDGE_CATEGORIES,
  getKnowledgeCategoryByLayerId,
} from '../config/workspaceConfig';
import { evaluateKnowledgeLayerMaintenance } from '../utils/fdeMetrics'; import { KnowledgeGitLabControls } from './KnowledgeGitLabControls'; import type { KnowledgeSyncHandle } from '../app/hooks/useKnowledgeSync';

interface KnowledgeBaseViewProps {
  knowledgeLayers: KnowledgeTowerLayer[];
  members: FdeMember[];
  projects: FdeProject[];
  curatorAgent?: AiAgentWorker;
  onAddKnowledgeItem: (payload: {
    layerId: KnowledgeLayerId;
    title: string;
    authorMemberId: string;
    summary: string;
    sourceProjectId?: string;
  }) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onNotify?: (text: string) => void;
  knowledgeSync?: KnowledgeSyncHandle;
}
interface FlatKnowledgeEntry extends KnowledgeTowerItem {
  layer: KnowledgeTowerLayer;
  category: KnowledgeCategory;
  maint: ReturnType<typeof evaluateKnowledgeLayerMaintenance>;
  authorName: string;
  project?: FdeProject;
}
const CATEGORY_ICONS: Record<
  KnowledgeCategory,
  React.ComponentType<{ className?: string }>
> = {
  业务: BookOpen,
  方法论: Compass,
  'Agent&skill': Sparkles,
  工程资产: FolderGit2,
  案例库: Layers,
  学习库: Wrench,
};

export function KnowledgeBaseView({
  knowledgeLayers,
  members,
  projects,
  curatorAgent,
  onAddKnowledgeItem,
  onLocateInCockpit,
  onOpenContextMenu,
  onNotify,
  knowledgeSync,
}: KnowledgeBaseViewProps) {
  // Directory explorer state: 'root' | category | layerId
  const [selectedCategory, setSelectedCategory] = useState<'all' | KnowledgeCategory>('all');
  const [selectedLayerId, setSelectedLayerId] = useState<'all' | KnowledgeLayerId>('all');
  const [expandedFolders, setExpandedFolders] = useState<Record<KnowledgeCategory, boolean>>({
    业务: true,
    方法论: true,
    'Agent&skill': true,
    工程资产: true,
    案例库: true,
    学习库: true,
  });

  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewEntryId, setPreviewEntryId] = useState<string | null>(null);

  // Modal state for adding new knowledge asset
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<KnowledgeCategory>('业务');
  const [newLayerId, setNewLayerId] = useState<KnowledgeLayerId>('templates');
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newAuthorId, setNewAuthorId] = useState(
    members[2]?.id ?? members[0]?.id ?? 'fde-mingan',
  );
  const [newProjectId, setNewProjectId] = useState<string>('');
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const layerMap = useMemo(
    () => new Map(knowledgeLayers.map((l) => [l.id, l])),
    [knowledgeLayers],
  );

  const flatEntries = useMemo<FlatKnowledgeEntry[]>(() => {
    return knowledgeLayers.flatMap((layer) => {
      const category = getKnowledgeCategoryByLayerId(layer.id);
      const maint = evaluateKnowledgeLayerMaintenance(layer);
      return layer.items.map((item) => ({
        ...item,
        layer,
        category,
        maint,
        authorName: memberMap.get(item.authorMemberId)?.name ?? (item.authorMemberId?.startsWith('gitlab:') ? item.authorMemberId.slice(7) : '团队协同'),
        project: item.sourceProjectId ? projectMap.get(item.sourceProjectId) : undefined,
      }));
    });
  }, [knowledgeLayers, memberMap, projectMap]);

  const categoryCounts = useMemo(() => {
    const map = new Map<KnowledgeCategory, number>();
    for (const cat of KNOWLEDGE_CATEGORIES) {
      map.set(cat.id, 0);
    }
    for (const entry of flatEntries) {
      map.set(entry.category, (map.get(entry.category) ?? 0) + 1);
    }
    return map;
  }, [flatEntries]);

  const activeCategoryMeta = useMemo(
    () =>
      selectedCategory === 'all'
        ? null
        : KNOWLEDGE_CATEGORIES.find((c) => c.id === selectedCategory) ?? null,
    [selectedCategory],
  );

  const activeLayer = useMemo(
    () => (selectedLayerId === 'all' ? null : layerMap.get(selectedLayerId) ?? null),
    [selectedLayerId, layerMap],
  );

  // Subfolders visible in the current right-pane directory header
  const currentDirectorySubfolders = useMemo(() => {
    if (selectedLayerId !== 'all') return [];
    if (selectedCategory === 'all') return [];
    const catMeta = KNOWLEDGE_CATEGORIES.find((c) => c.id === selectedCategory);
    if (!catMeta) return [];
    return catMeta.layerIds
      .map((lid) => layerMap.get(lid))
      .filter((l): l is KnowledgeTowerLayer => Boolean(l));
  }, [selectedCategory, selectedLayerId, layerMap]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flatEntries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (selectedLayerId !== 'all' && entry.layer.id !== selectedLayerId) return false;
      if (projectFilter !== 'all' && entry.sourceProjectId !== projectFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.authorName.toLowerCase().includes(q) ||
        entry.layer.name.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        (entry.project?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [flatEntries, selectedCategory, selectedLayerId, projectFilter, searchQuery]);

  const previewEntry = useMemo(
    () =>
      previewEntryId
        ? flatEntries.find((e) => e.id === previewEntryId) ?? null
        : null,
    [flatEntries, previewEntryId],
  );

  const summaryStats = useMemo(() => {
    const totalItems = flatEntries.length;
    const totalAccessPerDay = knowledgeLayers.reduce((s, l) => s + l.accessFrequency, 0);
    const maintenanceLayers = knowledgeLayers.filter(
      (l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance,
    );
    const lowStockLayers = knowledgeLayers.filter(
      (l) => evaluateKnowledgeLayerMaintenance(l).isLowStorage,
    );
    return {
      totalItems,
      totalAccessPerDay,
      maintenanceCount: maintenanceLayers.length,
      lowStockCount: lowStockLayers.length,
    };
  }, [flatEntries.length, knowledgeLayers]);

  const toggleCategoryExpand = (catId: KnowledgeCategory) => {
    setExpandedFolders((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const expandOrCollapseAll = (expand: boolean) => {
    setExpandedFolders({
      业务: expand,
      方法论: expand,
      'Agent&skill': expand,
      工程资产: expand,
      案例库: expand,
      学习库: expand,
    });
  };

  const selectRootFolder = () => {
    setSelectedCategory('all');
    setSelectedLayerId('all');
  };

  const selectCategoryFolder = (catId: KnowledgeCategory) => {
    setSelectedCategory(catId);
    setSelectedLayerId('all');
    setExpandedFolders((prev) => ({ ...prev, [catId]: true }));
  };

  const selectSubfolder = (catId: KnowledgeCategory, layerId: KnowledgeLayerId) => {
    setSelectedCategory(catId);
    setSelectedLayerId(layerId);
    setExpandedFolders((prev) => ({ ...prev, [catId]: true }));
  };

  const openAddModalForTarget = (
    targetCat: KnowledgeCategory,
    targetLayerId?: KnowledgeLayerId,
  ) => {
    const catMeta =
      KNOWLEDGE_CATEGORIES.find((c) => c.id === targetCat) ?? KNOWLEDGE_CATEGORIES[0];
    setNewCategory(targetCat);
    setNewLayerId(
      targetLayerId && catMeta.layerIds.includes(targetLayerId)
        ? targetLayerId
        : catMeta.defaultLayerId,
    );
    setNewTitle('');
    setNewSummary('');
    setIsAddModalOpen(true);
  };

  const handleOpenAddModal = () => {
    const targetCat: KnowledgeCategory =
      selectedCategory === 'all' ? '业务' : selectedCategory;
    openAddModalForTarget(
      targetCat,
      selectedLayerId === 'all' ? undefined : selectedLayerId,
    );
  };

  const handleSubmitNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const layer = layerMap.get(newLayerId);
    const summary = newSummary.trim() || `归档至「${newCategory} / ${layer?.floorNumber ?? ''}F ${layer?.name ?? ''}」目录`;
    if (knowledgeSync) {
      const res = await knowledgeSync.createDoc({ layerId: newLayerId, title: newTitle.trim(), summary, authorMemberId: newAuthorId });
      if (!res.ok) return;
    } else {
      onAddKnowledgeItem({ layerId: newLayerId, title: newTitle.trim(), authorMemberId: newAuthorId, summary, sourceProjectId: newProjectId || undefined });
    }
    setNewTitle('');
    setNewSummary('');
    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-4" data-testid="knowledge-base-view">
      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">知识库总资产</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.totalItems} 篇
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              6 大目录 · {knowledgeLayers.length} 子目录
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">日均检索调用</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-status-cyan-text">
              {summaryStats.totalAccessPerDay} 次/日
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">重点维护目录</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold font-mono-tabular ${
                summaryStats.lowStockCount > 0 ? 'text-status-yellow-text' : 'text-state-success-text'
              }`}
            >
              {summaryStats.maintenanceCount} 个
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              待补充 {summaryStats.lowStockCount} 个
            </span>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs text-text-tertiary">知识库巡检 Agent</div>
            <div className="mt-1.5 text-sm font-semibold text-text-primary truncate">
              {curatorAgent?.name ?? '蜂二'} ·{' '}
              <span className="font-mono-tabular text-status-cyan-text">
                {curatorAgent?.tasksCompletedToday ?? 0} 次
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Directory Breadcrumb + Search / Action Toolbar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="知识库目录面包屑"
          className="flex flex-wrap items-center gap-1.5 text-xs"
        >
          <FolderTree className="w-4 h-4 text-accent-600 mr-1 shrink-0" />
          <button
            type="button"
            onClick={selectRootFolder}
            className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              selectedCategory === 'all' && selectedLayerId === 'all'
                ? 'bg-accent-600 text-text-white'
                : 'text-text-secondary hover:bg-background-tertiary-default'
            }`}
          >
            FDE 知识总库
          </button>

          {activeCategoryMeta && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
              <button
                type="button"
                onClick={() => selectCategoryFolder(activeCategoryMeta.id)}
                className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  selectedLayerId === 'all'
                    ? 'bg-accent-600 text-text-white'
                    : 'text-text-secondary hover:bg-background-tertiary-default'
                }`}
              >
                {activeCategoryMeta.label}
              </button>
            </>
          )}

          {activeLayer && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
              <span className="px-2 py-1 rounded-md font-medium bg-accent-600 text-text-white font-mono-tabular">
                {activeLayer.floorNumber}F · {activeLayer.name}
              </span>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <InputBase
            type="text"
            size="small"
            aria-label="检索知识目录与文档"
            leadingIcon={Search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="检索文件名、目录、作者..."
            fieldClassName="w-52"
          />

          <select
            aria-label="按来源项目筛选"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
          >
            <option value="all">全部来源矿区</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>

          <KnowledgeGitLabControls sync={knowledgeSync} />
          <button
            type="button"
            data-testid="add-knowledge-entry-btn"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建 / 录入文档</span>
          </button>
        </div>
      </div>

      {/* Main Folder Tree + Directory File Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(232px,272px)_minmax(0,1fr)] gap-4 items-start">
        {/* Left Pane: Folder & Subfolder Tree */}
        <aside
          className="w-full lg:max-w-[272px] bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden"
          data-testid="knowledge-folder-tree"
        >
          <div className="px-4 py-3 border-b border-border-button-default flex items-center justify-between gap-2 bg-background-secondary-default/70">
            <span className="text-xs font-semibold text-text-primary">目录结构</span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => expandOrCollapseAll(true)}
                className="text-text-tertiary hover:text-text-primary cursor-pointer"
              >
                展开
              </button>
              <span className="text-text-disabled">/</span>
              <button
                type="button"
                onClick={() => expandOrCollapseAll(false)}
                className="text-text-tertiary hover:text-text-primary cursor-pointer"
              >
                收起
              </button>
            </div>
          </div>

          <div className="p-2 space-y-0.5 text-xs">
            {/* Root Folder */}
            <button
              type="button"
              onClick={selectRootFolder}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                selectedCategory === 'all' && selectedLayerId === 'all'
                  ? 'bg-accent-50 text-accent-800 font-semibold'
                  : 'text-text-secondary hover:bg-background-secondary-default font-medium'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <FolderOpen className="w-4 h-4 text-accent-600 shrink-0" />
                <span className="truncate">全部目录（知识总库）</span>
              </span>
              <span className="font-mono-tabular text-[11px] text-text-tertiary">
                {flatEntries.length}
              </span>
            </button>

            {/* Level 1 Category Folders */}
            {KNOWLEDGE_CATEGORIES.map((cat) => {
              const isExpanded = expandedFolders[cat.id];
              const isCatSelected =
                selectedCategory === cat.id && selectedLayerId === 'all';
              const catCount = categoryCounts.get(cat.id) ?? 0;
              const CatIcon = CATEGORY_ICONS[cat.id];

              return (
                <div key={cat.id} className="space-y-0.5">
                  <div
                    className={`flex items-center rounded-lg transition-colors ${
                      isCatSelected
                        ? 'bg-accent-50 text-accent-800'
                        : 'text-text-primary hover:bg-background-secondary-default'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategoryExpand(cat.id)}
                      aria-label={isExpanded ? `收起 ${cat.label}` : `展开 ${cat.label}`}
                      className="p-1.5 text-text-tertiary hover:text-text-secondary cursor-pointer shrink-0"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => selectCategoryFolder(cat.id)}
                      className="flex-1 flex items-center justify-between py-2 pr-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {isExpanded ? (
                          <FolderOpen className="w-4 h-4 text-status-yellow-text shrink-0" />
                        ) : (
                          <Folder className="w-4 h-4 text-status-yellow-text shrink-0" />
                        )}
                        <span className="font-medium truncate">{cat.label}</span>
                        <CatIcon className="w-3 h-3 text-text-tertiary shrink-0" />
                      </span>
                      <span className="font-mono-tabular text-[11px] text-text-tertiary ml-2 shrink-0">
                        {catCount}
                      </span>
                    </button>
                  </div>

                  {/* Level 2 Subfolders (Tower Layers) */}
                  {isExpanded && (
                    <div className="pl-6 space-y-0.5">
                      {cat.layerIds.map((lid) => {
                        const layer = layerMap.get(lid);
                        if (!layer) return null;
                        const isLayerSelected = selectedLayerId === lid;
                        const maint = evaluateKnowledgeLayerMaintenance(layer);
                        return (
                          <button
                            key={lid}
                            type="button"
                            onClick={() => selectSubfolder(cat.id, lid)}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left transition-colors cursor-pointer ${
                              isLayerSelected
                                ? 'bg-accent-600 text-text-white font-medium'
                                : 'text-text-secondary hover:bg-background-tertiary-default hover:text-text-primary'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2 h-2 rounded-xs shrink-0"
                                style={{ backgroundColor: layer.accentColor }}
                              />
                              <span
                                className={`font-mono-tabular text-[11px] shrink-0 ${
                                  isLayerSelected ? 'text-text-disabled' : 'text-text-tertiary'
                                }`}
                              >
                                {layer.floorNumber}F
                              </span>
                              <span className="truncate">{layer.name}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 ml-1">
                              {maint.isLowStorage && (
                                <span
                                  className={`text-[10px] ${
                                    isLayerSelected ? 'text-chart-8' : 'text-status-yellow-text'
                                  }`}
                                >
                                  待补
                                </span>
                              )}
                              <span
                                className={`font-mono-tabular text-[11px] ${
                                  isLayerSelected ? 'text-text-disabled' : 'text-text-tertiary'
                                }`}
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
            })}
          </div>
        </aside>

        {/* Right Pane: Current Directory Content & Document Preview */}
        <div className="space-y-4 min-w-0">
          {/* Active Folder Header Card */}
          <div className="bg-background-primary-default border border-border-button-default rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-3">
                <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-status-yellow-text shrink-0" />
                  <span>
                    {activeLayer
                      ? `${activeLayer.floorNumber}F · ${activeLayer.name}`
                      : activeCategoryMeta
                      ? activeCategoryMeta.label
                      : '全部目录'}
                  </span>
                </h2>
                {activeLayer && (
                  <span className="text-xs font-mono-tabular text-text-tertiary">
                    {activeLayer.items.length}/{activeLayer.minTargetItems} 篇 ·{' '}
                    {activeLayer.accessFrequency} 次/日
                  </span>
                )}
              </div>

              {activeLayer && (
                <button
                  type="button"
                  onClick={() =>
                    onLocateInCockpit(
                      { type: 'knowledge-tower', layerId: activeLayer.id },
                      'isometric',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg cursor-pointer shrink-0"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>在知识巨塔定位此目录</span>
                </button>
              )}
            </div>

            {/* Root View: 6 Top-Level Folders Grid */}
            {selectedCategory === 'all' && selectedLayerId === 'all' && !searchQuery.trim() && (
              <div className="mt-4 pt-4 border-t border-separator-border grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {KNOWLEDGE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const count = categoryCounts.get(cat.id) ?? 0;
                  const subLayers = cat.layerIds
                    .map((lid) => layerMap.get(lid))
                    .filter((l): l is KnowledgeTowerLayer => Boolean(l));
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-folder-category={cat.id}
                      onClick={() => selectCategoryFolder(cat.id)}
                      onContextMenu={(e) => {
                        onOpenContextMenu(e, {
                          subtitle: `一级目录 · ${count} 篇文档`,
                          title: cat.label,
                          actions: [
                            {
                              id: 'kb-folder-open',
                              label: '打开此分类目录',
                              tone: 'primary',
                              onSelect: () => selectCategoryFolder(cat.id),
                            },
                            {
                              id: 'kb-folder-add-doc',
                              label: '在此分类新建文档',
                              onSelect: () => openAddModalForTarget(cat.id),
                            },
                            ...(subLayers[0]
                              ? [
                                  {
                                    id: 'kb-folder-locate',
                                    label: `定位 ${subLayers[0].floorNumber}F 知识巨塔`,
                                    onSelect: () =>
                                      onLocateInCockpit(
                                        {
                                          type: 'knowledge-tower',
                                          layerId: subLayers[0].id,
                                        },
                                        'isometric',
                                      ),
                                  },
                                ]
                              : []),
                          ],
                        });
                      }}
                      className="text-left p-3.5 border border-border-button-default hover:border-accent-400 hover:bg-accent-50/30 rounded-xl transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-4 h-4 text-status-yellow-text shrink-0" />
                          <span className="text-xs font-semibold text-text-primary truncate">
                            {cat.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-text-tertiary shrink-0">
                          {count} 篇
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-text-tertiary truncate">
                        <Icon className="w-3 h-3 text-text-tertiary shrink-0" />
                        <span className="truncate">
                          {subLayers.map((l) => `${l.floorNumber}F ${l.name}`).join(' · ')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Category View: Subfolders Strip */}
            {currentDirectorySubfolders.length > 0 && (
              <div className="mt-4 pt-4 border-t border-separator-border grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {currentDirectorySubfolders.map((layer) => {
                  const maint = evaluateKnowledgeLayerMaintenance(layer);
                  return (
                    <div
                      key={layer.id}
                      data-subfolder-card={layer.id}
                      onContextMenu={(e) => {
                        onOpenContextMenu(e, {
                          subtitle: `${selectedCategory} · ${layer.floorNumber}F`,
                          title: layer.name,
                          actions: [
                            {
                              id: 'kb-sub-open',
                              label: '打开子目录文档',
                              tone: 'primary',
                              onSelect: () =>
                                selectSubfolder(
                                  selectedCategory as KnowledgeCategory,
                                  layer.id,
                                ),
                            },
                            {
                              id: 'kb-sub-locate',
                              label: '在 2.5D 知识巨塔定位',
                              onSelect: () =>
                                onLocateInCockpit(
                                  { type: 'knowledge-tower', layerId: layer.id },
                                  'isometric',
                                ),
                            },
                            {
                              id: 'kb-sub-add-doc',
                              label: '在此子目录新建文档',
                              onSelect: () =>
                                openAddModalForTarget(
                                  selectedCategory as KnowledgeCategory,
                                  layer.id,
                                ),
                            },
                          ],
                        });
                      }}
                      className={`p-3 border rounded-xl flex flex-col justify-between transition-colors ${
                        maint.isLowStorage ? 'border-status-yellow-background' : 'border-border-button-default'
                      }`}
                    >
                      <button
                        type="button"
                        data-subfolder-layer={layer.id}
                        onClick={() => selectSubfolder(selectedCategory as KnowledgeCategory, layer.id)}
                        className="text-left cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary group-hover:text-accent-600 truncate">
                            <Folder className="w-4 h-4 text-status-yellow-text shrink-0" />
                            <span className="font-mono-tabular text-text-tertiary">
                              {layer.floorNumber}F
                            </span>
                            <span className="truncate">{layer.name}</span>
                          </span>
                          <span className="text-[11px] font-mono-tabular text-text-secondary shrink-0">
                            {layer.items.length}/{layer.minTargetItems}
                          </span>
                        </div>
                      </button>

                      <div className="mt-2 pt-2 border-t border-separator-border flex items-center justify-between text-[11px]">
                        <span
                          className={`font-mono-tabular ${
                            maint.isLowStorage ? 'text-status-yellow-text font-medium' : 'text-text-tertiary'
                          }`}
                        >
                          {maint.shortTag ? `${maint.shortTag} · ` : ''}
                          {layer.accessFrequency}次/日
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onLocateInCockpit(
                              { type: 'knowledge-tower', layerId: layer.id },
                              'isometric',
                            )
                          }
                          className="text-accent-600 hover:underline font-medium cursor-pointer"
                        >
                          知识塔定位
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Directory Files List + Optional File Detail Inspector */}
          <div
            className={`grid gap-4 ${
              previewEntry ? 'xl:grid-cols-12 items-start' : 'grid-cols-1'
            }`}
          >
            <div
              className={`bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden ${
                previewEntry ? 'xl:col-span-7' : ''
              }`}
            >
              <div className="px-4 py-3 border-b border-border-button-default flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">
                  文档列表
                </span>
                <span className="text-xs font-mono-tabular text-text-tertiary">
                  {filteredEntries.length} 份文档
                </span>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2.5">
                  <p className="text-xs text-text-tertiary">当前目录下暂无匹配的知识文档</p>
                  <button
                    type="button"
                    onClick={handleOpenAddModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>在此目录新建文档</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-separator-border">
                  {filteredEntries.map((entry) => {
                    const isSelected = previewEntry?.id === entry.id;
                    return (
                      <div
                        key={entry.id}
                        data-doc-id={entry.id}
                        data-layer-id={entry.layer.id}
                        onClick={() =>
                          setPreviewEntryId((prev) =>
                            prev === entry.id ? null : entry.id,
                          )
                        }
                        onContextMenu={(e) => {
                          onOpenContextMenu(e, {
                            subtitle: `${entry.category} / ${entry.layer.floorNumber}F ${entry.layer.name}`,
                            title: entry.title,
                            actions: [
                              {
                                id: 'kb-doc-preview',
                                label: isSelected ? '收起文档预览' : '打开文档预览',
                                tone: 'primary',
                                onSelect: () =>
                                  setPreviewEntryId((prev) =>
                                    prev === entry.id ? null : entry.id,
                                  ),
                              },
                              {
                                id: 'kb-doc-filter-layer',
                                label: '仅看此子目录文档',
                                onSelect: () =>
                                  selectSubfolder(entry.category, entry.layer.id),
                              },
                              {
                                id: 'kb-doc-locate',
                                label: '在 2.5D 知识巨塔定位',
                                onSelect: () =>
                                  onLocateInCockpit(
                                    {
                                      type: 'knowledge-tower',
                                      layerId: entry.layer.id,
                                    },
                                    'isometric',
                                  ),
                              },
                              {
                                id: 'kb-doc-add-sibling',
                                label: '在此目录新建文档',
                                onSelect: () =>
                                  openAddModalForTarget(
                                    entry.category,
                                    entry.layer.id,
                                  ),
                              },
                              {
                                id: 'kb-doc-copy',
                                label: '复制文档标题',
                                dividerBefore: true,
                                onSelect: () => {
                                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                    void navigator.clipboard.writeText(entry.title);
                                  }
                                  onNotify?.(`已复制文档标题：「${entry.title}」`);
                                },
                              },
                            ],
                          });
                        }}
                        className={`px-4 py-3 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected ? 'bg-accent-50/50' : 'hover:bg-background-secondary-default/80'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-text-primary leading-snug">
                              {entry.title}
                            </div>
                            <p className="mt-1 text-[11px] text-text-secondary line-clamp-1">
                              {entry.summary}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-text-tertiary">
                              <span className="text-text-secondary font-medium">
                                {entry.category} / {entry.layer.floorNumber}F {entry.layer.name}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{entry.authorName}</span>
                              {entry.project && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {entry.project.code} {entry.project.name}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{entry.updatedAt}</span>
                              {entry.path && <><span aria-hidden="true">·</span><span className="font-mono-tabular truncate">fde-agent/{entry.path}</span></>}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onLocateInCockpit(
                              { type: 'knowledge-tower', layerId: entry.layer.id },
                              'isometric',
                            );
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:text-accent-700 cursor-pointer shrink-0"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>定位</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* File Detail Preview Panel */}
            {previewEntry && (
              <aside className="xl:col-span-5 bg-background-primary-default border border-border-button-default rounded-xl p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
                  <div className="min-w-0">
                    <div className="text-[11px] text-text-tertiary font-mono-tabular">
                      {previewEntry.category} / {previewEntry.layer.floorNumber}F{' '}
                      {previewEntry.layer.name}
                    </div>
                    <h3 className="text-sm font-semibold text-text-primary mt-1 leading-snug">
                      {previewEntry.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewEntryId(null)}
                    aria-label="关闭文档预览"
                    className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg text-xs text-text-secondary leading-relaxed">
                  {previewEntry.summary}
                  {previewEntry.url && <div className="mt-2 text-[11px]"><a href={previewEntry.url} target="_blank" rel="noreferrer" className="text-accent-600 hover:underline">在 fde-agent 仓库查看原文 ↗</a></div>}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-text-tertiary">文档贡献人</div>
                    <div className="mt-0.5 font-medium text-text-primary">
                      {previewEntry.authorName}
                    </div>
                  </div>
                  <div>
                    <div className="text-text-tertiary">最近更新</div>
                    <div className="mt-0.5 font-mono-tabular font-medium text-text-primary">
                      {previewEntry.updatedAt}
                    </div>
                  </div>
                  <div>
                    <div className="text-text-tertiary">关联矿区项目</div>
                    <div className="mt-0.5 font-medium text-text-primary">
                      {previewEntry.project
                        ? `${previewEntry.project.code} · ${previewEntry.project.name}`
                        : '团队通用资产'}
                    </div>
                  </div>
                  <div>
                    <div className="text-text-tertiary">对应知识巨塔层</div>
                    <div className="mt-0.5 font-mono-tabular font-medium text-status-cyan-text">
                      {previewEntry.layer.floorNumber}F · {previewEntry.layer.name}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-separator-border flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      selectSubfolder(previewEntry.category, previewEntry.layer.id)
                    }
                    className="text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    仅看此子目录文档
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onLocateInCockpit(
                        { type: 'knowledge-tower', layerId: previewEntry.layer.id },
                        'isometric',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>2.5D 知识塔定位</span>
                  </button>
                </div>
              </aside>
            )}
          </div>
        </div>
      </div>

      {/* Add Knowledge Entry Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-knowledge-modal-title"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-background-primary-default border border-border-button-default rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between">
              <h3
                id="add-knowledge-modal-title"
                className="text-sm font-semibold text-text-primary"
              >
                录入知识资产（同步归档至目录与知识巨塔）
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="关闭弹窗"
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewItem} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-text-secondary mb-1">
                    一级目录（知识分类）
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as KnowledgeCategory;
                      setNewCategory(nextCat);
                      const meta = KNOWLEDGE_CATEGORIES.find((c) => c.id === nextCat);
                      if (meta) setNewLayerId(meta.defaultLayerId);
                    }}
                    className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    {KNOWLEDGE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-text-secondary mb-1">
                    二级子目录（知识塔层级）
                  </label>
                  <select
                    value={newLayerId}
                    onChange={(e) => setNewLayerId(e.target.value as KnowledgeLayerId)}
                    className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    {(
                      KNOWLEDGE_CATEGORIES.find((c) => c.id === newCategory)?.layerIds ?? []
                    ).map((lid) => {
                      const layer = layerMap.get(lid);
                      if (!layer) return null;
                      return (
                        <option key={lid} value={lid}>
                          {layer.floorNumber}F · {layer.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-text-secondary mb-1">
                  文档 / 资产名称
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：《大客户部 BP 需求调研与标书核查模板》"
                  className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                />
              </div>

              <div>
                <label className="block font-medium text-text-secondary mb-1">
                  核心摘要 / 使用场景
                </label>
                <textarea
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="描述该资产解决的核心问题、复用边界与验收基准..."
                  className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600 resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-text-secondary mb-1">贡献人</label>
                  <select
                    value={newAuthorId}
                    onChange={(e) => setNewAuthorId(e.target.value)}
                    className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-text-secondary mb-1">关联项目</label>
                  <select
                    value={newProjectId}
                    onChange={(e) => setNewProjectId(e.target.value)}
                    className="w-full px-2.5 py-2 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    <option value="">团队通用资产</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-text-secondary hover:bg-background-tertiary-default rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                >
                  确认归档并同步知识塔
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
