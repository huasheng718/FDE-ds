import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { DispatchRecord } from '../../types/fde';

interface DispatchLogsViewProps {
  logs: DispatchRecord[];
  onRevertDispatch: (recordId: string) => void;
}

export function DispatchLogsView({ logs, onRevertDispatch }: DispatchLogsViewProps) {
  return (
    <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between">
        <h2 className="text-base font-semibold text-text-primary">调度记录</h2>
        <span className="text-xs font-mono-tabular text-text-tertiary">
          {logs.length} 条
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-text-tertiary">暂无资源调度记录</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-button-default bg-background-secondary-default/70 text-[11px] font-semibold text-text-tertiary">
                <th className="py-2.5 px-4">时间</th>
                <th className="py-2.5 px-4">调度任务与项目</th>
                <th className="py-2.5 px-4">小鼹鼠流向</th>
                <th className="py-2.5 px-4 text-right">转派工时</th>
                <th className="py-2.5 px-4">调度原因</th>
                <th className="py-2.5 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator-border text-xs">
              {logs.map((rec) => (
                <tr
                  key={rec.id}
                  className={rec.reverted ? 'bg-background-secondary-default/60 text-text-tertiary' : 'hover:bg-background-secondary-default/80'}
                >
                  <td className="py-3 px-4 font-mono-tabular">{rec.timestamp}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-text-primary">{rec.taskTitle}</div>
                    <div className="text-[11px] text-text-tertiary">{rec.projectName}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span>{rec.fromMemberName}</span>
                    <span className="mx-1.5 text-text-tertiary">→</span>
                    <span className="font-semibold text-text-primary">{rec.toMemberName}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                    {rec.hoursMoved}h
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate">{rec.reason}</td>
                  <td className="py-3 px-4 text-right">
                    {rec.reverted ? (
                      <span className="text-[11px] text-text-tertiary">已撤销</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevertDispatch(rec.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-error-primary hover:bg-background-tertiary-error/60 rounded transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>撤销</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
