import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { DispatchRecord } from '../../types/fde';

interface DispatchLogsViewProps {
  logs: DispatchRecord[];
  onRevertDispatch: (recordId: string) => void;
}

export function DispatchLogsView({ logs, onRevertDispatch }: DispatchLogsViewProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">调度记录</h2>
        <span className="text-xs font-mono-tabular text-slate-500">
          {logs.length} 条
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500">暂无资源调度记录</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">时间</th>
                <th className="py-2.5 px-4">调度任务与项目</th>
                <th className="py-2.5 px-4">小鼹鼠流向</th>
                <th className="py-2.5 px-4 text-right">转派工时</th>
                <th className="py-2.5 px-4">调度原因</th>
                <th className="py-2.5 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((rec) => (
                <tr
                  key={rec.id}
                  className={rec.reverted ? 'bg-slate-50/60 text-slate-400' : 'hover:bg-slate-50/80'}
                >
                  <td className="py-3 px-4 font-mono-tabular">{rec.timestamp}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{rec.taskTitle}</div>
                    <div className="text-[11px] text-slate-500">{rec.projectName}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span>{rec.fromMemberName}</span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span className="font-semibold text-slate-900">{rec.toMemberName}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                    {rec.hoursMoved}h
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate">{rec.reason}</td>
                  <td className="py-3 px-4 text-right">
                    {rec.reverted ? (
                      <span className="text-[11px] text-slate-400">已撤销</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevertDispatch(rec.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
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
