import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  DatabaseBackup,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Layers,
  ExternalLink,
  Edit2,
  User,
  Calendar,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Table,
  Download,
  Upload,
  Lock,
  Unlock,
  Eye,
  Grid,
  Zap,
  Check,
  Maximize2,
  ListFilter,
  SlidersHorizontal,
  CheckSquare,
  UserPlus,
  Save,
} from 'lucide-react';
import { BugTask, GoogleSheetInfo, TeamStage, TeamStatus, GlobalStatus, CurrentStage } from '../types';
import { TEAMS, TEAM_COLORS, TEAM_ROSTERS_BY_KEY } from '../constants';
import {
  ItemTypeBadge,
  TypeOfTestBadge,
  DeviceBadge,
  TeamsToAddressChips,
  QAStatusBadges,
  DevTesterStatusBadges,
  ReporterBadge,
  EvidenceLinkButton,
} from './BugVisualBadges';
import { importTasksBulk } from '../services/api';


// High-performance buffered cell input component to prevent keystroke lag and frequent network requests
interface EditableCellInputProps {
  initialValue: string;
  placeholder?: string;
  onSave: (val: string) => void;
  className?: string;
}

const EditableCellInput: React.FC<EditableCellInputProps> = React.memo(({
  initialValue,
  placeholder,
  onSave,
  className,
}) => {
  const [val, setVal] = useState(initialValue || '');

  useEffect(() => {
    setVal(initialValue || '');
  }, [initialValue]);

  const handleBlur = () => {
    if (val !== (initialValue || '')) {
      onSave(val);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setVal(initialValue || '');
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <input
      type="text"
      value={val}
      placeholder={placeholder}
      onChange={(e) => setVal(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
});

export type SheetTabType =
  | 'MASTER'
  | 'ADMIN'
  | 'DESIGN'
  | 'ART'
  | 'UIUX'
  | 'BACKEND'
  | 'UNITY'
  | 'TESTING'
  | 'BUGS_ONLY'
  | 'FEATURES_ONLY';

interface SheetExplorerViewProps {
  tasks: BugTask[];
  sheetInfo: GoogleSheetInfo | null;
  isSyncing: boolean;
  onSync: () => void;
  onSelectTask: (task: BugTask) => void;
  onOpenSheetsModal: () => void;
  onSelectTeamRole: (team: TeamStage) => void;
  onUpdateTask?: (bugId: string, updateData: any) => Promise<void>;
  userRole?: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export const SheetExplorerView: React.FC<SheetExplorerViewProps> = ({
  tasks,
  sheetInfo,
  isSyncing,
  onSync,
  onSelectTask,
  onOpenSheetsModal,
  onSelectTeamRole,
  onUpdateTask,
  userRole,
  searchQuery = '',
  onSearchChange,
}) => {
  const [searchTerm, setSearchTerm] = useState(searchQuery);

  useEffect(() => {
    setSearchTerm(searchQuery);
  }, [searchQuery]);
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<'ALL' | TeamStage>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedItemType, setSelectedItemType] = useState<string>('ALL');
  const [selectedTypeOfTest, setSelectedTypeOfTest] = useState<string>('ALL');
  
  // Active Sheet Tab navigation (Team-wise sheets & Master sheet)
  const [activeSheetTab, setActiveSheetTab] = useState<SheetTabType>('MASTER');

  // Option to focus only on selected team's columns when viewing a team sheet tab
  const [onlyShowFocusedTeamCols, setOnlyShowFocusedTeamCols] = useState(true);

  // Helper to determine whether a department's 5 columns should be visible
  const shouldShowDept = (deptUpper: string) => {
    if (activeSheetTab === 'MASTER' || activeSheetTab === 'BUGS_ONLY' || activeSheetTab === 'FEATURES_ONLY') {
      return true;
    }
    if (!onlyShowFocusedTeamCols) {
      return true;
    }
    return activeSheetTab === deptUpper;
  };

  // Freeze Columns toggle
  const [isColumnFrozen, setIsColumnFrozen] = useState(true);

  // Ref for the sticky toolbar strip — used to calculate table top offset
  const stickyToolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = useState(90); // approx filter strip height

  useEffect(() => {
    const el = stickyToolbarRef.current;
    if (!el) return;
    const updateHeight = () => setToolbarHeight(el.getBoundingClientRect().height);
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto Save status banner
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Selected cell for Formula Bar
  const [selectedCell, setSelectedCell] = useState<{
    cellRef: string;
    value: string;
    rowNum: number;
    colName: string;
    task?: BugTask;
  }>({
    cellRef: 'B2',
    value: tasks[0]?.description || '=SELECT_ROW_CELL_TO_INSPECT',
    rowNum: 2,
    colName: 'Description',
    task: tasks[0],
  });

  // Direct Inline Cell Saver Helper
  const handleCellSave = async (bugId: string, updateData: any, logLabel?: string) => {
    if (!onUpdateTask) return;
    setSaveStatus(`Saving Bug #${bugId}...`);
    try {
      await onUpdateTask(bugId, updateData);
      setSaveStatus(`Saved ✓ ${logLabel || 'Cell updated successfully'}`);
      setTimeout(() => setSaveStatus(null), 2500);
    } catch (err: any) {
      setSaveStatus(`Error saving: ${err?.message || 'Update failed'}`);
      setTimeout(() => setSaveStatus(null), 3500);
    }
  };

  // Filter tasks based on search, team, status, classification, and active sheet tab
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const s = searchTerm.toLowerCase();
      const matchSearch =
        !s ||
        t.bugId.toLowerCase().includes(s) ||
        t.description.toLowerCase().includes(s) ||
        (t.reportedBy && t.reportedBy.toLowerCase().includes(s)) ||
        (t.typeOfTest && t.typeOfTest.toLowerCase().includes(s)) ||
        (t.device && t.device.toLowerCase().includes(s)) ||
        (t.gameVersion && t.gameVersion.toLowerCase().includes(s)) ||
        (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes(s)) ||
        (t.developerNote && t.developerNote.toLowerCase().includes(s)) ||
        (t.testerNote && t.testerNote.toLowerCase().includes(s)) ||
        t.admin?.assignedTo?.toLowerCase().includes(s) ||
        t.design?.assignedTo?.toLowerCase().includes(s) ||
        t.art?.assignedTo?.toLowerCase().includes(s) ||
        t.uiux?.assignedTo?.toLowerCase().includes(s) ||
        t.backend?.assignedTo?.toLowerCase().includes(s) ||
        t.unity?.assignedTo?.toLowerCase().includes(s) ||
        t.testing?.assignedTo?.toLowerCase().includes(s);

      const matchTeam =
        selectedTeamFilter === 'ALL' ||
        t.currentStage === selectedTeamFilter ||
        (t.teamsToAddress &&
          t.teamsToAddress
            .toLowerCase()
            .includes(
              selectedTeamFilter === 'Back-end'
                ? 'back'
                : selectedTeamFilter === 'UIUX'
                ? 'ui'
                : selectedTeamFilter.toLowerCase()
            ));

      const matchStatus = selectedStatus === 'ALL' || t.globalStatus === selectedStatus;

      const matchItemType =
        selectedItemType === 'ALL' ||
        (t.itemType && t.itemType.toLowerCase().includes(selectedItemType.toLowerCase()));

      const matchTypeOfTest =
        selectedTypeOfTest === 'ALL' ||
        (t.typeOfTest && t.typeOfTest.toLowerCase().includes(selectedTypeOfTest.toLowerCase()));

      // Tab specific filters for team sheets
      let matchTab = true;
      if (activeSheetTab === 'BUGS_ONLY') {
        matchTab = !t.itemType || t.itemType.toLowerCase().includes('bug');
      } else if (activeSheetTab === 'FEATURES_ONLY') {
        matchTab = !!(
          t.itemType &&
          (t.itemType.toLowerCase().includes('feature') ||
            t.itemType.toLowerCase().includes('design') ||
            t.itemType.toLowerCase().includes('improvement'))
        );
      } else if (activeSheetTab === 'UNITY') {
        matchTab =
          t.currentStage === 'Unity' ||
          !!t.unity?.assignedTo ||
          (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes('unity'));
      } else if (activeSheetTab === 'BACKEND') {
        matchTab =
          t.currentStage === 'Back-end' ||
          !!t.backend?.assignedTo ||
          (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes('back'));
      } else if (activeSheetTab === 'DESIGN') {
        matchTab =
          t.currentStage === 'Design' ||
          !!t.design?.assignedTo ||
          (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes('design'));
      } else if (activeSheetTab === 'ART') {
        matchTab =
          t.currentStage === 'Art' ||
          !!t.art?.assignedTo ||
          (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes('art'));
      } else if (activeSheetTab === 'UIUX') {
        matchTab =
          t.currentStage === 'UIUX' ||
          !!t.uiux?.assignedTo ||
          (t.teamsToAddress && t.teamsToAddress.toLowerCase().includes('ui'));
      } else if (activeSheetTab === 'TESTING') {
        matchTab =
          t.currentStage === 'Testing' ||
          !!t.testing?.assignedTo ||
          t.globalStatus === 'Review';
      } else if (activeSheetTab === 'ADMIN') {
        matchTab = true;
      }

      return (
        matchSearch &&
        matchTeam &&
        matchStatus &&
        matchItemType &&
        matchTypeOfTest &&
        matchTab
      );
    });
  }, [
    tasks,
    searchTerm,
    selectedTeamFilter,
    selectedStatus,
    selectedItemType,
    selectedTypeOfTest,
    activeSheetTab,
  ]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'ALL'>(25);

  // Reset page to 1 when filters or sheet tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTeamFilter, selectedStatus, selectedItemType, selectedTypeOfTest, activeSheetTab, pageSize]);

  const totalFilteredCount = filteredTasks.length;
  const totalPages = pageSize === 'ALL' ? 1 : Math.ceil(totalFilteredCount / (pageSize as number)) || 1;

  const paginatedTasks = useMemo(() => {
    if (pageSize === 'ALL') return filteredTasks;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredTasks.slice(start, start + (pageSize as number));
  }, [filteredTasks, currentPage, pageSize]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  const handleExportCSV = () => {
    const headers = [
      'Row_Index',
      'Bug_ID',
      'Classification',
      'Type_Of_Test',
      'Description',
      'Reported_By',
      'Reported_Date',
      'Global_Status',
      'Current_Stage',
      'Priority',
      'Device',
      'Game_Version',
      'Teams_To_Address',
      'Screenshot_URL',
      'Admin_Assigned_To',
      'Admin_Status',
      'Design_Assigned_To',
      'Design_Status',
      'Art_Assigned_To',
      'Art_Status',
      'UIUX_Assigned_To',
      'UIUX_Status',
      'Backend_Assigned_To',
      'Backend_Status',
      'Unity_Assigned_To',
      'Unity_Status',
      'Testing_Assigned_To',
      'Testing_Status',
    ].join(',');

    const rows = filteredTasks.map((t, idx) => {
      const rowNum = t.rowIndex || idx + 2;
      return [
        rowNum,
        `"${t.bugId}"`,
        `"${t.itemType || 'Bug'}"`,
        `"${t.typeOfTest || ''}"`,
        `"${t.description.replace(/"/g, '""')}"`,
        `"${t.reportedBy || ''}"`,
        `"${t.reportedDate}"`,
        `"${t.globalStatus}"`,
        `"${t.currentStage}"`,
        `"${t.priority || 'Medium'}"`,
        `"${t.device || ''}"`,
        `"${t.gameVersion || ''}"`,
        `"${t.teamsToAddress || ''}"`,
        `"${t.screenshotUrl || ''}"`,
        `"${t.admin?.assignedTo || ''}"`,
        `"${t.admin?.status || ''}"`,
        `"${t.design?.assignedTo || ''}"`,
        `"${t.design?.status || ''}"`,
        `"${t.art?.assignedTo || ''}"`,
        `"${t.art?.status || ''}"`,
        `"${t.uiux?.assignedTo || ''}"`,
        `"${t.uiux?.status || ''}"`,
        `"${t.backend?.assignedTo || ''}"`,
        `"${t.backend?.status || ''}"`,
        `"${t.unity?.assignedTo || ''}"`,
        `"${t.unity?.status || ''}"`,
        `"${t.testing?.assignedTo || ''}"`,
        `"${t.testing?.status || ''}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `google_sheet_${activeSheetTab.toLowerCase()}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(tasks, null, 2));
    const link = document.createElement('a');
    link.setAttribute('href', dataStr);
    link.setAttribute('download', `database_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const text = await file.text();
      let imported: Partial<BugTask>[] = [];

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

      if (imported.length === 0) {
        throw new Error('No valid tasks found in file.');
      }

      const res = await importTasksBulk(imported);
      alert(`✅ Successfully imported & restored ${res.count} tasks into the Master Database!`);
      if (onSync) onSync();
    } catch (err: any) {
      alert(`❌ Import Failed: ${err.message || 'Invalid file format'}`);
    } finally {
      setIsImporting(false);
      if (e.target) e.target.value = '';
    }
  };

  // Helper function to render inline team department cells
  const renderTeamSectionCells = (
    t: BugTask,
    deptKey: 'admin' | 'design' | 'art' | 'uiux' | 'backend' | 'unity' | 'testing',
    deptTitle: string,
    colorClasses: { bgHeader: string; borderCol: string; textCol: string; ringCol: string }
  ) => {
    const data = t[deptKey] || { assignedTo: '', assignedDate: '', status: 'Pending' as TeamStatus, notes: '', expectedCompletionDate: '' };
    const isHighlightedTab =
      activeSheetTab === deptKey.toUpperCase() ||
      (activeSheetTab === 'MASTER');

    // Get exact members for this specific team (e.g. Back-end members for back-end, Unity members for Unity)
    const teamMembers = TEAM_ROSTERS_BY_KEY[deptKey] || [];

    return (
      <>
        {/* Assigned To Cell - Team-Specific Dropdown */}
        <td className={`p-1.5 border-r ${colorClasses.borderCol} ${isHighlightedTab ? 'bg-amber-50/20 font-medium' : ''}`}>
          <select
            value={data.assignedTo || ''}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__custom__') {
                const customName = prompt(`Enter custom assignee name for ${deptTitle}:`);
                if (customName && customName.trim()) {
                  handleCellSave(
                    t.bugId,
                    { [deptKey]: { ...data, assignedTo: customName.trim() } },
                    `${deptTitle} assignee updated to "${customName.trim()}"`
                  );
                }
              } else {
                handleCellSave(
                  t.bugId,
                  { [deptKey]: { ...data, assignedTo: val } },
                  `${deptTitle} assignee updated to "${val || 'Unassigned'}"`
                );
              }
            }}
            className={`w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-1 py-0.5 text-xs focus:outline-none transition-colors cursor-pointer font-medium ${
              data.assignedTo ? 'text-slate-900 font-semibold' : 'text-slate-400 italic'
            }`}
          >
            <option value="">-- Unassigned --</option>
            {teamMembers.map((member) => (
              <option key={member} value={member}>
                👤 {member}
              </option>
            ))}
            {data.assignedTo && !teamMembers.includes(data.assignedTo) && (
              <option value={data.assignedTo}>
                👤 {data.assignedTo} (Current)
              </option>
            )}
            <option value="__custom__">➕ Custom Member...</option>
          </select>
        </td>

        {/* Start / Assigned Date Cell */}
        <td className={`p-1.5 border-r ${colorClasses.borderCol} font-mono text-[10px] text-slate-500`}>
          {data.assignedDate || '-'}
        </td>

        {/* Expected Completion Date Cell */}
        <td className={`p-1.5 border-r ${colorClasses.borderCol}`}>
          <EditableCellInput
            initialValue={data.expectedCompletionDate || ''}
            placeholder="YYYY-MM-DD"
            onSave={(val) => {
              handleCellSave(
                t.bugId,
                { [deptKey]: { ...data, expectedCompletionDate: val } },
                `${deptTitle} expected date set to "${val}"`
              );
            }}
            className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-1 py-0.5 font-mono text-[10px] text-slate-700 focus:outline-none"
          />
        </td>

        {/* Status Dropdown Cell */}
        <td className={`p-1.5 border-r ${colorClasses.borderCol}`}>
          <select
            value={data.status || 'Pending'}
            onChange={(e) => {
              const val = e.target.value as TeamStatus;
              handleCellSave(t.bugId, {
                [deptKey]: { ...data, status: val },
              }, `${deptTitle} status changed to "${val}"`);
            }}
            className={`w-full font-bold text-[10px] uppercase rounded px-1.5 py-0.5 border cursor-pointer focus:outline-none ${
              data.status === 'Completed'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : data.status === 'In Progress'
                ? 'bg-amber-100 text-amber-800 border-amber-300'
                : data.status === 'Review'
                ? 'bg-purple-100 text-purple-800 border-purple-300'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <option value="Pending">Pending</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Review">Review</option>
            <option value="Completed">Completed</option>
          </select>
        </td>

        {/* Notes Cell */}
        <td className={`p-1.5 border-r ${colorClasses.borderCol}`}>
          <EditableCellInput
            initialValue={data.notes || ''}
            placeholder="Add notes..."
            onSave={(val) => {
              handleCellSave(
                t.bugId,
                { [deptKey]: { ...data, notes: val } },
                `${deptTitle} notes updated`
              );
            }}
            className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-1 py-0.5 text-[11px] text-slate-700 focus:outline-none truncate"
          />
        </td>
      </>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-var(--header-height,112px)-1rem)] overflow-hidden gap-2">

      {/* 1. GOOGLE SHEETS BRANDED TOP RIBBON (shrink-0) */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden shrink-0">
        
        {/* Green Google Sheets Header Bar */}
        <div className="bg-[#0F9D58] text-white px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-white text-[#0F9D58] p-1.5 rounded shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-base tracking-tight text-white">
                  {sheetInfo?.name || 'Google Sheets Master Database & Live Editor'}
                </h1>
                <span className="bg-emerald-800/80 text-emerald-100 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-600/50 uppercase tracking-wider">
                  Spreadsheet & Direct Inline Editor
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 flex items-center gap-2">
                <span>Spreadsheet ID: {sheetInfo?.id || 'Connected-Google-Sheet-36-Cols'}</span>
                <span>&bull;</span>
                <span>{filteredTasks.length} Rows Synced</span>
                <span>&bull;</span>
                <span className="text-amber-200 font-semibold">Direct Cell Editing Enabled</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {saveStatus && (
              <div className="bg-slate-900/90 text-amber-300 font-mono text-xs px-3 py-1 rounded border border-amber-400/40 animate-pulse flex items-center gap-1.5">
                <Save className="h-3.5 w-3.5" />
                <span>{saveStatus}</span>
              </div>
            )}

            {sheetInfo?.url && (
              <a
                href={sheetInfo.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded transition-colors border border-emerald-600 shadow-2xs"
              >
                <span>Open in Drive</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <button
              onClick={onSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold px-3.5 py-1.5 rounded transition-all shadow-md disabled:opacity-50 ring-2 ring-amber-300/50 cursor-pointer"
              title="Sync all spreadsheet visual rows into the Master Database Table"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing DB...' : 'Sync to Sheet'}</span>
            </button>

            <button
              onClick={onOpenSheetsModal}
              className="inline-flex items-center gap-1.5 bg-emerald-950 hover:bg-black text-emerald-100 text-xs font-semibold px-3 py-1.5 rounded transition-colors border border-emerald-700 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Sheet Settings</span>
            </button>
          </div>
        </div>

        {/* Google Sheets Menu Bar & Tool Strip */}
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          {/* Quick Team Sheet Focus Jump */}
          <div className="flex items-center space-x-1 text-xs font-semibold overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">Team Sheets:</span>
            
            <button
              onClick={() => setActiveSheetTab('MASTER')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'MASTER' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              📊 Master Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('DESIGN')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'DESIGN' ? 'bg-purple-600 text-white font-bold' : 'bg-purple-100 text-purple-800 hover:bg-purple-200'
              }`}
            >
              🎨 Design Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('ART')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'ART' ? 'bg-amber-600 text-white font-bold' : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
              }`}
            >
              🖌️ Art Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('UIUX')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'UIUX' ? 'bg-teal-600 text-white font-bold' : 'bg-teal-100 text-teal-800 hover:bg-teal-200'
              }`}
            >
              📱 UI/UX Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('BACKEND')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'BACKEND' ? 'bg-indigo-600 text-white font-bold' : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
              }`}
            >
              ⚙️ Back-end Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('UNITY')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'UNITY' ? 'bg-slate-700 text-white font-bold' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              🎮 Unity Sheet
            </button>
            <button
              onClick={() => setActiveSheetTab('TESTING')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'TESTING' ? 'bg-rose-600 text-white font-bold' : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
              }`}
            >
              🧪 Testing / QA
            </button>
            <button
              onClick={() => setActiveSheetTab('ADMIN')}
              className={`px-2.5 py-0.5 rounded text-[11px] transition-colors ${
                activeSheetTab === 'ADMIN' ? 'bg-rose-800 text-white font-bold' : 'bg-rose-100 text-rose-900 hover:bg-rose-200'
              }`}
            >
              👑 Admin Sheet
            </button>
          </div>

          {/* Quick Toolbar Actions */}
          <div className="flex items-center space-x-2">
            {/* Team Columns Focus Toggle */}
            {activeSheetTab !== 'MASTER' && activeSheetTab !== 'BUGS_ONLY' && activeSheetTab !== 'FEATURES_ONLY' && (
              <button
                onClick={() => setOnlyShowFocusedTeamCols(!onlyShowFocusedTeamCols)}
                className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                  onlyShowFocusedTeamCols
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                    : 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                }`}
                title={onlyShowFocusedTeamCols ? `Showing only ${activeSheetTab} team columns + core columns. Click to show all 36 columns.` : "Showing all 36 columns for all teams. Click to isolate this team's columns."}
              >
                <Eye className="h-3 w-3" />
                <span>{onlyShowFocusedTeamCols ? `Focused: ${activeSheetTab} Cols Only` : 'Showing All 36 Team Cols'}</span>
              </button>
            )}

            <button
              onClick={() => setIsColumnFrozen(!isColumnFrozen)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border transition-colors ${
                isColumnFrozen
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
              title="Toggle Column Freezing for Row #, Bug_ID & Description"
            >
              {isColumnFrozen ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              <span>{isColumnFrozen ? 'Columns Frozen' : 'Unfreeze'}</span>
            </button>

            {/* Import & Export Backup Actions */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportFile}
              accept=".csv,.json"
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold px-2.5 py-0.5 rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              title="Import or restore database tasks from a CSV or JSON backup file"
            >
              <Upload className="h-3 w-3" />
              <span>{isImporting ? 'Importing...' : 'Import Data (CSV/JSON)'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
              title="Export current table data as Google Sheet CSV"
            >
              <Download className="h-3 w-3" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1 bg-slate-900 hover:bg-black text-slate-200 text-[11px] font-semibold px-2.5 py-0.5 rounded shadow-2xs transition-colors cursor-pointer border border-slate-700"
              title="Download 100% complete database snapshot JSON file"
            >
              <DatabaseBackup className="h-3 w-3 text-indigo-400" />
              <span>Backup JSON</span>
            </button>
          </div>
        </div>

        {/* Focused Sheet Tab Notice Banner */}
        {activeSheetTab !== 'MASTER' && activeSheetTab !== 'BUGS_ONLY' && activeSheetTab !== 'FEATURES_ONLY' && (
          <div className="bg-indigo-900 text-indigo-100 px-3 py-1.5 border-b border-indigo-800 flex items-center justify-between text-xs font-medium">
            <div className="flex items-center gap-2">
              <span className="bg-indigo-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">
                {activeSheetTab} Sheet View
              </span>
              <span className="text-[11px]">
                {onlyShowFocusedTeamCols
                  ? `Showing Core Bug Details + ${activeSheetTab} Team Columns only. Columns for other 6 teams are hidden for maximum clarity.`
                  : `Showing all 36 spreadsheet columns across all teams.`}
              </span>
            </div>
            <button
              onClick={() => setOnlyShowFocusedTeamCols(!onlyShowFocusedTeamCols)}
              className="text-[10px] underline hover:text-white font-bold text-indigo-200 cursor-pointer"
            >
              {onlyShowFocusedTeamCols ? 'Show All Team Columns' : 'Hide Other Team Columns'}
            </button>
          </div>
        )}

        {/* Formula Bar (fx) */}
        <div className="bg-white px-3 py-1.5 border-b border-slate-200 flex items-center space-x-2 text-xs">
          <div className="font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px] min-w-[50px] text-center">
            {selectedCell.cellRef}
          </div>
          <div className="font-serif italic font-bold text-indigo-600 select-none px-1">
            fx
          </div>
          <div className="h-4 w-px bg-slate-200"></div>
          <div className="flex-1 font-mono text-slate-800 text-[11px] truncate bg-slate-50 border border-slate-100 px-2.5 py-1 rounded">
            {selectedCell.value}
          </div>
          {selectedCell.task && (
            <button
              onClick={() => onSelectTask(selectedCell.task!)}
              className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 cursor-pointer"
            >
              <Edit2 className="h-3 w-3" />
              <span>Full Modal View (#{selectedCell.task.bugId})</span>
            </button>
          )}
        </div>

        {/* Single Horizontal Search & Multi-Filter Control Bar */}
        <div ref={stickyToolbarRef} className="bg-slate-50/95 backdrop-blur-md px-3 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 sticky top-[var(--header-height,112px)] z-30 shadow-2xs">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-indigo-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search data, assignees, notes, #IDs..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (onSearchChange) onSearchChange(e.target.value);
              }}
              className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-14 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 font-medium transition-all shadow-2xs"
            />
            {searchTerm && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  if (onSearchChange) onSearchChange('');
                }}
                className="absolute right-1.5 top-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-200/80 hover:bg-slate-300 transition-colors"
              >
                Clear
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Filter className="h-3.5 w-3.5 text-indigo-500 shrink-0" />

            {/* Classification Filter */}
            <select
              value={selectedItemType}
              onChange={(e) => setSelectedItemType(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Classifications</option>
              <option value="Bug">Bugs</option>
              <option value="Feature">Features to be added</option>
              <option value="Design">Design Changes</option>
              <option value="Improvement">Improvements</option>
              <option value="Not bug">How it works / Not Bug</option>
            </select>

            {/* Test Category Filter */}
            <select
              value={selectedTypeOfTest}
              onChange={(e) => setSelectedTypeOfTest(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Test Categories</option>
              <option value="Buildings">Buildings</option>
              <option value="UI">UI / UX</option>
              <option value="Combat">Combat</option>
              <option value="Economy">Economy / Gold</option>
              <option value="Sound">Sound / Audio</option>
            </select>

            {/* Stage Filter */}
            <select
              value={selectedTeamFilter}
              onChange={(e) => setSelectedTeamFilter(e.target.value as any)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Pipeline Stages</option>
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t} Team
                </option>
              ))}
            </select>

            {/* Global Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Review">Review</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {/* Row Count Badge */}
          <div className="text-xs text-slate-500 font-medium shrink-0">
            <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-md font-mono text-[11px] text-slate-700 font-bold shadow-2xs">
              Showing {filteredTasks.length} / {tasks.length} rows
            </span>
          </div>
        </div>{/* end filter strip */}
      </div>{/* end top ribbon card */}

      {/* 2. AUTHENTIC GOOGLE SPREADSHEET MATRIX TABLE WITH DIRECT INLINE EDITING (flex-1) */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm flex-1 flex flex-col min-h-0 overflow-hidden relative z-0 isolate">

        <div className="flex-1 overflow-x-auto overflow-y-auto relative min-h-0">
          <table className="w-full text-left text-xs border-collapse">
            
            {/* ROW 1: GOOGLE SHEETS COLUMN LETTERS (A, B, C, D, E...) */}
            <thead className="sticky top-0 z-40 bg-slate-200 text-slate-600 text-[10px] font-mono font-bold select-none border-b border-slate-300">
              <tr>
                <th className={`p-1 text-center border-r border-slate-300 bg-slate-300 min-w-[50px] ${isColumnFrozen ? 'sticky left-0 z-40' : ''}`}>
                  
                </th>
                <th className={`p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[85px] ${isColumnFrozen ? 'sticky left-[50px] z-40' : ''}`}>
                  A
                </th>
                <th className={`p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[120px] ${isColumnFrozen ? 'sticky left-[135px] z-40' : ''}`}>
                  B
                </th>
                <th className={`p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[120px] ${isColumnFrozen ? 'sticky left-[255px] z-40 shadow-r' : ''}`}>
                  C
                </th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[220px]">D</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[130px]">E</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[110px]">F</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[100px]">G</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[110px]">H</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[130px]">I</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[100px]">J</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[110px]">K</th>
                <th className="p-1 text-center border-r border-slate-300 bg-slate-200 min-w-[120px]">L</th>

                {/* Admin Columns M-Q */}
                {shouldShowDept('ADMIN') && (
                  <>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[120px]">M</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[100px]">N</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[110px]">O</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[110px]">P</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[140px]">Q</th>
                  </>
                )}

                {/* Design Columns R-V */}
                {shouldShowDept('DESIGN') && (
                  <>
                    <th className="p-1 text-center border-r border-purple-300 bg-purple-200 text-purple-900 min-w-[120px]">R</th>
                    <th className="p-1 text-center border-r border-purple-300 bg-purple-200 text-purple-900 min-w-[100px]">S</th>
                    <th className="p-1 text-center border-r border-purple-300 bg-purple-200 text-purple-900 min-w-[110px]">T</th>
                    <th className="p-1 text-center border-r border-purple-300 bg-purple-200 text-purple-900 min-w-[110px]">U</th>
                    <th className="p-1 text-center border-r border-purple-300 bg-purple-200 text-purple-900 min-w-[140px]">V</th>
                  </>
                )}

                {/* Art Columns W-AA */}
                {shouldShowDept('ART') && (
                  <>
                    <th className="p-1 text-center border-r border-amber-300 bg-amber-200 text-amber-900 min-w-[120px]">W</th>
                    <th className="p-1 text-center border-r border-amber-300 bg-amber-200 text-amber-900 min-w-[100px]">X</th>
                    <th className="p-1 text-center border-r border-amber-300 bg-amber-200 text-amber-900 min-w-[110px]">Y</th>
                    <th className="p-1 text-center border-r border-amber-300 bg-amber-200 text-amber-900 min-w-[110px]">Z</th>
                    <th className="p-1 text-center border-r border-amber-300 bg-amber-200 text-amber-900 min-w-[140px]">AA</th>
                  </>
                )}

                {/* UIUX Columns AB-AF */}
                {shouldShowDept('UIUX') && (
                  <>
                    <th className="p-1 text-center border-r border-teal-300 bg-teal-200 text-teal-900 min-w-[120px]">AB</th>
                    <th className="p-1 text-center border-r border-teal-300 bg-teal-200 text-teal-900 min-w-[100px]">AC</th>
                    <th className="p-1 text-center border-r border-teal-300 bg-teal-200 text-teal-900 min-w-[110px]">AD</th>
                    <th className="p-1 text-center border-r border-teal-300 bg-teal-200 text-teal-900 min-w-[110px]">AE</th>
                    <th className="p-1 text-center border-r border-teal-300 bg-teal-200 text-teal-900 min-w-[140px]">AF</th>
                  </>
                )}

                {/* Backend Columns AG-AK */}
                {shouldShowDept('BACKEND') && (
                  <>
                    <th className="p-1 text-center border-r border-indigo-300 bg-indigo-200 text-indigo-900 min-w-[120px]">AG</th>
                    <th className="p-1 text-center border-r border-indigo-300 bg-indigo-200 text-indigo-900 min-w-[100px]">AH</th>
                    <th className="p-1 text-center border-r border-indigo-300 bg-indigo-200 text-indigo-900 min-w-[110px]">AI</th>
                    <th className="p-1 text-center border-r border-indigo-300 bg-indigo-200 text-indigo-900 min-w-[110px]">AJ</th>
                    <th className="p-1 text-center border-r border-indigo-300 bg-indigo-200 text-indigo-900 min-w-[140px]">AK</th>
                  </>
                )}

                {/* Unity Columns AL-AP */}
                {shouldShowDept('UNITY') && (
                  <>
                    <th className="p-1 text-center border-r border-slate-300 bg-slate-300 text-slate-900 min-w-[120px]">AL</th>
                    <th className="p-1 text-center border-r border-slate-300 bg-slate-300 text-slate-900 min-w-[100px]">AM</th>
                    <th className="p-1 text-center border-r border-slate-300 bg-slate-300 text-slate-900 min-w-[110px]">AN</th>
                    <th className="p-1 text-center border-r border-slate-300 bg-slate-300 text-slate-900 min-w-[110px]">AO</th>
                    <th className="p-1 text-center border-r border-slate-300 bg-slate-300 text-slate-900 min-w-[140px]">AP</th>
                  </>
                )}

                {/* Testing Columns AQ-AU */}
                {shouldShowDept('TESTING') && (
                  <>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[120px]">AQ</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[100px]">AR</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[110px]">AS</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[110px]">AT</th>
                    <th className="p-1 text-center border-r border-rose-300 bg-rose-200 text-rose-900 min-w-[140px]">AU</th>
                  </>
                )}

                <th className="p-1 text-center border-slate-300 bg-slate-200 min-w-[70px]">AV</th>
              </tr>

              {/* ROW 2: GOOGLE SHEETS ACTUAL COLUMN HEADERS */}
              <tr className="bg-slate-900 text-slate-100 text-[10px] font-bold uppercase tracking-wider">
                <th className={`p-2 border-b border-r border-slate-800 bg-slate-900 text-center ${isColumnFrozen ? 'sticky left-0 z-40' : ''}`}>
                  #
                </th>
                <th className={`p-2 border-b border-r border-slate-800 bg-slate-900 ${isColumnFrozen ? 'sticky left-[50px] z-40' : ''}`}>
                  Bug_ID
                </th>
                <th className={`p-2 border-b border-r border-slate-800 bg-slate-900 ${isColumnFrozen ? 'sticky left-[135px] z-40' : ''}`}>
                  Item_Type
                </th>
                <th className={`p-2 border-b border-r border-slate-800 bg-slate-900 ${isColumnFrozen ? 'sticky left-[255px] z-40 shadow-r' : ''}`}>
                  Test_Category
                </th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Description</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Teams_To_Address</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Reported_By</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Reported_Date</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900 text-amber-300">Global_Status ✏️</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900 text-amber-300">Current_Stage ✏️</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900 text-amber-300">Priority ✏️</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Device</th>
                <th className="p-2 border-b border-r border-slate-800 bg-slate-900">Proof_Link</th>

                {/* Admin Columns */}
                {shouldShowDept('ADMIN') && (
                  <>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Admin_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Admin_Date</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Admin_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Admin_Status ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Admin_Notes ✏️</th>
                  </>
                )}

                {/* Design Columns */}
                {shouldShowDept('DESIGN') && (
                  <>
                    <th className="p-2 border-b border-r border-purple-900 bg-purple-950 text-purple-200">Design_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-purple-900 bg-purple-950 text-purple-200">Design_Date</th>
                    <th className="p-2 border-b border-r border-purple-900 bg-purple-950 text-purple-200">Design_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-purple-900 bg-purple-950 text-purple-200">Design_Status ✏️</th>
                    <th className="p-2 border-b border-r border-purple-900 bg-purple-950 text-purple-200">Design_Notes ✏️</th>
                  </>
                )}

                {/* Art Columns */}
                {shouldShowDept('ART') && (
                  <>
                    <th className="p-2 border-b border-r border-amber-900 bg-orange-950 text-orange-200">Art_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-amber-900 bg-orange-950 text-orange-200">Art_Date</th>
                    <th className="p-2 border-b border-r border-amber-900 bg-orange-950 text-orange-200">Art_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-amber-900 bg-orange-950 text-orange-200">Art_Status ✏️</th>
                    <th className="p-2 border-b border-r border-amber-900 bg-orange-950 text-orange-200">Art_Notes ✏️</th>
                  </>
                )}

                {/* UIUX Columns */}
                {shouldShowDept('UIUX') && (
                  <>
                    <th className="p-2 border-b border-r border-teal-900 bg-teal-950 text-teal-200">UIUX_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-teal-900 bg-teal-950 text-teal-200">UIUX_Date</th>
                    <th className="p-2 border-b border-r border-teal-900 bg-teal-950 text-teal-200">UIUX_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-teal-900 bg-teal-950 text-teal-200">UIUX_Status ✏️</th>
                    <th className="p-2 border-b border-r border-teal-900 bg-teal-950 text-teal-200">UIUX_Notes ✏️</th>
                  </>
                )}

                {/* Backend Columns */}
                {shouldShowDept('BACKEND') && (
                  <>
                    <th className="p-2 border-b border-r border-indigo-900 bg-indigo-950 text-indigo-200">Backend_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-indigo-900 bg-indigo-950 text-indigo-200">Backend_Date</th>
                    <th className="p-2 border-b border-r border-indigo-900 bg-indigo-950 text-indigo-200">Backend_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-indigo-900 bg-indigo-950 text-indigo-200">Backend_Status ✏️</th>
                    <th className="p-2 border-b border-r border-indigo-900 bg-indigo-950 text-indigo-200">Backend_Notes ✏️</th>
                  </>
                )}

                {/* Unity Columns */}
                {shouldShowDept('UNITY') && (
                  <>
                    <th className="p-2 border-b border-r border-slate-800 bg-slate-800 text-slate-200">Unity_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-slate-800 bg-slate-800 text-slate-200">Unity_Date</th>
                    <th className="p-2 border-b border-r border-slate-800 bg-slate-800 text-slate-200">Unity_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-slate-800 bg-slate-800 text-slate-200">Unity_Status ✏️</th>
                    <th className="p-2 border-b border-r border-slate-800 bg-slate-800 text-slate-200">Unity_Notes ✏️</th>
                  </>
                )}

                {/* Testing Columns */}
                {shouldShowDept('TESTING') && (
                  <>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Tester_Assigned ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Testing_Date</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Testing_Exp_Date ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Testing_Status ✏️</th>
                    <th className="p-2 border-b border-r border-rose-900 bg-rose-950 text-rose-200">Testing_Notes ✏️</th>
                  </>
                )}

                <th className="p-2 border-b border-slate-800 bg-slate-900 text-center">Action</th>
              </tr>
            </thead>

            {/* SPREADSHEET ROWS */}
            <tbody className="divide-y divide-slate-200 bg-white">
              {paginatedTasks.length === 0 ? (
                <tr>
                  <td colSpan={14 + (['ADMIN', 'DESIGN', 'ART', 'UIUX', 'BACKEND', 'UNITY', 'TESTING'].filter(shouldShowDept).length * 5)} className="p-12 text-center text-slate-500 italic">
                    No spreadsheet data matches your search query or active filter tab.
                  </td>
                </tr>
              ) : (
                paginatedTasks.map((t, idx) => {
                  const rowNum = t.rowIndex || ((currentPage - 1) * (pageSize === 'ALL' ? 0 : (pageSize as number))) + idx + 2;
                  const isSelected = selectedCell.task?.bugId === t.bugId;

                  return (
                    <tr
                      key={`${t.bugId || 'row'}-${idx}`}
                      onClick={() => {
                        setSelectedCell({
                          cellRef: `B${rowNum}`,
                          value: t.description,
                          rowNum,
                          colName: 'Description',
                          task: t,
                        });
                      }}
                      className={`transition-colors ${
                        isSelected ? 'bg-indigo-50/80 ring-1 ring-indigo-500' : 'hover:bg-indigo-50/30'
                      }`}
                    >
                      {/* Row Index Number */}
                      <td
                        className={`p-2 border-r border-slate-200 font-mono text-center font-bold text-[11px] text-slate-400 select-none bg-slate-100/80 ${
                          isColumnFrozen ? 'sticky left-0 z-10' : ''
                        }`}
                      >
                        {rowNum}
                      </td>

                      {/* Bug_ID (Col A) */}
                      <td
                        className={`p-2 border-r border-slate-200 font-mono font-bold text-indigo-700 whitespace-nowrap bg-white ${
                          isColumnFrozen ? 'sticky left-[50px] z-10' : ''
                        }`}
                      >
                        #{t.bugId}
                      </td>

                      {/* Item_Type / Classification (Col B) - Editable */}
                      <td
                        className={`p-1.5 border-r border-slate-200 whitespace-nowrap bg-white ${
                          isColumnFrozen ? 'sticky left-[135px] z-10' : ''
                        }`}
                      >
                        <select
                          value={t.itemType || 'Bug'}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleCellSave(t.bugId, { itemType: val }, `Classification set to "${val}"`);
                          }}
                          className="bg-transparent hover:bg-slate-50 border border-transparent hover:border-slate-300 rounded text-xs font-medium cursor-pointer focus:outline-none"
                        >
                          <option value="Bug">Bug</option>
                          <option value="Feature">Feature</option>
                          <option value="Design">Design Change</option>
                          <option value="Improvement">Improvement</option>
                          <option value="Not bug">How it works / Not Bug</option>
                        </select>
                      </td>

                      {/* Test_Category (Col C) - Editable */}
                      <td
                        className={`p-1.5 border-r border-slate-200 whitespace-nowrap bg-white ${
                          isColumnFrozen ? 'sticky left-[255px] z-10 shadow-r' : ''
                        }`}
                      >
                        <select
                          value={t.typeOfTest || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleCellSave(t.bugId, { typeOfTest: val }, `Category set to "${val}"`);
                          }}
                          className={`bg-transparent hover:bg-slate-50 border border-transparent hover:border-slate-300 rounded text-xs cursor-pointer focus:outline-none ${
                            t.typeOfTest ? 'text-slate-900 font-semibold' : 'text-slate-400 italic'
                          }`}
                        >
                          <option value="">-- Uncategorized --</option>
                          <option value="Buildings">Buildings</option>
                          <option value="UI">UI / UX</option>
                          <option value="Combat">Combat</option>
                          <option value="Economy">Economy</option>
                          <option value="Sound">Sound</option>
                          <option value="Graphics">Graphics</option>
                          <option value="Network">Network</option>
                          <option value="Performance">Performance</option>
                          <option value="General">General</option>
                          {t.typeOfTest &&
                            !['Buildings', 'UI', 'Combat', 'Economy', 'Sound', 'Graphics', 'Network', 'Performance', 'General'].includes(
                              t.typeOfTest
                            ) && <option value={t.typeOfTest}>{t.typeOfTest}</option>}
                        </select>
                      </td>

                      {/* Description (Col D) - Editable */}
                      <td className="p-1.5 border-r border-slate-200 min-w-[220px]">
                        <EditableCellInput
                          initialValue={t.description}
                          onSave={(val) => {
                            handleCellSave(t.bugId, { description: val }, 'Description updated');
                          }}
                          className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-1.5 py-0.5 text-xs font-medium text-slate-900 focus:outline-none"
                        />
                      </td>

                      {/* Teams_To_Address (Col E) - Editable */}
                      <td className="p-1.5 border-r border-slate-200">
                        <EditableCellInput
                          initialValue={t.teamsToAddress || ''}
                          placeholder="e.g. Unity, Back-end"
                          onSave={(val) => {
                            handleCellSave(t.bugId, { teamsToAddress: val }, `Teams to address updated to "${val}"`);
                          }}
                          className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-indigo-500 rounded px-1.5 py-0.5 text-xs text-slate-700 focus:outline-none"
                        />
                      </td>

                      {/* Reported_By (Col F) */}
                      <td className="p-2 border-r border-slate-200 whitespace-nowrap">
                        <ReporterBadge reportedBy={t.reportedBy} size="sm" />
                      </td>

                      {/* Reported_Date (Col G) */}
                      <td className="p-2 border-r border-slate-200 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {t.reportedDate}
                      </td>

                      {/* Global_Status (Col H) - Editable Direct Dropdown */}
                      <td className="p-1.5 border-r border-slate-200 whitespace-nowrap">
                        <select
                          value={t.globalStatus || 'Open'}
                          onChange={(e) => {
                            const val = e.target.value as GlobalStatus;
                            handleCellSave(t.bugId, { globalStatus: val }, `Global status changed to "${val}"`);
                          }}
                          className={`font-bold text-[10px] uppercase rounded px-2 py-0.5 border cursor-pointer focus:outline-none ${
                            t.globalStatus === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : t.globalStatus === 'Review'
                              ? 'bg-purple-100 text-purple-800 border-purple-300'
                              : t.globalStatus === 'In Progress'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-sky-100 text-sky-800 border-sky-300'
                          }`}
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Review">Review</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>

                      {/* Current_Stage (Col I) - Editable Direct Dropdown */}
                      <td className="p-1.5 border-r border-slate-200 whitespace-nowrap">
                        <select
                          value={t.currentStage || 'Unity'}
                          onChange={(e) => {
                            const val = e.target.value as CurrentStage;
                            handleCellSave(t.bugId, { currentStage: val }, `Pipeline stage changed to "${val}"`);
                          }}
                          className="font-bold text-[10px] uppercase rounded px-2 py-0.5 border border-slate-300 bg-slate-50 text-slate-800 cursor-pointer focus:outline-none"
                        >
                          {TEAMS.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                          <option value="Ready for Release">Ready for Release</option>
                        </select>
                      </td>

                      {/* Priority (Col J) - Editable Direct Dropdown */}
                      <td className="p-1.5 border-r border-slate-200 whitespace-nowrap">
                        <select
                          value={t.priority || 'Medium'}
                          onChange={(e) => {
                            const val = e.target.value as any;
                            handleCellSave(t.bugId, { priority: val }, `Priority set to "${val}"`);
                          }}
                          className={`font-bold text-[10px] uppercase rounded px-1.5 py-0.5 border cursor-pointer focus:outline-none ${
                            t.priority === 'Critical'
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : t.priority === 'High'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : t.priority === 'Low'
                              ? 'bg-slate-100 text-slate-700 border-slate-300'
                              : 'bg-sky-100 text-sky-800 border-sky-300'
                          }`}
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                          <option value="Critical">Critical</option>
                        </select>
                      </td>

                      {/* Device (Col K) */}
                      <td className="p-2 border-r border-slate-200 whitespace-nowrap">
                        <DeviceBadge device={t.device} size="sm" />
                      </td>

                      {/* Proof_Link (Col L) */}
                      <td className="p-2 border-r border-slate-200 whitespace-nowrap">
                        <EvidenceLinkButton url={t.screenshotUrl} />
                      </td>

                      {/* ADMIN TEAM COLUMNS (M-Q) */}
                      {shouldShowDept('ADMIN') && renderTeamSectionCells(t, 'admin', 'Admin', {
                        bgHeader: 'bg-rose-950',
                        borderCol: 'border-rose-100 bg-rose-50/10',
                        textCol: 'text-rose-900',
                        ringCol: 'ring-rose-400',
                      })}

                      {/* DESIGN TEAM COLUMNS (R-V) */}
                      {shouldShowDept('DESIGN') && renderTeamSectionCells(t, 'design', 'Design', {
                        bgHeader: 'bg-purple-950',
                        borderCol: 'border-purple-100 bg-purple-50/10',
                        textCol: 'text-purple-900',
                        ringCol: 'ring-purple-400',
                      })}

                      {/* ART TEAM COLUMNS (W-AA) */}
                      {shouldShowDept('ART') && renderTeamSectionCells(t, 'art', 'Art', {
                        bgHeader: 'bg-amber-950',
                        borderCol: 'border-amber-100 bg-amber-50/10',
                        textCol: 'text-amber-900',
                        ringCol: 'ring-amber-400',
                      })}

                      {/* UIUX TEAM COLUMNS (AB-AF) */}
                      {shouldShowDept('UIUX') && renderTeamSectionCells(t, 'uiux', 'UI/UX', {
                        bgHeader: 'bg-teal-950',
                        borderCol: 'border-teal-100 bg-teal-50/10',
                        textCol: 'text-teal-900',
                        ringCol: 'ring-teal-400',
                      })}

                      {/* BACKEND TEAM COLUMNS (AG-AK) */}
                      {shouldShowDept('BACKEND') && renderTeamSectionCells(t, 'backend', 'Back-end', {
                        bgHeader: 'bg-indigo-950',
                        borderCol: 'border-indigo-100 bg-indigo-50/10',
                        textCol: 'text-indigo-900',
                        ringCol: 'ring-indigo-400',
                      })}

                      {/* UNITY TEAM COLUMNS (AL-AP) */}
                      {shouldShowDept('UNITY') && renderTeamSectionCells(t, 'unity', 'Unity', {
                        bgHeader: 'bg-slate-800',
                        borderCol: 'border-slate-200 bg-slate-50/20',
                        textCol: 'text-slate-900',
                        ringCol: 'ring-slate-400',
                      })}

                      {/* TESTING TEAM COLUMNS (AQ-AU) */}
                      {shouldShowDept('TESTING') && renderTeamSectionCells(t, 'testing', 'Testing', {
                        bgHeader: 'bg-rose-950',
                        borderCol: 'border-rose-100 bg-rose-50/10',
                        textCol: 'text-rose-900',
                        ringCol: 'ring-rose-400',
                      })}

                      {/* Inspect Action Button */}
                      <td className="p-2 text-center whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(t);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="Open Detail Dialog"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION TOOLBAR (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-300 px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                setPageSize(val);
              }}
              className="bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-800 font-bold focus:outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value={10}>10 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
              <option value="ALL">All ({totalFilteredCount})</option>
            </select>
            <span className="text-slate-500 ml-2 font-mono">
              Showing{' '}
              <strong className="text-slate-800">
                {totalFilteredCount === 0
                  ? 0
                  : pageSize === 'ALL'
                  ? 1
                  : Math.min((currentPage - 1) * (pageSize as number) + 1, totalFilteredCount)}
              </strong>
              –
              <strong className="text-slate-800">
                {pageSize === 'ALL' ? totalFilteredCount : Math.min(currentPage * (pageSize as number), totalFilteredCount)}
              </strong>{' '}
              of <strong className="text-indigo-700">{totalFilteredCount}</strong> rows
            </span>
          </div>

          {pageSize !== 'ALL' && totalPages > 1 && (
            <div className="flex items-center space-x-1 font-medium">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-2xs"
                title="First Page"
              >
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-2xs"
                title="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-3 py-1 text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-2xs"
                title="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-2xs"
                title="Last Page"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* 3. AUTHENTIC GOOGLE SHEETS BOTTOM TAB BAR (shrink-0) */}
        <div className="shrink-0 bg-slate-100 border-t border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Bottom Sheet Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar py-0.5">
            <button
              onClick={() => setActiveSheetTab('MASTER')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'MASTER'
                  ? 'bg-white text-[#0F9D58] border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>📊 Master Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('DESIGN')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'DESIGN'
                  ? 'bg-white text-purple-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>🎨 Design Team Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('ART')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'ART'
                  ? 'bg-white text-amber-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>🖌️ Art Team Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('UIUX')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'UIUX'
                  ? 'bg-white text-teal-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>📱 UI/UX Team Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('BACKEND')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'BACKEND'
                  ? 'bg-white text-indigo-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>⚙️ Back-end Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('UNITY')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'UNITY'
                  ? 'bg-white text-slate-800 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>🎮 Unity Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('TESTING')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'TESTING'
                  ? 'bg-white text-rose-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>🧪 QA / Testing Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('ADMIN')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'ADMIN'
                  ? 'bg-white text-rose-900 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>👑 Admin Sheet</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('BUGS_ONLY')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'BUGS_ONLY'
                  ? 'bg-white text-rose-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>🐛 Bugs & Defects</span>
            </button>

            <button
              onClick={() => setActiveSheetTab('FEATURES_ONLY')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-t text-xs font-bold border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                activeSheetTab === 'FEATURES_ONLY'
                  ? 'bg-white text-purple-700 border-slate-300 shadow-2xs'
                  : 'bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-250'
              }`}
            >
              <span>✨ Features & Requests</span>
            </button>
          </div>

          {/* Status Bar Stats */}
          <div className="flex items-center space-x-4 text-[11px] font-mono text-slate-500">
            <span>Total Rows: <strong>{filteredTasks.length}</strong></span>
            <span>Selected Cell: <strong className="text-indigo-600">{selectedCell.cellRef}</strong></span>
            <span className="hidden sm:inline text-emerald-700 font-bold">✓ Live Sync & Edit Ready</span>
          </div>
        </div>

      </div>
    </div>
  );
};
