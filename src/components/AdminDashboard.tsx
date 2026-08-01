import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  ArrowRight,
  SlidersHorizontal,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Edit2,
  ExternalLink,
  ShieldCheck,
  Zap,
  User,
  Users,
  BarChart3,
  CheckCircle,
  FileSpreadsheet,
  FileCheck,
  UserCheck,
} from 'lucide-react';
import { BugTask, CurrentStage, GlobalStatus, TeamStage } from '../types';
import { TEAMS, TEAM_COLORS, PIPELINE_STAGES } from '../constants';
import { TaskCard } from './TaskCard';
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

interface AdminDashboardProps {
  tasks: BugTask[];
  onSelectTask: (task: BugTask) => void;
  onOpenNewBug: () => void;
  onOpenSheetsModal: () => void;
  onUpdateTask?: (bugId: string, updateData: any) => Promise<void>;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  tasks,
  onSelectTask,
  onOpenNewBug,
  onOpenSheetsModal,
  onUpdateTask,
  searchQuery = '',
  onSearchChange,
}) => {
  const [searchTerm, setSearchTerm] = useState(searchQuery);
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [selectedGlobalStatus, setSelectedGlobalStatus] = useState<string>('ALL');
  const [selectedItemType, setSelectedItemType] = useState<string>('ALL');
  const [selectedTypeOfTest, setSelectedTypeOfTest] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');

  useEffect(() => {
    setSearchTerm(searchQuery);
  }, [searchQuery]);

  // Tasks in Ready for Release stage pending Admin acceptance
  const releaseAcceptanceTasks = useMemo(() => {
    return tasks.filter((t) => t.currentStage === 'Ready for Release' && t.globalStatus !== 'Completed');
  }, [tasks]);

  // Tasks logged by Testers/Admin awaiting team assignment
  const unassignedTriageTasks = useMemo(() => {
    return tasks.filter(
      (t) => (t.currentStage === 'Admin' || t.currentStage === 'Pending Assignment') && t.globalStatus !== 'Completed'
    );
  }, [tasks]);

  // Compute Metrics & Breakdown
  const totalBugs = tasks.length;
  const openBugs = tasks.filter((t) => t.globalStatus === 'Open').length;
  const inProgressBugs = tasks.filter((t) => t.globalStatus === 'In Progress').length;
  const reviewBugs = tasks.filter((t) => t.globalStatus === 'Review').length;
  const inPipelineBugs = inProgressBugs + reviewBugs;
  const completedBugs = tasks.filter((t) => t.globalStatus === 'Completed').length;

  // Story Points / Bug Estimation Metrics
  const totalStoryPoints = useMemo(() => {
    return tasks.reduce((acc, t) => acc + (t.storyPoints !== undefined ? Number(t.storyPoints) : 3), 0);
  }, [tasks]);

  const completedStoryPoints = useMemo(() => {
    return tasks
      .filter((t) => t.globalStatus === 'Completed')
      .reduce((acc, t) => acc + (t.storyPoints !== undefined ? Number(t.storyPoints) : 3), 0);
  }, [tasks]);

  const inProgressStoryPoints = useMemo(() => {
    return tasks
      .filter((t) => t.globalStatus === 'In Progress' || t.globalStatus === 'Review')
      .reduce((acc, t) => acc + (t.storyPoints !== undefined ? Number(t.storyPoints) : 3), 0);
  }, [tasks]);

  const storyPointsVelocity = totalStoryPoints > 0 ? Math.round((completedStoryPoints / totalStoryPoints) * 100) : 0;

  // Work Type Breakdown
  const bugTypeCount = tasks.filter((t) => !t.itemType || t.itemType.toLowerCase().includes('bug')).length;
  const featureTypeCount = tasks.filter(
    (t) =>
      t.itemType &&
      (t.itemType.toLowerCase().includes('feature') ||
        t.itemType.toLowerCase().includes('design') ||
        t.itemType.toLowerCase().includes('improvement'))
  ).length;

  // Bottleneck detection by team stage
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {
      Admin: 0,
      Design: 0,
      Art: 0,
      UIUX: 0,
      'Back-end': 0,
      Unity: 0,
      Testing: 0,
      'Ready for Release': 0,
    };
    tasks.forEach((t) => {
      if (counts[t.currentStage] !== undefined) {
        counts[t.currentStage]++;
      }
    });
    return counts;
  }, [tasks]);

  // Team Report Cards Data Computation
  const teamReportCards = useMemo(() => {
    return TEAMS.map((teamName) => {
      const teamKey = teamName === 'Back-end' ? 'backend' : (teamName.toLowerCase() as keyof BugTask);

      // Tasks relevant to this team
      const teamTasks = tasks.filter(
        (t) =>
          t.currentStage === teamName ||
          (t.teamsToAddress &&
            t.teamsToAddress
              .toLowerCase()
              .includes(teamName === 'Back-end' ? 'back' : teamName === 'UIUX' ? 'ui' : teamName.toLowerCase()))
      );

      let openCount = 0;
      let inProgressCount = 0;
      let reviewCount = 0;
      let completedCount = 0;
      const assignedMembers = new Set<string>();

      teamTasks.forEach((t) => {
        const teamData = (t[teamKey as keyof BugTask] as any) || {};
        const st = teamData.status || (t.currentStage === teamName ? t.globalStatus : 'Pending');

        if (st === 'Completed') completedCount++;
        else if (st === 'Review') reviewCount++;
        else if (st === 'In Progress') inProgressCount++;
        else openCount++;

        if (teamData.assignedTo && teamData.assignedTo !== 'Unassigned') {
          assignedMembers.add(teamData.assignedTo);
        }
      });

      const totalTeamTasks = teamTasks.length;
      const completionRate =
        totalTeamTasks > 0 ? Math.round((completedCount / totalTeamTasks) * 100) : 0;

      return {
        teamName,
        totalTeamTasks,
        openCount,
        inProgressCount,
        reviewCount,
        completedCount,
        completionRate,
        assignedMembers: Array.from(assignedMembers),
        colorConfig: TEAM_COLORS[teamName] || { badge: 'bg-slate-100 text-slate-700' },
      };
    });
  }, [tasks]);

  // Find maximum bottleneck team (excluding Ready for Release)
  const bottleneckTeam = useMemo(() => {
    let maxCount = 0;
    let teamName = '';
    TEAMS.forEach((t) => {
      if (stageCounts[t] > maxCount) {
        maxCount = stageCounts[t];
        teamName = t;
      }
    });
    return maxCount > 0 ? { name: teamName, count: maxCount } : null;
  }, [stageCounts]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const s = searchTerm.toLowerCase();
      const matchesSearch =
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
        (t.admin?.assignedTo && t.admin.assignedTo.toLowerCase().includes(s)) ||
        (t.design?.assignedTo && t.design.assignedTo.toLowerCase().includes(s)) ||
        (t.art?.assignedTo && t.art.assignedTo.toLowerCase().includes(s)) ||
        (t.uiux?.assignedTo && t.uiux.assignedTo.toLowerCase().includes(s)) ||
        (t.backend?.assignedTo && t.backend.assignedTo.toLowerCase().includes(s)) ||
        (t.unity?.assignedTo && t.unity.assignedTo.toLowerCase().includes(s)) ||
        (t.testing?.assignedTo && t.testing.assignedTo.toLowerCase().includes(s));

      const matchesStage =
        selectedStage === 'ALL' ||
        t.currentStage === selectedStage ||
        (t.teamsToAddress &&
          t.teamsToAddress
            .toLowerCase()
            .includes(
              selectedStage === 'Back-end'
                ? 'back'
                : selectedStage === 'UIUX'
                ? 'ui'
                : selectedStage.toLowerCase()
            ));

      const matchesStatus =
        selectedGlobalStatus === 'ALL' || t.globalStatus === selectedGlobalStatus;

      const matchesItemType =
        selectedItemType === 'ALL' ||
        (t.itemType && t.itemType.toLowerCase().includes(selectedItemType.toLowerCase()));

      const matchesTypeOfTest =
        selectedTypeOfTest === 'ALL' ||
        (t.typeOfTest && t.typeOfTest.toLowerCase().includes(selectedTypeOfTest.toLowerCase()));

      return matchesSearch && matchesStage && matchesStatus && matchesItemType && matchesTypeOfTest;
    });
  }, [tasks, searchTerm, selectedStage, selectedGlobalStatus, selectedItemType, selectedTypeOfTest]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'ALL'>(25);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStage, selectedGlobalStatus, selectedItemType, selectedTypeOfTest, pageSize]);

  const totalFilteredCount = filteredTasks.length;
  const totalPages = pageSize === 'ALL' ? 1 : Math.ceil(totalFilteredCount / (pageSize as number)) || 1;

  const paginatedTasks = useMemo(() => {
    if (pageSize === 'ALL') return filteredTasks;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredTasks.slice(start, start + (pageSize as number));
  }, [filteredTasks, currentPage, pageSize]);

  return (
    <div className="space-y-6 pb-12">
      
      {/* NEW BUG TRIAGE QUEUE BANNER FOR ADMIN / LEADS */}
      {unassignedTriageTasks.length > 0 && (
        <div className="bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-purple-500/10 border-2 border-indigo-300/80 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-xs">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-indigo-900 uppercase tracking-wide flex items-center gap-2">
                  <span>New Bug Triage & Assignment Queue</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-200 text-indigo-900 text-xs font-bold font-mono">
                    {unassignedTriageTasks.length} Awaiting Team Routing
                  </span>
                </h3>
                <p className="text-xs text-indigo-800/80 font-medium">
                  Newly logged bug tasks awaiting team assignment. Click any task to assign it to Design, Art, UIUX, Back-end, Unity, or Testing.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedStage('Admin')}
              className="text-xs font-bold text-indigo-900 hover:text-indigo-950 underline flex items-center gap-1 cursor-pointer"
            >
              Filter Admin Tasks <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-1">
            {unassignedTriageTasks.map((task) => (
              <div
                key={task.bugId}
                onClick={() => onSelectTask(task)}
                className="bg-white border border-indigo-200 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between hover:border-indigo-400 transition-all cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    #{task.bugId}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                    {task.priority || 'Medium'} Priority
                  </span>
                </div>

                <h4 className="text-xs font-bold text-slate-900 line-clamp-2">
                  {task.description}
                </h4>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>Reported by: <strong className="text-slate-800">{task.reportedBy || 'Tester'}</strong></span>
                  <span className="font-bold text-indigo-600 hover:underline flex items-center gap-0.5">
                    Assign Team <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RELEASE ACCEPTANCE QUEUE BANNER FOR ADMIN */}
      {releaseAcceptanceTasks.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-amber-500/10 border-2 border-amber-400/40 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-500 text-white rounded-lg shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-amber-900 uppercase tracking-wide flex items-center gap-2">
                  <span>Release Acceptance Queue</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-xs font-bold font-mono">
                    {releaseAcceptanceTasks.length} Pending Approval
                  </span>
                </h3>
                <p className="text-xs text-amber-800/80 font-medium">
                  Tasks passed by Testing Team requiring final Admin Release Acceptance before launch
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedStage('Ready for Release')}
              className="text-xs font-bold text-amber-900 hover:text-amber-950 underline flex items-center gap-1 cursor-pointer"
            >
              Filter Board View <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-1">
            {releaseAcceptanceTasks.map((task) => (
              <div
                key={task.bugId}
                className="bg-white border border-amber-300/80 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between hover:border-amber-400 transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded">
                      #{task.bugId}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                      QA Passed
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                    {task.description}
                  </p>
                  {task.testerNote && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 p-1.5 rounded border border-emerald-100 italic line-clamp-2">
                      QA Note: "{task.testerNote}"
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-100 gap-2">
                  <button
                    onClick={() => onSelectTask(task)}
                    className="text-[11px] font-bold text-slate-600 hover:text-indigo-600 underline cursor-pointer"
                  >
                    Inspect Task
                  </button>
                  {onUpdateTask && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onUpdateTask(task.bugId, { adminAction: 'REJECT_RELEASE', targetStage: 'Testing' })}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded transition-colors cursor-pointer"
                        title="Send back to Testing"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => onUpdateTask(task.bugId, { adminAction: 'ACCEPT_RELEASE' })}
                        className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold rounded shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Approve Release</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. TOP METRIC CARDS OVERVIEW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        
        {/* All Tasks/Bugs/Features Work */}
        <button
          onClick={() => setSelectedGlobalStatus('ALL')}
          className={`p-3.5 rounded border text-left shadow-xs transition-all ${
            selectedGlobalStatus === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-slate-800'
              : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className={`text-[11px] uppercase font-bold tracking-wider ${selectedGlobalStatus === 'ALL' ? 'text-slate-300' : 'text-slate-500'}`}>
              All Tickets
            </p>
            <div className={`p-1.5 rounded ${selectedGlobalStatus === 'ALL' ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'}`}>
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold mt-1">{totalBugs}</p>
          <p className={`text-[10px] font-medium mt-0.5 ${selectedGlobalStatus === 'ALL' ? 'text-slate-400' : 'text-slate-500'}`}>
            🐛 {bugTypeCount} Bugs &bull; ✨ {featureTypeCount} Feat
          </p>
        </button>

        {/* Open Tasks/Bugs */}
        <button
          onClick={() => setSelectedGlobalStatus(selectedGlobalStatus === 'Open' ? 'ALL' : 'Open')}
          className={`p-3.5 rounded border text-left shadow-xs transition-all border-l-4 border-l-sky-500 ${
            selectedGlobalStatus === 'Open'
              ? 'bg-sky-50 border-sky-300 ring-2 ring-sky-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">Open Tasks</p>
            <div className="p-1.5 rounded bg-sky-50 text-sky-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-sky-700 mt-1">{openBugs}</p>
          <p className="text-[10px] text-sky-600 font-medium mt-0.5">Awaiting stage pickup</p>
        </button>

        {/* In Progress */}
        <button
          onClick={() => setSelectedGlobalStatus(selectedGlobalStatus === 'In Progress' ? 'ALL' : 'In Progress')}
          className={`p-3.5 rounded border text-left shadow-xs transition-all border-l-4 border-l-amber-500 ${
            selectedGlobalStatus === 'In Progress'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">In Progress</p>
            <div className="p-1.5 rounded bg-amber-50 text-amber-600">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-1">{inProgressBugs}</p>
          <p className="text-[10px] text-amber-600 font-medium mt-0.5">Active development</p>
        </button>

        {/* Ready for Review */}
        <button
          onClick={() => setSelectedGlobalStatus(selectedGlobalStatus === 'Review' ? 'ALL' : 'Review')}
          className={`p-3.5 rounded border text-left shadow-xs transition-all border-l-4 border-l-purple-500 ${
            selectedGlobalStatus === 'Review'
              ? 'bg-purple-50 border-purple-300 ring-2 ring-purple-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">Ready for Review</p>
            <div className="p-1.5 rounded bg-purple-50 text-purple-600">
              <FileCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-purple-700 mt-1">{reviewBugs}</p>
          <p className="text-[10px] text-purple-600 font-medium mt-0.5">Awaiting QA & Sign-off</p>
        </button>

        {/* Ready for Release */}
        <button
          onClick={() => setSelectedGlobalStatus(selectedGlobalStatus === 'Completed' ? 'ALL' : 'Completed')}
          className={`p-3.5 rounded border text-left shadow-xs transition-all border-l-4 border-l-emerald-500 ${
            selectedGlobalStatus === 'Completed'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">Ready for Release</p>
            <div className="p-1.5 rounded bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{completedBugs}</p>
          <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Verified & QA passed</p>
        </button>

        {/* Bottleneck Alert */}
        <div className={`p-3.5 rounded border border-slate-200 shadow-xs border-l-4 ${
          bottleneckTeam ? 'border-l-amber-500 bg-white' : 'border-l-slate-300 bg-white'
        } flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">Bottleneck</p>
            <div className={`p-1.5 rounded ${bottleneckTeam ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'}`}>
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div>
            <p className="text-base font-bold text-slate-900 mt-1 truncate">
              {bottleneckTeam ? `${bottleneckTeam.name} (${bottleneckTeam.count})` : 'Balanced'}
            </p>
            <p className="text-[10px] text-amber-700 font-medium mt-0.5">Highest active queue</p>
          </div>
        </div>

        {/* Story Points / Estimation Velocity */}
        <div className="p-3.5 rounded border border-slate-200 shadow-xs border-l-4 border-l-indigo-500 bg-white flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">Estimation Velocity</p>
            <div className="p-1.5 rounded bg-indigo-50 text-indigo-600">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between mt-1">
              <p className="text-xl font-extrabold text-indigo-900">{completedStoryPoints} / {totalStoryPoints} <span className="text-xs font-semibold text-slate-500">pts</span></p>
              <span className="text-xs font-bold text-indigo-600 font-mono">{storyPointsVelocity}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div className="bg-indigo-600 h-1.5 rounded-full transition-all" style={{ width: `${storyPointsVelocity}%` }}></div>
            </div>
          </div>
        </div>

      </div>

      {/* 2. TEAM WISE REPORT CARDS & WORK PROGRESS STAGES */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-3 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">Team-Wise Report Cards & Work Progress Stages</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live status breakdown and completion velocity across all 6 specialized production teams.
            </p>
          </div>
          <div className="text-xs text-slate-400 font-mono">
            {TEAMS.length} Teams Configured
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teamReportCards.map((report) => {
            const isSelected = selectedStage === report.teamName;

            return (
              <div
                key={report.teamName}
                className={`p-4 rounded-lg border transition-all ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/30 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                {/* Team Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase ${report.colorConfig.badge}`}>
                      {report.teamName} Team
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedStage(isSelected ? 'ALL' : report.teamName)}
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border transition-colors ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {isSelected ? 'Filtered' : 'Filter Tasks'}
                  </button>
                </div>

                {/* Team Completion Rate Progress Bar */}
                <div className="mt-3 space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-600">Work Progress</span>
                    <span className="font-bold text-slate-900">{report.completionRate}%</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        report.completionRate === 100
                          ? 'bg-emerald-500'
                          : report.completionRate > 50
                          ? 'bg-indigo-500'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.max(5, report.completionRate)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Stage Breakdown Grid: Open, In Progress, Review, Completed */}
                <div className="grid grid-cols-4 gap-1.5 mt-3 pt-2 text-center">
                  <div className="bg-sky-50 border border-sky-100 p-1.5 rounded">
                    <span className="text-[10px] font-bold uppercase text-sky-800 block">Open</span>
                    <span className="text-sm font-bold text-sky-900">{report.openCount}</span>
                  </div>

                  <div className="bg-amber-50 border border-amber-100 p-1.5 rounded">
                    <span className="text-[10px] font-bold uppercase text-amber-800 block font-mono">In Prog</span>
                    <span className="text-sm font-bold text-amber-900">{report.inProgressCount}</span>
                  </div>

                  <div className="bg-purple-50 border border-purple-100 p-1.5 rounded">
                    <span className="text-[10px] font-bold uppercase text-purple-800 block">Review</span>
                    <span className="text-sm font-bold text-purple-900">{report.reviewCount}</span>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-100 p-1.5 rounded">
                    <span className="text-[10px] font-bold uppercase text-emerald-800 block">Done</span>
                    <span className="text-sm font-bold text-emerald-900">{report.completedCount}</span>
                  </div>
                </div>

                {/* Team Assigned Members */}
                <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1 font-medium">
                    <Users className="h-3 w-3 text-slate-400" />
                    <span>Assigned:</span>
                  </span>
                  <span className="font-semibold text-slate-700 truncate max-w-[150px]">
                    {report.assignedMembers.length > 0
                      ? report.assignedMembers.join(', ')
                      : 'Unassigned'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. WORKFLOW PIPELINE STAGE BREAKDOWN */}
      <div className="bg-slate-900 rounded-lg p-5 text-slate-300 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Workflow Pipeline Stages</span>
          </div>
          <span className="text-xs text-slate-400">Click any stage to filter master view</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PIPELINE_STAGES.map((stageName) => {
            const count = stageCounts[stageName] || 0;
            const isSelected = selectedStage === stageName;
            const isBottleneck = bottleneckTeam?.name === stageName;

            return (
              <button
                key={stageName}
                onClick={() => setSelectedStage(selectedStage === stageName ? 'ALL' : stageName)}
                className={`p-3 rounded border text-left transition-all ${
                  isSelected
                    ? 'bg-slate-800 border-indigo-500 text-white'
                    : 'bg-slate-800/60 border-slate-700/80 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${isSelected ? 'text-indigo-400' : 'text-slate-400'}`}>
                    {stageName}
                  </span>
                  {isBottleneck && <Flame className="h-3 w-3 text-amber-400" />}
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold text-white">{count}</span>
                  <span className="text-[10px] text-slate-400">tasks</span>
                </div>
                <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      count > 0 ? (stageName === 'Ready for Release' ? 'bg-emerald-500' : 'bg-indigo-500') : 'bg-slate-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(15, count * 20))}%` }}
                  ></div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. MASTER TASK TABLE / CARDS */}
      <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
        
        {/* Filter Toolbar */}
        <div className="flex flex-col space-y-3 pb-3 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-2 px-1 rounded-t sticky top-[var(--header-height,112px)] z-30 shadow-2xs">
          {/* Top Row: Search Box & View Mode Switch */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[260px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-indigo-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by Bug #ID, keyword, assigned user..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (onSearchChange) onSearchChange(e.target.value);
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-20 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 transition-all font-medium"
              />
              {searchTerm ? (
                <button
                  onClick={() => {
                    setSearchTerm('');
                    if (onSearchChange) onSearchChange('');
                  }}
                  className="absolute right-2 top-1.5 px-2 py-1 rounded text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-200/80 hover:bg-slate-300 transition-colors"
                >
                  Clear
                </button>
              ) : (
                <span className="absolute right-2.5 top-2 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  Search
                </span>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
              <span className="text-[11px] font-semibold text-slate-500">Display Mode:</span>
              <div className="flex items-center bg-slate-100 rounded-lg border border-slate-200 p-0.5">
                <button
                  onClick={() => setViewMode('table')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                    viewMode === 'table' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Table
                </button>
                <button
                  onClick={() => setViewMode('cards')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                    viewMode === 'cards' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cards
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Row: Stage, Classification, & Status Filters */}
          <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 mr-1 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-indigo-500" /> Filters:
            </span>
            
            <select
              value={selectedItemType}
              onChange={(e) => setSelectedItemType(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Classifications</option>
              <option value="Bug">Bugs</option>
              <option value="Feature">Features</option>
              <option value="Design">Design Changes</option>
              <option value="Improvement">Improvements</option>
              <option value="Not bug">Not Bug</option>
            </select>

            <select
              value={selectedTypeOfTest}
              onChange={(e) => setSelectedTypeOfTest(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Test Categories</option>
              <option value="Buildings">Buildings</option>
              <option value="UI">UI / UX</option>
              <option value="Combat">Combat</option>
              <option value="Economy">Economy / Gold</option>
              <option value="Sound">Sound / Audio</option>
            </select>

            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Pipeline Stages</option>
              {PIPELINE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={selectedGlobalStatus}
              onChange={(e) => setSelectedGlobalStatus(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Review">Review</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

        </div>

        {/* Task List - Table View */}
        {viewMode === 'table' ? (
          <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-var(--header-height,112px)-240px)] min-h-[380px] rounded border border-slate-200 shadow-2xs relative">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-900 text-slate-200 uppercase text-[10px] font-bold tracking-wider border-b border-slate-800 sticky top-0 z-20 shadow-xs">
                <tr>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">ID</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Pts</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Type & Test Category</th>
                  <th className="p-3 min-w-[220px] bg-slate-900 sticky top-0 z-20">Description</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Teams To Address</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Hardware / Reporter</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Resolution & QA</th>
                  <th className="p-3 bg-slate-900 sticky top-0 z-20">Stage & Status</th>
                  <th className="p-3 text-right bg-slate-900 sticky top-0 z-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-500 italic">
                      No bugs or tasks match the search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedTasks.map((t) => {
                    const stageColor = TEAM_COLORS[t.currentStage] || {
                      badge: 'bg-slate-100 text-slate-700',
                    };

                    return (
                      <tr
                        key={t.bugId}
                        onClick={() => onSelectTask(t)}
                        className="hover:bg-indigo-50/30 cursor-pointer transition-colors"
                      >
                        {/* ID & Priority */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-indigo-600">#{t.bugId}</div>
                          <span className="text-[9px] font-semibold text-slate-500 block mt-0.5">
                            {t.priority || 'Medium'}
                          </span>
                        </td>

                        {/* Story Points */}
                        <td className="p-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-bold text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                            <Zap className="h-3 w-3 fill-indigo-500 text-indigo-600" />
                            <span>{t.storyPoints !== undefined ? t.storyPoints : 3} pts</span>
                          </span>
                        </td>

                        {/* Type & Test Category */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <ItemTypeBadge itemType={t.itemType} size="sm" />
                            <TypeOfTestBadge typeOfTest={t.typeOfTest} size="sm" />
                          </div>
                        </td>

                        {/* Description */}
                        <td className="p-3 max-w-xs font-medium text-slate-900 leading-snug">
                          <p className="line-clamp-2">{t.description}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] text-slate-400 font-mono">{t.reportedDate}</span>
                            <EvidenceLinkButton url={t.screenshotUrl} />
                          </div>
                        </td>

                        {/* Teams To Address */}
                        <td className="p-3">
                          <TeamsToAddressChips teamsToAddress={t.teamsToAddress} size="sm" />
                        </td>

                        {/* Device / Reporter */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <DeviceBadge device={t.device} size="sm" />
                            <ReporterBadge reportedBy={t.reportedBy} size="sm" />
                          </div>
                        </td>

                        {/* Resolution & QA */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <DevTesterStatusBadges
                              developerStatus={t.developerStatus}
                              testerStatus={t.testerStatus}
                              size="sm"
                            />
                            <QAStatusBadges
                              readyForTest={t.readyForTest}
                              readyForNextBuild={t.readyForNextBuild}
                              size="sm"
                            />
                          </div>
                        </td>

                        {/* Stage & Status */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                t.globalStatus === 'Completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : t.globalStatus === 'Review'
                                  ? 'bg-purple-100 text-purple-800'
                                  : t.globalStatus === 'In Progress'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {t.globalStatus}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${stageColor.badge}`}
                            >
                              {t.currentStage}
                            </span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-right whitespace-nowrap">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTask(t);
                            }}
                            className="p-1.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
                            title="Inspect & Edit"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="max-h-[calc(100vh-var(--header-height,112px)-240px)] min-h-[380px] overflow-y-auto scrollbar-thin p-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedTasks.map((t) => (
                <TaskCard
                  key={t.bugId}
                  task={t}
                  activeRole="Admin"
                  onClick={() => onSelectTask(t)}
                />
              ))}
            </div>
          </div>
        )}

        {/* PAGINATION TOOLBAR FOR ADMIN DASHBOARD */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 shadow-2xs">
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
              <option value={10}>10 items</option>
              <option value={25}>25 items</option>
              <option value={50}>50 items</option>
              <option value={100}>100 items</option>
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
              of <strong className="text-indigo-700">{totalFilteredCount}</strong> filtered tickets ({totalBugs} total)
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

      </div>

    </div>
  );
};

