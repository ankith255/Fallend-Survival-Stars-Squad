import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  UserCheck,
  Zap,
  Sparkles,
  Search,
  X,
  Filter,
  User,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { BugTask, TeamStage, TeamStatus, AuthStatus } from '../types';
import { TEAM_COLORS, TEAM_ROSTERS } from '../constants';
import { TaskCard } from './TaskCard';

interface TeamKanbanBoardProps {
  team: TeamStage;
  tasks: BugTask[];
  authStatus?: AuthStatus;
  onSelectTask: (task: BugTask) => void;
  onQuickAdvance: (bugId: string, currentTeam: TeamStage) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onClearSearch?: () => void;
}

export const TeamKanbanBoard: React.FC<TeamKanbanBoardProps> = ({
  team,
  tasks,
  authStatus,
  onSelectTask,
  onQuickAdvance,
  searchQuery = '',
  onSearchChange,
  onClearSearch,
}) => {
  // Local filter states for team-specific search and filter controls
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [selectedAssignee, setSelectedAssignee] = useState<string>('ALL');
  const [selectedItemType, setSelectedItemType] = useState<string>('ALL');
  const [selectedTypeOfTest, setSelectedTypeOfTest] = useState<string>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [assignedToMeOnly, setAssignedToMeOnly] = useState<boolean>(false);

  // Sync with global search query prop
  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  const teamColor = TEAM_COLORS[team] || {
    bg: 'bg-slate-800',
    text: 'text-slate-300',
    border: 'border-slate-700',
    accent: 'bg-slate-500',
    badge: 'bg-slate-800 text-slate-300',
  };

  const teamKey = team === 'Back-end' ? 'backend' : (team.toLowerCase() as keyof BugTask);

  // Current team roster members
  const teamRoster = useMemo(() => {
    return TEAM_ROSTERS[team] || [];
  }, [team]);

  // Current logged in user name identifier for "Assigned to Me" filter
  const currentUserName = useMemo(() => {
    if (!authStatus?.authenticated) return '';
    if (authStatus.user?.name) return authStatus.user.name;
    if (authStatus.user?.email) {
      const handle = authStatus.user.email.split('@')[0];
      return handle.charAt(0).toUpperCase() + handle.slice(1);
    }
    return '';
  }, [authStatus]);

  // Handle local text search change and sync to global search
  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalSearch(val);
    if (onSearchChange) {
      onSearchChange(val);
    }
  };

  const handleClearAllFilters = () => {
    setLocalSearch('');
    setSelectedAssignee('ALL');
    setSelectedItemType('ALL');
    setSelectedTypeOfTest('ALL');
    setSelectedPriority('ALL');
    setAssignedToMeOnly(false);
    if (onClearSearch) onClearSearch();
    if (onSearchChange) onSearchChange('');
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (localSearch.trim()) count++;
    if (selectedAssignee !== 'ALL') count++;
    if (selectedItemType !== 'ALL') count++;
    if (selectedTypeOfTest !== 'ALL') count++;
    if (selectedPriority !== 'ALL') count++;
    if (assignedToMeOnly) count++;
    return count;
  }, [localSearch, selectedAssignee, selectedItemType, selectedTypeOfTest, selectedPriority, assignedToMeOnly]);

  const s = localSearch.trim().toLowerCase();

  // Primary filtering function matching search query + filters
  const matchesSearchAndFilters = (t: BugTask) => {
    const teamData = (t[teamKey as keyof BugTask] as any) || {};

    // 1. Text Search Filter
    if (s) {
      const matchText =
        t.bugId.toLowerCase().includes(s) ||
        t.description.toLowerCase().includes(s) ||
        (t.reportedBy && t.reportedBy.toLowerCase().includes(s)) ||
        (t.typeOfTest && t.typeOfTest.toLowerCase().includes(s)) ||
        (t.itemType && t.itemType.toLowerCase().includes(s)) ||
        (t.priority && t.priority.toLowerCase().includes(s)) ||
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

      if (!matchText) return false;
    }

    // 2. Assignee Filter
    if (selectedAssignee !== 'ALL') {
      if (selectedAssignee === 'UNASSIGNED') {
        if (teamData.assignedTo) return false;
      } else {
        if (teamData.assignedTo !== selectedAssignee) return false;
      }
    }

    // 3. "Assigned to Me" Filter
    if (assignedToMeOnly) {
      const assigned = teamData.assignedTo || '';
      if (!currentUserName) {
        if (!assigned) return false;
      } else {
        const lowerUser = currentUserName.toLowerCase();
        const lowerAssigned = assigned.toLowerCase();
        if (!lowerAssigned.includes(lowerUser) && !lowerUser.includes(lowerAssigned)) {
          return false;
        }
      }
    }

    // 4. Item Type Filter
    if (selectedItemType !== 'ALL') {
      if (t.itemType !== selectedItemType) return false;
    }

    // 5. Test Type Filter
    if (selectedTypeOfTest !== 'ALL') {
      if (t.typeOfTest !== selectedTypeOfTest) return false;
    }

    // 6. Priority Filter
    if (selectedPriority !== 'ALL') {
      if ((t.priority || 'Medium') !== selectedPriority) return false;
    }

    return true;
  };

  // Base raw tasks for this team before search filters
  const rawTeamTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.currentStage === team) return true;
      if (t.globalStatus === 'Completed') return true;

      if (t.currentStage === 'Parallel Development') {
        const teamData = (t[teamKey as keyof BugTask] as any) || {};
        if (teamData.status && teamData.status !== 'Pending') return true;

        if (t.teamsToAddress) {
          const lowerTeams = t.teamsToAddress.toLowerCase();
          const target = team === 'Back-end' ? 'back' : team === 'UIUX' ? 'ui' : team.toLowerCase();
          if (lowerTeams.includes(target)) return true;
        } else {
          if (team === 'Art' || team === 'UIUX' || team === 'Back-end') return true;
        }
      }

      if (t.teamsToAddress) {
        const lowerTeams = t.teamsToAddress.toLowerCase();
        const target = team === 'Back-end' ? 'back' : team === 'UIUX' ? 'ui' : team.toLowerCase();
        return lowerTeams.includes(target);
      }

      return false;
    });
  }, [tasks, team, teamKey]);

  // Filtered team tasks after applying search + filters
  const filteredTeamTasks = useMemo(() => {
    return rawTeamTasks.filter(matchesSearchAndFilters);
  }, [rawTeamTasks, localSearch, selectedAssignee, selectedItemType, selectedTypeOfTest, selectedPriority, assignedToMeOnly, teamKey, currentUserName]);

  // Categorize into 4 stage columns: Open, In Progress, Review, Completed
  const openTasks = useMemo(() => {
    return filteredTeamTasks.filter((t) => {
      if (t.globalStatus === 'Completed') return false;
      const tData = (t[teamKey as keyof BugTask] as any) || {};
      return (!tData.status || tData.status === 'Open' || tData.status === 'Pending') && tData.status !== 'Completed';
    });
  }, [filteredTeamTasks, teamKey]);

  const inProgressTasks = useMemo(() => {
    return filteredTeamTasks.filter((t) => {
      if (t.globalStatus === 'Completed') return false;
      const tData = (t[teamKey as keyof BugTask] as any) || {};
      return tData.status === 'In Progress';
    });
  }, [filteredTeamTasks, teamKey]);

  const reviewTasks = useMemo(() => {
    return filteredTeamTasks.filter((t) => {
      if (t.globalStatus === 'Completed') return false;
      const tData = (t[teamKey as keyof BugTask] as any) || {};
      return tData.status === 'Review';
    });
  }, [filteredTeamTasks, teamKey]);

  const completedTasks = useMemo(() => {
    return filteredTeamTasks.filter((t) => {
      if (t.globalStatus === 'Completed') return true;
      const tData = (t[teamKey as keyof BugTask] as any) || {};
      return tData.status === 'Completed';
    });
  }, [filteredTeamTasks, teamKey]);

  // Newly logged / unassigned tasks that need triage or can be picked up
  const unassignedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!matchesSearchAndFilters(t)) return false;
      if (t.currentStage !== 'Admin' && t.currentStage !== 'Pending Assignment') return false;
      if (t.globalStatus === 'Completed') return false;
      if (t.teamsToAddress) {
        const lower = t.teamsToAddress.toLowerCase();
        const target = team === 'Back-end' ? 'back' : team === 'UIUX' ? 'ui' : team.toLowerCase();
        return lower.includes(target);
      }
      return true;
    });
  }, [tasks, team, localSearch, selectedAssignee, selectedItemType, selectedTypeOfTest, selectedPriority, assignedToMeOnly]);

  const totalMatching = filteredTeamTasks.length;
  const totalCapacity = rawTeamTasks.length;

  return (
    <div className="space-y-5 pb-12">
      
      {/* Newly Logged Tasks Queue for Pickup */}
      {unassignedTasks.length > 0 && (
        <div className="p-4 bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-purple-500/10 border-2 border-indigo-300/80 rounded-xl space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-600 text-white rounded-lg shadow-2xs">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-2">
                  <span>New Bug Triage Queue ({team} Team)</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-200 text-indigo-900 text-[10px] font-bold font-mono">
                    {unassignedTasks.length} Awaiting Assignment
                  </span>
                </h3>
                <p className="text-[11px] text-slate-600 font-medium">
                  Newly logged bugs by QA Testers or Admin awaiting assignment to your team. Click a task to pick it up.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {unassignedTasks.slice(0, 6).map((task) => (
              <div
                key={task.bugId}
                onClick={() => onSelectTask(task)}
                className="p-3 bg-white border border-indigo-200 hover:border-indigo-400 rounded-lg shadow-2xs hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    #{task.bugId}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                    task.priority === 'Critical' ? 'bg-rose-600 text-white border-rose-700 animate-pulse' :
                    task.priority === 'High' ? 'bg-amber-500 text-slate-950 border-amber-600' :
                    task.priority === 'Low' ? 'bg-slate-100 text-slate-700 border-slate-200' :
                    'bg-blue-100 text-blue-800 border-blue-200'
                  }`}>
                    {task.priority || 'Medium'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                  {task.description}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[10px] text-slate-500 font-medium">
                    By: {task.reportedBy || 'Tester'}
                  </span>
                  <span className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
                    <span>Inspect & Pick Up</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Board Header Title Banner */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs border-l-4 border-l-indigo-600">
        <div>
          <div className="flex items-center gap-2">
            <span className={`h-3 w-3 rounded-full ${teamColor.accent}`}></span>
            <h2 className="text-base font-bold text-slate-900">{team} Team Workflow Board</h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              {team} Workspace
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Displaying tasks assigned to <span className="font-bold text-slate-800">{team}</span> stage across <span className="font-semibold text-slate-700">Open, In Progress, Review, and Completed</span> stages.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-slate-100/80 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium">
            Total Board Capacity: <span className="font-bold text-indigo-700">{totalCapacity} tasks</span>
            {activeFiltersCount > 0 && (
              <span className="ml-1.5 font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                ({totalMatching} matching)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* DEDICATED IN-TEAM SEARCH & FILTER TOOLBAR */}
      <div className="bg-slate-900/95 backdrop-blur-md text-slate-100 p-2.5 sm:p-3 rounded-xl border border-slate-800 shadow-xl space-y-2.5 sticky top-[var(--header-height,112px)] z-30">
        
        {/* Row 1: Search Bar + Assigned to Me + Reset Filters on the exact same line */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
          
          {/* Main Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-indigo-400 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={handleSearchInputChange}
              placeholder={`Search ${team} tasks by Bug #ID, keyword, assigned dev, notes, test type...`}
              className="w-full bg-slate-950 text-slate-100 placeholder-slate-400 text-xs rounded-lg pl-9 pr-8 py-2 border border-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 focus:outline-none transition-all shadow-inner font-medium"
            />
            {localSearch && (
              <button
                onClick={() => {
                  setLocalSearch('');
                  if (onSearchChange) onSearchChange('');
                  if (onClearSearch) onClearSearch();
                }}
                title="Clear text search"
                className="absolute right-2 top-1.5 p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Quick "Assigned to Me" Filter Toggle */}
          <button
            onClick={() => setAssignedToMeOnly(!assignedToMeOnly)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all border shrink-0 whitespace-nowrap ${
              assignedToMeOnly
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm ring-2 ring-indigo-400/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700 hover:text-white'
            }`}
            title="Filter tasks assigned to your active account"
          >
            <User className="h-3.5 w-3.5 text-indigo-300" />
            <span className="hidden sm:inline">Assigned to Me</span>
            <span className="sm:hidden">My Tasks</span>
            {assignedToMeOnly && (
              <span className="ml-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            )}
          </button>

          {/* Clear All Filters Button */}
          {activeFiltersCount > 0 && (
            <button
              onClick={handleClearAllFilters}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition-colors shrink-0 whitespace-nowrap"
              title="Reset all search queries and dropdown filters"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Filters</span>
              <span className="bg-rose-950 px-1.5 py-0.5 rounded text-[10px] text-rose-200 border border-rose-800">
                {activeFiltersCount}
              </span>
            </button>
          )}
        </div>

        {/* Secondary Filter Controls Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80 text-xs">
          
          {/* Assignee Filter Dropdown */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
              <User className="h-3 w-3 text-indigo-400" />
              <span>Team Dev</span>
            </label>
            <select
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              className="bg-slate-950 text-slate-200 text-xs rounded border border-slate-700 px-2 py-1.5 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Devs ({teamRoster.length})</option>
              <option value="UNASSIGNED">Unassigned Tasks</option>
              {teamRoster.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </div>

          {/* Item Type Filter Dropdown */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
              <SlidersHorizontal className="h-3 w-3 text-indigo-400" />
              <span>Item Type</span>
            </label>
            <select
              value={selectedItemType}
              onChange={(e) => setSelectedItemType(e.target.value)}
              className="bg-slate-950 text-slate-200 text-xs rounded border border-slate-700 px-2 py-1.5 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="Bug">Bug</option>
              <option value="Feature">Feature</option>
              <option value="Task">Task</option>
              <option value="Improvement">Improvement</option>
              <option value="Crash">Crash</option>
            </select>
          </div>

          {/* Test Type Filter Dropdown */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-indigo-400" />
              <span>Test Type</span>
            </label>
            <select
              value={selectedTypeOfTest}
              onChange={(e) => setSelectedTypeOfTest(e.target.value)}
              className="bg-slate-950 text-slate-200 text-xs rounded border border-slate-700 px-2 py-1.5 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Test Types</option>
              <option value="Functional">Functional</option>
              <option value="UI/UX">UI/UX</option>
              <option value="Performance">Performance</option>
              <option value="Regression">Regression</option>
              <option value="Smoke">Smoke</option>
              <option value="Integration">Integration</option>
            </select>
          </div>

          {/* Priority Filter Dropdown */}
          <div className="flex flex-col space-y-1">
            <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
              <AlertCircle className="h-3 w-3 text-indigo-400" />
              <span>Priority</span>
            </label>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="bg-slate-950 text-slate-200 text-xs rounded border border-slate-700 px-2 py-1.5 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

        </div>

        {/* Active Filter Summary Bar */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-indigo-200">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-slate-400 font-semibold">Active Filter Criteria:</span>
              {localSearch && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px] font-mono">
                  Text: "{localSearch}"
                </span>
              )}
              {selectedAssignee !== 'ALL' && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px]">
                  Dev: {selectedAssignee}
                </span>
              )}
              {assignedToMeOnly && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px]">
                  Assigned to Me
                </span>
              )}
              {selectedItemType !== 'ALL' && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px]">
                  Type: {selectedItemType}
                </span>
              )}
              {selectedTypeOfTest !== 'ALL' && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px]">
                  Test: {selectedTypeOfTest}
                </span>
              )}
              {selectedPriority !== 'ALL' && (
                <span className="bg-indigo-950 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded text-[10px]">
                  Priority: {selectedPriority}
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold text-emerald-400">
              {totalMatching} matching board tasks
            </span>
          </div>
        )}
      </div>

      {/* 4 KANBAN COLUMNS: OPEN, IN PROGRESS, REVIEW, COMPLETED */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* COLUMN 1: OPEN */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col min-h-[400px] shadow-sm">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500"></span>
              <h3 className="text-xs font-bold text-sky-900 uppercase tracking-wider">Open</h3>
            </div>
            <span className="text-xs font-bold text-sky-800 bg-sky-100 border border-sky-200 px-2 py-0.5 rounded">
              {openTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-var(--header-height,112px)-280px)] min-h-[320px]">
            {openTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center space-y-2 my-auto">
                {activeFiltersCount > 0 ? (
                  <>
                    <Search className="h-5 w-5 text-slate-300" />
                    <p className="font-medium text-slate-500">No Open tasks match search</p>
                    <button
                      onClick={handleClearAllFilters}
                      className="text-[11px] text-indigo-600 font-bold hover:underline"
                    >
                      Reset filters
                    </button>
                  </>
                ) : (
                  <p>No open tasks in {team} queue.</p>
                )}
              </div>
            ) : (
              openTasks.map((t) => (
                <TaskCard
                  key={t.bugId}
                  task={t}
                  activeRole={team}
                  authStatus={authStatus}
                  onClick={() => onSelectTask(t)}
                  onQuickAdvance={onQuickAdvance}
                />
              ))
            )}
          </div>
        </div>

        {/* COLUMN 2: IN PROGRESS */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col min-h-[400px] shadow-sm">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse"></span>
              <h3 className="text-xs font-bold text-amber-800 uppercase tracking-wider">In Progress</h3>
            </div>
            <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded">
              {inProgressTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-var(--header-height,112px)-280px)] min-h-[320px]">
            {inProgressTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center space-y-2 my-auto">
                {activeFiltersCount > 0 ? (
                  <>
                    <Search className="h-5 w-5 text-slate-300" />
                    <p className="font-medium text-slate-500">No In Progress tasks match search</p>
                    <button
                      onClick={handleClearAllFilters}
                      className="text-[11px] text-indigo-600 font-bold hover:underline"
                    >
                      Reset filters
                    </button>
                  </>
                ) : (
                  <p>No active work in progress.</p>
                )}
              </div>
            ) : (
              inProgressTasks.map((t) => (
                <TaskCard
                  key={t.bugId}
                  task={t}
                  activeRole={team}
                  authStatus={authStatus}
                  onClick={() => onSelectTask(t)}
                  onQuickAdvance={onQuickAdvance}
                />
              ))
            )}
          </div>
        </div>

        {/* COLUMN 3: REVIEW */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col min-h-[400px] shadow-sm">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-purple-500"></span>
              <h3 className="text-xs font-bold text-purple-900 uppercase tracking-wider">Review</h3>
            </div>
            <span className="text-xs font-bold text-purple-800 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded">
              {reviewTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-var(--header-height,112px)-280px)] min-h-[320px]">
            {reviewTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center space-y-2 my-auto">
                {activeFiltersCount > 0 ? (
                  <>
                    <Search className="h-5 w-5 text-slate-300" />
                    <p className="font-medium text-slate-500">No Review tasks match search</p>
                    <button
                      onClick={handleClearAllFilters}
                      className="text-[11px] text-indigo-600 font-bold hover:underline"
                    >
                      Reset filters
                    </button>
                  </>
                ) : (
                  <p>No tasks under review.</p>
                )}
              </div>
            ) : (
              reviewTasks.map((t) => (
                <TaskCard
                  key={t.bugId}
                  task={t}
                  activeRole={team}
                  authStatus={authStatus}
                  onClick={() => onSelectTask(t)}
                  onQuickAdvance={onQuickAdvance}
                />
              ))
            )}
          </div>
        </div>

        {/* COLUMN 4: COMPLETED */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col min-h-[400px] shadow-sm">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 mb-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Completed</h3>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded">
              {completedTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-var(--header-height,112px)-280px)] min-h-[320px]">
            {completedTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center space-y-2 my-auto">
                {activeFiltersCount > 0 ? (
                  <>
                    <Search className="h-5 w-5 text-slate-300" />
                    <p className="font-medium text-slate-500">No Completed tasks match search</p>
                    <button
                      onClick={handleClearAllFilters}
                      className="text-[11px] text-indigo-600 font-bold hover:underline"
                    >
                      Reset filters
                    </button>
                  </>
                ) : (
                  <p>Tasks marked complete will pass to the next stage immediately.</p>
                )}
              </div>
            ) : (
              completedTasks.map((t) => (
                <TaskCard
                  key={t.bugId}
                  task={t}
                  activeRole={team}
                  authStatus={authStatus}
                  onClick={() => onSelectTask(t)}
                />
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
