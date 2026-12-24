import { getDb } from '../db';
import { getSyncState, runDailyReportSync, type DailyReportSyncResult } from './dailyReportSync';

const SHANGHAI_TIMEZONE = 'Asia/Shanghai';

/** ms until the next 09:00 Asia/Shanghai. Asia/Shanghai is UTC+8 without DST. */
export function msUntilNextNine(now: Date = new Date()): number {
  const shifted = new Date(now.getTime() + 8 * 3600 * 1000);
  const target = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    9,
    0,
    0,
  ) - 8 * 3600 * 1000;
  const next = target <= now.getTime() ? target + 24 * 3600 * 1000 : target;
  return Math.max(1000, next - now.getTime());
}

export function shanghaiDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHANGHAI_TIMEZONE }).format(now);
}

interface SchedulerGlobalState {
  __fdeDingTalkSyncTimer?: NodeJS.Timeout;
  __fdeDingTalkSyncRunning?: boolean;
}

const globalForScheduler = globalThis as typeof globalThis & SchedulerGlobalState;

export async function runScheduledSync(now: Date = new Date()): Promise<DailyReportSyncResult | null> {
  if (globalForScheduler.__fdeDingTalkSyncRunning) return null;
  globalForScheduler.__fdeDingTalkSyncRunning = true;
  try {
    const db = getDb();
    const result = await runDailyReportSync(db, { now });
    console.info(`[dingtalk-sync] ${result.status}: ${result.message}`);
    return result;
  } catch (error) {
    console.error('[dingtalk-sync] unexpected error', error);
    return null;
  } finally {
    globalForScheduler.__fdeDingTalkSyncRunning = false;
  }
}

/**
 * Start the in-process scheduler that triggers a DingTalk daily-report sync
 * every day at 09:00 Asia/Shanghai. Only starts once per server process.
 */
export function startDingTalkSyncScheduler(): void {
  if (process.env.FDE_DINGTALK_SYNC_ENABLED === 'false') return;
  if (globalForScheduler.__fdeDingTalkSyncTimer) return;

  const scheduleNext = () => {
    const delay = msUntilNextNine();
    globalForScheduler.__fdeDingTalkSyncTimer = setTimeout(async () => {
      try {
        const db = getDb();
        const state = getSyncState(db);
        if (!state?.last_run_at?.startsWith(shanghaiDateKey())) {
          await runScheduledSync();
        }
      } catch (error) {
        console.error('[dingtalk-sync] scheduled run failed', error);
      } finally {
        scheduleNext();
      }
    }, delay);
    if (typeof globalForScheduler.__fdeDingTalkSyncTimer.unref === 'function') {
      globalForScheduler.__fdeDingTalkSyncTimer.unref();
    }

    // Catch up if the server was restarted after 09:00 and today's sync has not run yet.
    try {
      const db = getDb();
      const state = getSyncState(db);
      if (!state?.last_run_at?.startsWith(shanghaiDateKey()) && new Date().getHours() >= 9) {
        void runScheduledSync();
      }
    } catch {
      // Database may not be ready yet during startup; the timer will retry.
    }
  };

  scheduleNext();
}

