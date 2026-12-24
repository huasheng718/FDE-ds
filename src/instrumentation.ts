export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { startDingTalkSyncScheduler } = await import('./server/dingtalk/scheduler');
  startDingTalkSyncScheduler();
  const { startKnowledgeSyncScheduler } = await import('./server/knowledge/scheduler');
  startKnowledgeSyncScheduler();
}
