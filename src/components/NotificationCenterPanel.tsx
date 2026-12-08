import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Compass, X } from 'lucide-react';
import { AppNotification, NotificationCategory } from '../types/fde';

interface NotificationCenterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

const CATEGORY_LABELS: Record<NotificationCategory, { label: string; color: string }> = {
  sla: { label: 'SLA 预警', color: 'text-red-600' },
  requirement: { label: '需求协同', color: 'text-blue-600' },
  task: { label: '任务推进', color: 'text-blue-700' },
  goal: { label: '目标进度', color: 'text-indigo-700' },
  dispatch: { label: '跨区调度', color: 'text-amber-700' },
  knowledge: { label: '知识资产', color: 'text-cyan-700' },
  performance: { label: '月度绩效', color: 'text-emerald-700' },
  issue: { label: 'Issue 仓', color: 'text-violet-700' },
  system: { label: '系统消息', color: 'text-slate-600' },
};

export function NotificationCenterPanel({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationCenterPanelProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const visibleNotifications = useMemo(
    () =>
      filterMode === 'unread'
        ? notifications.filter((n) => !n.read)
        : notifications,
    [notifications, filterMode],
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
      role="dialog"
      aria-modal="true"
      aria-label="站内消息通知中心"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        data-testid="notification-center-panel"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">站内消息通知中心</h3>
            <span className="text-xs font-mono-tabular text-slate-500">
              未读 {unreadCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭通知中心"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全部 ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('unread')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                filterMode === 'unread'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              未读 ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>全部标为已读</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {visibleNotifications.length === 0 ? (
            <div className="py-16 px-6 text-center text-xs text-slate-500">
              {filterMode === 'unread' ? '暂无未读消息' : '暂无通知记录'}
            </div>
          ) : (
            visibleNotifications.map((n) => {
              const meta = CATEGORY_LABELS[n.category];
              return (
                <div
                  key={n.id}
                  onClick={() => onSelectNotification(n)}
                  className={`p-4 transition-colors cursor-pointer ${
                    n.read ? 'bg-white hover:bg-slate-50' : 'bg-blue-50/40 hover:bg-blue-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-semibold ${meta.color}`}>
                      {meta.label}
                      {!n.read && ' · 未读'}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {n.timestamp}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
                    {n.title}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                    {n.description}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-blue-600 font-medium">
                      <Compass className="w-3 h-3" />
                      <span>直达处理</span>
                    </span>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkRead(n.id);
                        }}
                        className="text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        标为已读
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
