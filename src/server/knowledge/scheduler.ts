import { getDb } from '../db';
import { isGitLabKnowledgeConfigured } from './gitlabClient';
import { getKnowledgeSyncState, syncKnowledgeFromGitLab } from './knowledgeSync';

interface KnowledgeSchedulerState {
  __fdeKnowledgeSyncTimer?: NodeJS.Timeout;
  __fdeKnowledgeSyncRunning?: boolean;
  __fdeKnowledgeSyncStarted?: boolean;
}

const globalForKnowledge = globalThis as typeof globalThis & KnowledgeSchedulerState;

function intervalMs(): number {
  const minutes = Number(process.env.FDE_KNOWLEDGE_SYNC_INTERVAL_MINUTES ?? 30);
  if (!Number.isFinite(minutes) || minutes < 1) return 30 * 60 * 1000;
  return minutes * 60 * 1000;
}

export async function runKnowledgeSync(now: Date = new Date()): Promise<ReturnType<typeof syncKnowledgeFromGitLab> extends Promise<infer T> ? T : never> {
  if (!isGitLabKnowledgeConfigured()) {
    return { status: 'skipped', message: '未配置 GITLAB_TOKEN，跳过知识库同步', fileCount: 0, layerCounts: {}, ref: 'main' };
  }
  if (globalForKnowledge.__fdeKnowledgeSyncRunning) {
    return { status: 'skipped', message: '知识库同步正在进行', fileCount: 0, layerCounts: {}, ref: 'main' };
  }
  globalForKnowledge.__fdeKnowledgeSyncRunning = true;
  try {
    const db = getDb();
    const result = await syncKnowledgeFromGitLab(db, { now });
    if (result.status === 'failed') console.error('[knowledge-sync]', result.message);
    return result;
  } catch (error) {
    console.error('[knowledge-sync] unexpected error', error);
    return { status: 'failed', message: '知识库同步异常', fileCount: 0, layerCounts: {}, ref: 'main' };
  } finally {
    globalForKnowledge.__fdeKnowledgeSyncRunning = false;
  }
}

/**
 * 启动时同步一次（若配置了 GITLAB_TOKEN），并每 30 分钟同步一次。
 * 通过 instrumentation.ts 在 Node.js 运行时调用。
 */
export function startKnowledgeSyncScheduler(): void {
  if (process.env.FDE_KNOWLEDGE_SYNC_ENABLED === 'false') return;
  if (globalForKnowledge.__fdeKnowledgeSyncStarted) return;
  globalForKnowledge.__fdeKnowledgeSyncStarted = true;

  const tick = () => {
    void runKnowledgeSync().catch(() => undefined);
  };

  // 启动后 5 秒首次同步，避免阻塞服务就绪。
  setTimeout(tick, 5000).unref?.();

  const scheduleNext = () => {
    globalForKnowledge.__fdeKnowledgeSyncTimer = setInterval(tick, intervalMs());
    globalForKnowledge.__fdeKnowledgeSyncTimer.unref?.();
  };
  scheduleNext();

  // 若当日未同步且已有数据，不额外补跑；首次同步由上面的 5 秒定时触发。
  try {
    const db = getDb();
    const state = getKnowledgeSyncState(db);
    if (state?.last_status === 'failed') console.info('[knowledge-sync] 上次同步失败，已计划重试');
  } catch {
    // DB 可能尚未就绪。
  }
}
