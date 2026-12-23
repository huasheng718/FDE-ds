import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Compass, X } from 'lucide-react';
import { AppNotification } from '../types/fde';
import { NOTIFICATION_CATEGORY_META } from '../config/enums';

interface NotificationCenterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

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
      className="fixed inset-0 z-50 flex justify-end bg-black/30"
      role="dialog"
      aria-modal="true"
      aria-label="站内消息通知中心"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-background-primary-default h-full border-l border-border-button-default shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        data-testid="notification-center-panel"
      >
        <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-accent-600" />
            <h3 className="text-sm font-semibold text-text-primary">站内消息通知中心</h3>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              未读 {unreadCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭通知中心"
            className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-border-button-default flex items-center justify-between gap-2 bg-background-secondary-default/70">
          <div className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              全部 ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('unread')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                filterMode === 'unread'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              未读 ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>全部标为已读</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-separator-border">
          {visibleNotifications.length === 0 ? (
            <div className="py-16 px-6 text-center text-xs text-text-tertiary">
              {filterMode === 'unread' ? '暂无未读消息' : '暂无通知记录'}
            </div>
          ) : (
            visibleNotifications.map((n) => {
              const meta = NOTIFICATION_CATEGORY_META[n.category];
              return (
                <div
                  key={n.id}
                  onClick={() => onSelectNotification(n)}
                  className={`p-4 transition-colors cursor-pointer ${
                    n.read ? 'bg-background-primary-default hover:bg-background-secondary-default' : 'bg-accent-50/40 hover:bg-accent-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-semibold ${meta.textColor}`}>
                      {meta.label}
                      {!n.read && ' · 未读'}
                    </span>
                    <span className="font-mono-tabular text-text-tertiary">
                      {n.timestamp}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-text-primary leading-snug">
                    {n.title}
                  </div>
                  <p className="mt-1 text-[11px] text-text-secondary leading-relaxed">
                    {n.description}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-accent-600 font-medium">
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
                        className="text-text-tertiary hover:text-text-primary cursor-pointer"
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
