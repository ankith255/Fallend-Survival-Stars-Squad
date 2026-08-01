import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  DatabaseBackup,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Layers,
  CalendarDays,
  Zap,
  Upload,
  Download,
} from 'lucide-react';
import { fetchBackups, triggerBackup, importTasksBulk, BackupMeta } from '../services/api';

interface BackupStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSync?: () => void;
}


function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function relativeTime(dateKey: string): string {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  if (dateKey === today) return 'Today';
  if (dateKey === yesterday) return 'Yesterday';
  const days = Math.round((Date.now() - new Date(dateKey).getTime()) / 86400000);
  return `${days} days ago`;
}

export const BackupStatusModal: React.FC<BackupStatusModalProps> = ({ isOpen, onClose, onSync }) => {
  const [backups, setBackups] = useState<BackupMeta[]>([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [isLoading, setIsLoading] = useState(false);
  const [isTriggeringBackup, setIsTriggeringBackup] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadBackups = async () => {
    setIsLoading(true);
    try {
      const data = await fetchBackups();
      setBackups(data.backups);
      setRetentionDays(data.retentionDays);
    } catch {
      setMessage({ text: 'Could not load backup list. Firestore may be offline.', isError: true });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setMessage(null);
      loadBackups();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTriggerBackup = async () => {
    setIsTriggeringBackup(true);
    setMessage(null);
    try {
      const result = await triggerBackup();
      setMessage({
        text: `✅ Backup created for ${result.backup.date} — ${result.backup.taskCount} tasks, ${result.backup.logCount} logs saved.`,
      });
      await loadBackups();
    } catch (err: any) {
      setMessage({ text: err?.message || 'Backup failed. Try again.', isError: true });
    } finally {
      setIsTriggeringBackup(false);
    }
  };

  const handleRestoreFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsRestoring(true);
    setMessage(null);
    try {
      const text = await file.text();
      let imported: any[] = [];
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        imported = Array.isArray(parsed) ? parsed : parsed.tasks || [];
      } else if (file.name.endsWith('.csv')) {
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) throw new Error('CSV file is empty or missing headers');
        
        const parseCSVRow = (rowStr: string): string[] => {
          const result: string[] = [];
          let current = '';
          let inQuotes = false;
          for (let i = 0; i < rowStr.length; i++) {
            const char = rowStr[i];
            if (char === '"') {
              if (inQuotes && rowStr[i + 1] === '"') {
                current += '"';
                i++;
              } else {
                inQuotes = !inQuotes;
              }
            } else if (char === ',' && !inQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += char;
            }
          }
          result.push(current.trim());
          return result;
        };

        const headers = parseCSVRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
        
        for (let i = 1; i < lines.length; i++) {
          const vals = parseCSVRow(lines[i]);
          if (vals.length < 2) continue;
          
          const getVal = (possibleKeys: string[]) => {
            const idx = headers.findIndex((h) => possibleKeys.some((k) => h.includes(k)));
            return idx >= 0 ? vals[idx] : '';
          };

          const bugId = getVal(['bugid', 'id', 'bug']) || `BUG-${1000 + i}`;
          const desc = getVal(['description', 'desc', 'issue']) || 'Imported Task';

          imported.push({
            bugId,
            description: desc,
            itemType: getVal(['classification', 'itemtype', 'type']) || 'Bug',
            typeOfTest: getVal(['typeoftest', 'testtype', 'test']) || '',
            reportedBy: getVal(['reportedby', 'reporter']) || 'QA Tester',
            reportedDate: getVal(['reporteddate', 'date']) || new Date().toISOString().split('T')[0],
            globalStatus: (getVal(['globalstatus', 'status']) as any) || 'Open',
            currentStage: (getVal(['currentstage', 'stage']) as any) || 'Admin',
            priority: (getVal(['priority']) as any) || 'Medium',
            device: getVal(['device', 'hardware']) || '',
            gameVersion: getVal(['gameversion', 'build', 'version']) || '',
            teamsToAddress: getVal(['teamstoaddress', 'teams']) || '',
            screenshotUrl: getVal(['screenshoturl', 'proof', 'link']) || '',
            admin: { assignedTo: getVal(['adminassignedto', 'adminassigned']) || 'Admin', assignedDate: '', expectedCompletionDate: '', status: (getVal(['adminstatus']) as any) || 'Open', notes: '' },
            design: { assignedTo: getVal(['designassignedto', 'designassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['designstatus']) as any) || 'Pending', notes: '' },
            art: { assignedTo: getVal(['artassignedto', 'artassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['artstatus']) as any) || 'Pending', notes: '' },
            uiux: { assignedTo: getVal(['uiuxassignedto', 'uiuxassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['uiuxstatus']) as any) || 'Pending', notes: '' },
            backend: { assignedTo: getVal(['backendassignedto', 'backendassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['backendstatus']) as any) || 'Pending', notes: '' },
            unity: { assignedTo: getVal(['unityassignedto', 'unityassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['unitystatus']) as any) || 'Pending', notes: '' },
            testing: { assignedTo: getVal(['testingassignedto', 'testingassigned']) || '', assignedDate: '', expectedCompletionDate: '', status: (getVal(['testingstatus']) as any) || 'Pending', notes: '' },
          });
        }
      }

      const res = await importTasksBulk(imported);
      setMessage({ text: `✅ Restored & synced ${res.count} tasks from file "${file.name}"!` });
      if (onSync) onSync();
    } catch (err: any) {
      setMessage({ text: `Restore failed: ${err.message || 'Invalid file format'}`, isError: true });
    } finally {
      setIsRestoring(false);
      if (e.target) e.target.value = '';
    }
  };

  const todayKey = new Date().toISOString().split('T')[0];
  const hasTodayBackup = backups.some((b) => b.date === todayKey);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">
              <DatabaseBackup className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Database Backup Vault</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Auto-backup daily at midnight IST · {retentionDays}-day retention
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Status Banner ── */}
        <div className="px-6 pt-4 shrink-0">
          {message && (
            <div
              className={`mb-4 p-3 rounded-xl text-xs flex items-start gap-2.5 border ${
                message.isError
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {message.isError
                ? <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                : <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              }
              <span className="leading-relaxed">{message.text}</span>
            </div>
          )}

          {/* Today's backup status pill */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border ${
              hasTodayBackup
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}>
              {hasTodayBackup
                ? <ShieldCheck className="h-4 w-4 text-emerald-600" />
                : <Clock className="h-4 w-4 text-amber-500" />
              }
              <span>
                {hasTodayBackup
                  ? "Today's backup is secured ✓"
                  : "No backup yet for today — click 'Backup Now' to create one"
                }
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleRestoreFromFile}
                accept=".csv,.json"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRestoring}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-2xs transition-all disabled:opacity-60 cursor-pointer"
                title="Restore tasks from CSV or JSON file"
              >
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                <span>{isRestoring ? 'Restoring...' : 'Restore File'}</span>
              </button>

              <button
                onClick={handleTriggerBackup}
                disabled={isTriggeringBackup}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-60 cursor-pointer"
              >
                {isTriggeringBackup
                  ? <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  : <Zap className="h-3.5 w-3.5" />
                }
                <span>{isTriggeringBackup ? 'Backing Up...' : 'Backup Now'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Backup List ── */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <RefreshCw className="h-6 w-6 text-indigo-400 animate-spin" />
              <span className="ml-3 text-sm text-slate-400">Loading backup history...</span>
            </div>
          ) : backups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <DatabaseBackup className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-500">No backups found</p>
              <p className="text-xs text-slate-400 mt-1">
                Backups are created automatically at midnight IST or when you click "Backup Now".
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] uppercase font-bold text-slate-400 tracking-wider mb-3">
                {backups.length} snapshot{backups.length !== 1 ? 's' : ''} stored (last {retentionDays} days)
              </p>
              {backups.map((b) => {
                const isToday = b.date === todayKey;
                return (
                  <div
                    key={b.id}
                    className={`flex items-center gap-4 px-4 py-3 rounded-xl border transition-colors ${
                      isToday
                        ? 'bg-indigo-50 border-indigo-200'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {/* Date column */}
                    <div className="shrink-0">
                      <CalendarDays className={`h-5 w-5 ${isToday ? 'text-indigo-500' : 'text-slate-400'}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-sm font-bold ${isToday ? 'text-indigo-700' : 'text-slate-800'}`}>
                          {b.date}
                        </span>
                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                          isToday
                            ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                            : 'bg-slate-200 text-slate-600'
                        }`}>
                          {relativeTime(b.date)}
                        </span>
                        {b.chunks > 1 && (
                          <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                            {b.chunks} chunks
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Layers className="h-3 w-3" />
                          <strong className="text-slate-700">{b.taskCount}</strong> tasks
                        </span>
                        <span className="text-[10px] text-slate-400">·</span>
                        <span className="text-xs text-slate-500">
                          <strong className="text-slate-700">{b.logCount}</strong> logs
                        </span>
                        <span className="text-[10px] text-slate-400">·</span>
                        <span className="text-xs text-slate-500">
                          <strong className="text-slate-700">{b.rosterCount}</strong> users
                        </span>
                        {b.triggeredBy && (
                          <>
                            <span className="text-[10px] text-slate-400">·</span>
                            <span className="text-xs text-slate-400 italic truncate max-w-[160px]">
                              by {b.triggeredBy}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-[10px] text-slate-400">
                        {b.createdAt ? formatDate(b.createdAt) : ''}
                      </div>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-[10px] font-bold text-emerald-600">Secured</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 rounded-b-2xl shrink-0">
          <p className="text-[11px] text-slate-400 text-center">
            Backups are stored in Firestore under the <code className="font-mono bg-slate-200 px-1 rounded">backups/</code> collection.
            Snapshots older than <strong>{retentionDays} days</strong> are automatically removed.
          </p>
        </div>

      </div>
    </div>
  );
};
