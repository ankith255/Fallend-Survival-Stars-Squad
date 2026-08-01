import React from 'react';
import { X, History, Clock, ArrowRight, UserCheck, RefreshCw, CheckCircle2 } from 'lucide-react';
import { AuditLogEntry } from '../types';

interface AuditLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: AuditLogEntry[];
  onRefresh: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({
  isOpen,
  onClose,
  logs,
  onRefresh,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border-l border-slate-200 text-slate-800 w-full max-w-md h-full p-6 shadow-2xl flex flex-col justify-between">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded bg-indigo-50 border border-indigo-200 text-indigo-600">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">System Audit Trail</h2>
              <p className="text-[11px] text-slate-500">Timestamped workflow & stage transitions</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              className="p-1.5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Refresh Logs"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Logs List */}
        <div className="my-4 flex-1 overflow-y-auto space-y-3 pr-1">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No audit logs recorded yet.</div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded bg-slate-50 border border-slate-200 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">#{log.bugId}</span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-slate-800 font-medium">{log.details}</p>
                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                  <span>By: {log.performedBy}</span>
                  {log.team && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold uppercase">
                      {log.team}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 text-center">
          <p className="text-[11px] text-slate-500">Auto-logged on every Google Sheets sync update</p>
        </div>

      </div>
    </div>
  );
};
