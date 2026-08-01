import React from 'react';
import {
  Calendar,
  User,
  CheckCircle2,
  MessageSquare,
  ListTodo,
  Zap,
  Lock,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { BugTask, TeamStage, AuthStatus } from '../types';
import { TEAM_COLORS } from '../constants';
import { canUserMoveTask } from '../utils/permissions';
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

interface TaskCardProps {
  task: BugTask;
  activeRole: 'Admin' | TeamStage;
  authStatus?: AuthStatus;
  onClick: () => void;
  onQuickAdvance?: (bugId: string, currentTeam: TeamStage) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  activeRole,
  authStatus,
  onClick,
  onQuickAdvance,
}) => {
  // Determine relevant team data based on active role
  const isTeamRole = activeRole !== 'Admin';
  const teamKey = isTeamRole
    ? (activeRole === 'Back-end' ? 'backend' : (activeRole.toLowerCase() as keyof BugTask))
    : 'design';
  const teamData = isTeamRole ? (task[teamKey as keyof BugTask] as any) : null;

  const currentStageColors = TEAM_COLORS[task.currentStage] || {
    bg: 'bg-slate-800',
    text: 'text-slate-300',
    border: 'border-slate-700',
    accent: 'bg-slate-500',
    badge: 'bg-slate-800 text-slate-300',
  };

  const priorityLevel = task.priority || 'Medium';

  // Distinct border styles based on priority level
  const priorityCardBorders: Record<string, string> = {
    Critical: 'border-l-4 border-l-rose-600 border-rose-300/80 bg-rose-50/30 hover:bg-rose-50/60 shadow-xs hover:shadow-md ring-1 ring-rose-500/20',
    High: 'border-l-4 border-l-amber-500 border-amber-200/90 bg-amber-50/15 hover:bg-amber-50/40 shadow-2xs hover:shadow',
    Medium: 'border-l-4 border-l-blue-400 border-slate-200 hover:border-slate-300',
    Low: 'border-l-4 border-l-slate-300 border-slate-200 hover:border-slate-300',
  };

  return (
    <div
      onClick={onClick}
      id={`task-card-${task.bugId}`}
      className={`group relative bg-white rounded-lg p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
        priorityCardBorders[priorityLevel] || priorityCardBorders.Medium
      }`}
    >
      <div className="space-y-2">
        {/* Priority Banner for Critical / High Tasks */}
        {priorityLevel === 'Critical' && (
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-100/90 px-2 py-0.5 rounded border border-rose-200">
            <span className="flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 text-rose-600 animate-bounce" />
              <span>Critical Attention Needed</span>
            </span>
            <span className="animate-ping h-1.5 w-1.5 rounded-full bg-rose-600"></span>
          </div>
        )}
        {priorityLevel === 'High' && (
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded border border-amber-200">
            <span className="flex items-center gap-1">
              <Flame className="h-3 w-3 text-amber-600" />
              <span>High Priority Task</span>
            </span>
          </div>
        )}

        {/* Row 1: Bug ID, Priority Badge, Item Type, Stage */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              #{task.bugId}
            </span>

            {/* Color-coded Priority Badge */}
            {priorityLevel === 'Critical' ? (
              <span className="text-[10px] font-extrabold uppercase tracking-wide bg-rose-600 text-white px-2 py-0.5 rounded border border-rose-700 shadow-2xs flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                <span>Critical</span>
              </span>
            ) : priorityLevel === 'High' ? (
              <span className="text-[10px] font-bold uppercase tracking-wide bg-amber-500 text-slate-950 px-2 py-0.5 rounded border border-amber-600 shadow-2xs flex items-center gap-1">
                <Flame className="h-3 w-3 text-slate-900" />
                <span>High</span>
              </span>
            ) : priorityLevel === 'Low' ? (
              <span className="text-[10px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                Low
              </span>
            ) : (
              <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded border border-blue-200">
                Medium
              </span>
            )}

            <ItemTypeBadge itemType={task.itemType} size="sm" />
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1"
              title="Story Points Estimation"
            >
              <Zap className="h-2.5 w-2.5 fill-indigo-500 text-indigo-600" />
              <span>{task.storyPoints !== undefined ? task.storyPoints : 3} pts</span>
            </span>
          </div>

          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${currentStageColors.badge}`}
          >
            {task.currentStage}
          </span>
        </div>

        {/* Row 2: Type of Test & Device if exists */}
        {(task.typeOfTest || task.device) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <TypeOfTestBadge typeOfTest={task.typeOfTest} size="sm" />
            <DeviceBadge device={task.device} size="sm" />
          </div>
        )}

        {/* Description */}
        <h4 className="text-xs font-semibold text-slate-900 group-hover:text-indigo-600 line-clamp-2 leading-snug transition-colors">
          {task.description}
        </h4>

        {/* Sub-tasks badge if present */}
        {task.subTasks && task.subTasks.length > 0 && (
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ListTodo className="h-3 w-3" />
              <span>
                {task.subTasks.filter((s) => s.status === 'Completed').length}/{task.subTasks.length} Sub-tasks
              </span>
            </span>
          </div>
        )}

        {/* Teams To Address Chips */}
        {task.teamsToAddress && (
          <div className="pt-0.5">
            <TeamsToAddressChips teamsToAddress={task.teamsToAddress} size="sm" />
          </div>
        )}

        {/* Dev / Tester Status or QA/Build flags */}
        {(task.developerStatus || task.testerStatus || task.readyForTest !== undefined || task.readyForNextBuild !== undefined) && (
          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-100">
            <DevTesterStatusBadges
              developerStatus={task.developerStatus}
              testerStatus={task.testerStatus}
              size="sm"
            />
            <QAStatusBadges
              readyForTest={task.readyForTest}
              readyForNextBuild={task.readyForNextBuild}
              size="sm"
            />
          </div>
        )}
      </div>

      {/* Footer Section */}
      <div className="pt-2 border-t border-slate-100 space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0">
            {task.reportedBy ? (
              <ReporterBadge reportedBy={task.reportedBy} size="sm" />
            ) : (
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <User className="h-3 w-3" />
                <span className="truncate">
                  {isTeamRole && teamData?.assignedTo ? teamData.assignedTo : 'Unassigned'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <EvidenceLinkButton url={task.screenshotUrl} />
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <Calendar className="h-3 w-3" />
              <span>
                {isTeamRole && teamData?.expectedCompletionDate
                  ? teamData.expectedCompletionDate
                  : task.reportedDate}
              </span>
            </div>
          </div>
        </div>

        {/* Notes preview if team has notes */}
        {isTeamRole && teamData?.notes && (
          <div className="flex items-start gap-1.5 text-[11px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-200 line-clamp-1">
            <MessageSquare className="h-3 w-3 text-slate-400 shrink-0 mt-0.5" />
            <span className="italic truncate">{teamData.notes}</span>
          </div>
        )}

        {/* Quick Advance Button on Team Views */}
        {isTeamRole && onQuickAdvance && teamData?.status !== 'Completed' && (() => {
          const st = teamData?.status || 'Open';
          let btnLabel = 'Start Working';
          let btnColor = 'bg-sky-600 hover:bg-sky-500';
          if (st === 'In Progress') {
            btnLabel = 'Submit for Review';
            btnColor = 'bg-purple-600 hover:bg-purple-500';
          } else if (st === 'Review') {
            btnLabel = 'Approve & Pass';
            btnColor = 'bg-emerald-600 hover:bg-emerald-500';
          }

          const currentAuth = authStatus || { authenticated: true, userRole: activeRole };
          const permission = canUserMoveTask(task, currentAuth, activeRole as TeamStage);

          return (
            <div className="pt-1 flex justify-end">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (!permission.allowed) {
                    alert(permission.reason || 'Only task owner, Team Lead, or Admin can move this task.');
                    return;
                  }
                  onQuickAdvance(task.bugId, activeRole as TeamStage);
                }}
                id={`quick-complete-${task.bugId}`}
                title={permission.allowed ? btnLabel : permission.reason}
                className={`flex items-center gap-1 text-[11px] font-bold text-white px-2.5 py-1 rounded shadow-xs transition-all ${
                  permission.allowed ? btnColor : 'bg-slate-400 cursor-not-allowed opacity-80'
                }`}
              >
                {permission.allowed ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>{btnLabel}</span>
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

