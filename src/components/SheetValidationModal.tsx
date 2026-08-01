import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, AlertCircle, FileSpreadsheet, RefreshCw, ArrowRight, Table, Layers, Sparkles } from 'lucide-react';
import { SheetValidationResult, GoogleSheetInfo } from '../types';
import { fetchValidationResult, syncSheetNow } from '../services/api';

interface SheetValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  sheetInfo: GoogleSheetInfo | null;
  onSyncComplete?: () => void;
}

export const SheetValidationModal: React.FC<SheetValidationModalProps> = ({
  isOpen,
  onClose,
  sheetInfo,
  onSyncComplete,
}) => {
  const [report, setReport] = useState<SheetValidationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'issues' | 'mapping'>('issues');

  const loadReport = async () => {
    setIsLoading(true);
    try {
      const data = await fetchValidationResult();
      setReport(data);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadReport();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSyncAndValidate = async () => {
    setIsLoading(true);
    try {
      const res = await syncSheetNow();
      if (res.validationResult) {
        setReport(res.validationResult);
      } else {
        await loadReport();
      }
      if (onSyncComplete) onSyncComplete();
    } catch (err: any) {
      alert(`Sync failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden text-slate-100 flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Google Sheet Validation & Auto-Routing Engine</h2>
              <p className="text-xs text-slate-400">
                {sheetInfo ? `Connected: ${sheetInfo.name}` : 'Google Sheet Data Parser & Team Auto-Router'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 pt-2">
          <button
            onClick={() => setActiveTab('issues')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'issues'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Validation Logs ({report?.issues?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('mapping')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'mapping'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Table className="h-4 w-4" />
            <span>Google Sheet Header Mapping Guide</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-300 text-sm">

          {/* Validation Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Rows</div>
              <div className="text-xl font-bold text-white mt-1">{report?.totalRowsParsed || 0}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Parsed from Sheet</div>
            </div>

            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Valid Rows</div>
              <div className="text-xl font-bold text-emerald-300 mt-1">{report?.validCount || 0}</div>
              <div className="text-[10px] text-emerald-400/70 mt-0.5">Validated successfully</div>
            </div>

            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider">Auto-Routed</div>
              <div className="text-xl font-bold text-indigo-300 mt-1">{report?.autoRoutedCount || 0}</div>
              <div className="text-[10px] text-indigo-400/70 mt-0.5">Moved to Teams</div>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">Warnings / Fixes</div>
              <div className="text-xl font-bold text-amber-300 mt-1">{(report?.warningCount || 0) + (report?.errorCount || 0)}</div>
              <div className="text-[10px] text-amber-400/70 mt-0.5">Auto-repaired / Flagged</div>
            </div>
          </div>

          {activeTab === 'issues' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  <span>Validation & Auto-Routing Events</span>
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {report?.timestamp ? new Date(report.timestamp).toLocaleTimeString() : 'Not synced yet'}
                </span>
              </div>

              {!report || !report.issues || report.issues.length === 0 ? (
                <div className="p-8 border border-slate-800 rounded-xl bg-slate-950/40 text-center text-slate-500 text-xs space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto opacity-80" />
                  <p className="font-medium text-slate-300">All Google Sheet bug rows are fully validated and routed to teams!</p>
                  <p className="text-slate-500">Click "Run Sync & Validate" below to re-scan the sheet.</p>
                </div>
              ) : (
                <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800 bg-slate-950/40 max-h-[350px] overflow-y-auto">
                  {report.issues.map((issue) => (
                    <div key={issue.id} className="p-3 text-xs flex items-start gap-3 hover:bg-slate-800/40 transition-colors">
                      {issue.severity === 'error' ? (
                        <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                      ) : issue.severity === 'warning' ? (
                        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      )}

                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-indigo-300">{issue.bugId}</span>
                          <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                            Row {issue.rowIndex}
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                            {issue.field}
                          </span>
                        </div>
                        <p className="text-slate-300">{issue.message}</p>
                        {issue.actionTaken && (
                          <div className="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
                            <ArrowRight className="h-3 w-3 shrink-0" />
                            <span>Action Taken: {issue.actionTaken}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
                <h4 className="font-bold text-white text-xs">How Google Sheet Columns Map to Team Boards</h4>
                <p className="text-slate-400 text-[11px]">
                  Fallend Survival Stars Squad automatically parses your sheet headers (case-insensitive) and auto-routes rows to Design, Art, UIUX, Back-end, or Unity teams.
                </p>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800 bg-slate-950/40 font-mono text-[11px]">
                <div className="p-2.5 bg-slate-900 font-bold text-slate-300 grid grid-cols-12 gap-2">
                  <div className="col-span-4">Sheet Header</div>
                  <div className="col-span-4">Example Value</div>
                  <div className="col-span-4">Auto-Routing Effect</div>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 text-slate-300">
                  <div className="col-span-4 text-indigo-300 font-bold">Bug_ID / ID</div>
                  <div className="col-span-4 text-slate-400">BUG-1012</div>
                  <div className="col-span-4 text-slate-400">Unique identifier for task</div>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 text-slate-300">
                  <div className="col-span-4 text-indigo-300 font-bold">Description</div>
                  <div className="col-span-4 text-slate-400">Login button fails on Mobile</div>
                  <div className="col-span-4 text-slate-400">Validated min 3 chars</div>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 text-slate-300">
                  <div className="col-span-4 text-indigo-300 font-bold">Current_Stage</div>
                  <div className="col-span-4 text-slate-400">Design / Back-end / Unity</div>
                  <div className="col-span-4 text-emerald-400">Moves bug directly to Team Board</div>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 text-slate-300">
                  <div className="col-span-4 text-indigo-300 font-bold">Priority</div>
                  <div className="col-span-4 text-slate-400">Low / Medium / High / Critical</div>
                  <div className="col-span-4 text-slate-400">Sorts team board backlog</div>
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-2 text-slate-300">
                  <div className="col-span-4 text-indigo-300 font-bold">Design_Status</div>
                  <div className="col-span-4 text-slate-400">Completed</div>
                  <div className="col-span-4 text-indigo-300">Advances bug to Art stage</div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Validation automatically runs on every Google Sheet pull.</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSyncAndValidate}
              disabled={isLoading}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Validating...' : 'Sync & Validate Sheet Now'}</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
