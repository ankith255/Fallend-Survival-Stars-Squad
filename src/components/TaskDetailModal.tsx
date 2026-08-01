import React, { useState, useEffect } from 'react';
import {
  X,
  Bug,
  Calendar,
  User,
  CheckCircle2,
  Clock,
  MessageSquare,
  ShieldAlert,
  ArrowRight,
  Layers,
  Save,
  Check,
  AlertCircle,
  Lock,
  Undo2,
  RotateCcw,
  Send,
  FlaskConical,
  ShieldCheck,
  ListTodo,
  Plus,
  Trash2,
  UserCheck,
  Zap,
} from 'lucide-react';
import { BugTask, TeamStage, TeamStatus, GlobalStatus, CurrentStage, SubTask, AuthStatus, TeamFieldData } from '../types';
import { TEAMS, TEAM_COLORS, PIPELINE_STAGES, TEAM_ROSTERS, TEAM_ROSTERS_BY_KEY } from '../constants';
import { canUserMoveTask } from '../utils/permissions';
import { fetchUserRoster } from '../services/api';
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

const DEFAULT_DEV_MEMBERS = [
  'Sarah Connor',
  'Alex Mercer',
  'Elena Rostova',
  'David Miller',
  'Marcus Vance',
  'Liam Chen',
  'Anki Delta',
];

interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: BugTask | null;
  activeRole: 'Admin' | TeamStage | 'SheetExplorer' | string;
  authStatus?: AuthStatus;
  onSave: (bugId: string, updateData: any) => Promise<void>;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  isOpen,
  onClose,
  task,
  activeRole,
  authStatus,
  onSave,
}) => {
  const isTeamRole = activeRole !== 'Admin' && activeRole !== 'SheetExplorer';
  const teamKey = isTeamRole
    ? (activeRole === 'Back-end' ? 'backend' : (activeRole.toLowerCase() as keyof BugTask))
    : null;

  // Local state for active team or admin edits
  const [assignedTo, setAssignedTo] = useState('');
  const [expectedCompletionDate, setExpectedCompletionDate] = useState('');
  const [status, setStatus] = useState<TeamStatus>('Pending');
  const [notes, setNotes] = useState('');

  // Tester specific workflow states
  const [sendBackTargetTeam, setSendBackTargetTeam] = useState<TeamStage>('Unity');
  const [testerFeedbackNote, setTesterFeedbackNote] = useState('');

  // Admin Release Acceptance states
  const [adminReleaseNotes, setAdminReleaseNotes] = useState('');
  const [targetRejectStage, setTargetRejectStage] = useState<CurrentStage>('Testing');

  // Admin specific overrides
  const [adminDescription, setAdminDescription] = useState('');
  const [adminPriority, setAdminPriority] = useState('Medium');
  const [adminCurrentStage, setAdminCurrentStage] = useState<CurrentStage>('Design');
  const [adminGlobalStatus, setAdminGlobalStatus] = useState<GlobalStatus>('Open');
  const [storyPoints, setStoryPoints] = useState<number>(3);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Review Checklist state
  const [reviewChecklist, setReviewChecklist] = useState({
    codeReviewed: false,
    functionalTested: false,
    uiUxSignedOff: false,
    qaRegressionCleared: false,
  });

  // Sub-tasks state
  const [subTasks, setSubTasks] = useState<SubTask[]>([]);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState('');
  const [newSubTaskTeam, setNewSubTaskTeam] = useState<TeamStage>('Unity');
  const [newSubTaskOwner, setNewSubTaskOwner] = useState('');

  // Roster users state for assignedTo dropdown
  const [rosterUsers, setRosterUsers] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      fetchUserRoster()
        .then((res) => {
          if (res.users && res.users.length > 0) {
            const names = res.users
              .filter((u) => u.status === 'Active')
              .map((u) => u.email.split('@')[0]);
            setRosterUsers(names);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  const teamSpecificMembers = isTeamRole && activeRole
    ? (TEAM_ROSTERS[activeRole] || TEAM_ROSTERS_BY_KEY[activeRole.toLowerCase()] || DEFAULT_DEV_MEMBERS)
    : DEFAULT_DEV_MEMBERS;

  const devTeamOptions = Array.from(
    new Set([
      ...teamSpecificMembers,
      ...rosterUsers,
      ...(authStatus?.user?.name ? [authStatus.user.name] : []),
      ...(assignedTo && assignedTo !== 'Unassigned' ? [assignedTo] : []),
    ])
  ).filter(Boolean);

  // Quick Pick Up Task state
  const [pickupTeam, setPickupTeam] = useState<TeamStage>(
    isTeamRole && (activeRole as string) !== 'SheetExplorer' ? (activeRole as TeamStage) : 'Unity'
  );
  const [pickupPerson, setPickupPerson] = useState('');

  useEffect(() => {
    if (task) {
      setSubTasks(task.subTasks || []);
      if (isTeamRole && teamKey) {
        const teamData = (task[teamKey as keyof BugTask] as any) || {};
        setAssignedTo(teamData.assignedTo || '');
        setExpectedCompletionDate(teamData.expectedCompletionDate || '');
        setStatus(teamData.status || 'Pending');
        setNotes(teamData.notes || '');

        // Initialize review checklist based on notes or status
        const n = teamData.notes || '';
        setReviewChecklist({
          codeReviewed: n.includes('[x] Code') || teamData.status === 'Completed' || teamData.status === 'Review',
          functionalTested: n.includes('[x] Functional') || teamData.status === 'Completed' || teamData.status === 'Review',
          uiUxSignedOff: n.includes('[x] UI/UX') || teamData.status === 'Completed',
          qaRegressionCleared: n.includes('[x] QA') || teamData.status === 'Completed',
        });
      }

      setAdminDescription(task.description);
      setAdminPriority(task.priority || 'Medium');
      setAdminCurrentStage(task.currentStage);
      setAdminGlobalStatus(task.globalStatus);
      setStoryPoints(task.storyPoints !== undefined ? task.storyPoints : 3);
      if (task.testerNote) setTesterFeedbackNote(task.testerNote);
    }
  }, [task, activeRole]);

  if (!isOpen || !task) return null;

  const handleAddSubTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newSubTaskTitle.trim() || !task) return;
    const newSub: SubTask = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title: newSubTaskTitle.trim(),
      assignedTeam: newSubTaskTeam,
      assignedTo: newSubTaskOwner.trim() || (activeRole !== 'Admin' ? activeRole : 'Unassigned'),
      status: 'Pending',
      createdBy: activeRole,
      createdDate: new Date().toISOString().split('T')[0],
    };
    const updated = [...subTasks, newSub];
    setSubTasks(updated);
    setNewSubTaskTitle('');
    setNewSubTaskOwner('');
    try {
      await onSave(task.bugId, { subTasks: updated });
    } catch (err) {
      console.error('Failed to save subtask:', err);
    }
  };

  const handleToggleSubTask = async (subId: string) => {
    if (!task) return;
    const updated = subTasks.map((s) => {
      if (s.id === subId) {
        const nextStatus: SubTask['status'] =
          s.status === 'Pending' ? 'In Progress' : s.status === 'In Progress' ? 'Completed' : 'Pending';
        return { ...s, status: nextStatus };
      }
      return s;
    });
    setSubTasks(updated);
    try {
      await onSave(task.bugId, { subTasks: updated });
    } catch (err) {
      console.error('Failed to toggle subtask:', err);
    }
  };

  const handleDeleteSubTask = async (subId: string) => {
    if (!task) return;
    const updated = subTasks.filter((s) => s.id !== subId);
    setSubTasks(updated);
    try {
      await onSave(task.bugId, { subTasks: updated });
    } catch (err) {
      console.error('Failed to delete subtask:', err);
    }
  };

  const handlePickUpTask = async (targetTeam: TeamStage, assigneeName?: string) => {
    if (!task) return;
    setIsSaving(true);
    try {
      await onSave(task.bugId, {
        assignToTeam: targetTeam,
        assignedTo: assigneeName || (activeRole !== 'Admin' ? activeRole : 'Assigned'),
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Pickup task failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendBackToDev = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      await onSave(task.bugId, {
        testerAction: 'SEND_BACK',
        targetTeam: sendBackTargetTeam,
        testerNote: testerFeedbackNote || 'Tester rejected & sent back for dev revisions.',
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Send back failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleMakeItFixed = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      await onSave(task.bugId, {
        testerAction: 'MAKE_FIXED',
        testerNote: testerFeedbackNote || 'Verified fix & Passed QA review.',
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Make it fixed failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAcceptRelease = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      await onSave(task.bugId, {
        adminAction: 'ACCEPT_RELEASE',
        notes: adminReleaseNotes || 'Release accepted & approved by Admin.',
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Release acceptance failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRejectRelease = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      await onSave(task.bugId, {
        adminAction: 'REJECT_RELEASE',
        targetStage: targetRejectStage,
        notes: adminReleaseNotes || 'Returned from release acceptance.',
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Release rejection failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const currentAuth: AuthStatus = authStatus || { authenticated: true, userRole: activeRole as any };
  const movePermission = canUserMoveTask(
    task,
    currentAuth,
    isTeamRole ? (activeRole as TeamStage) : undefined
  );

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    // Permission enforcement: verify if non-admin/lead user has rights to change task status
    if (isTeamRole && teamKey) {
      const initialStatus = (task[teamKey as keyof BugTask] as TeamFieldData | undefined)?.status || 'Pending';
      if (status !== initialStatus && !movePermission.allowed) {
        alert(movePermission.reason || 'Only task owner, Team Lead, or Admin can move task status.');
        setIsSaving(false);
        return;
      }
    }

    try {
      const updateData: any = {};

      if (isTeamRole && teamKey) {
        // Construct notes including checklist tags if any checked
        const checklistSummary = [
          reviewChecklist.codeReviewed ? '[x] Code Reviewed' : '[ ] Code Reviewed',
          reviewChecklist.functionalTested ? '[x] Functional Tested' : '[ ] Functional Tested',
          reviewChecklist.uiUxSignedOff ? '[x] UI/UX Signed Off' : '[ ] UI/UX Signed Off',
          reviewChecklist.qaRegressionCleared ? '[x] QA Cleared' : '[ ] QA Cleared',
        ].join(' | ');

        const cleanNotes = notes.replace(/(\[x\]|\[ \]).*?(\||$)/g, '').trim();
        const finalNotes = cleanNotes
          ? `${cleanNotes} \n[Checklist: ${checklistSummary}]`
          : `[Checklist: ${checklistSummary}]`;

        updateData[teamKey] = {
          assignedTo,
          expectedCompletionDate,
          status,
          notes: finalNotes,
        };
      } else {
        // Admin edits
        updateData.description = adminDescription;
        updateData.priority = adminPriority;
        updateData.currentStage = adminCurrentStage;
        updateData.globalStatus = adminGlobalStatus;
      }

      updateData.storyPoints = storyPoints;

      await onSave(task.bugId, updateData);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } catch (err) {
      console.error('Save failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-lg max-w-3xl w-full p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
        
        {/* Modal Top Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-sm font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
              #{task.bugId}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Reported: {task.reportedDate}</span>
                <span className="text-xs text-slate-300">&bull;</span>
                <span className="text-xs font-bold text-indigo-600">Stage: {task.currentStage}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-6">
          
          {/* SECTION 1: CORE BUG DETAILS */}
          <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
                <Bug className="h-4 w-4 text-indigo-600" />
                <span>Core Bug Description & Metadata</span>
              </h3>
              {isTeamRole && (
                <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  <span>Read-Only Context</span>
                </span>
              )}
            </div>

            {isTeamRole ? (
              <p className="text-sm font-medium text-slate-900 leading-relaxed bg-white p-3 rounded border border-slate-200 shadow-sm">
                {task.description}
              </p>
            ) : (
              <textarea
                rows={2}
                value={adminDescription}
                onChange={(e) => setAdminDescription(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            )}

            {/* Custom Google Sheet Fields Badge Grid */}
            {(task.reportedBy || task.device || task.gameVersion || task.screenshotUrl || task.developerStatus || task.testerStatus || task.teamsToAddress || task.itemType || task.readyForTest !== undefined || task.readyForNextBuild !== undefined || task.typeOfTest) && (
              <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {task.itemType && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Classification</span>
                    <ItemTypeBadge itemType={task.itemType} size="sm" />
                  </div>
                )}
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1 col-span-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3 text-indigo-600 fill-indigo-500" />
                      <span>Bug Estimation (Story Points)</span>
                    </span>
                    <span className="font-bold text-indigo-600">{storyPoints} pts</span>
                  </span>
                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    {[1, 2, 3, 5, 8, 13, 21].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setStoryPoints(pts)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                          storyPoints === pts
                            ? 'bg-indigo-600 text-white shadow-2xs scale-105'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {pts}
                      </button>
                    ))}
                  </div>
                </div>
                {task.typeOfTest && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Type of Test</span>
                    <TypeOfTestBadge typeOfTest={task.typeOfTest} size="sm" />
                  </div>
                )}
                {task.reportedBy && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Reported By</span>
                    <ReporterBadge reportedBy={task.reportedBy} size="sm" />
                  </div>
                )}
                {task.device && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Device Hardware</span>
                    <DeviceBadge device={task.device} size="sm" />
                  </div>
                )}
                {task.teamsToAddress && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1 col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Teams To Address</span>
                    <TeamsToAddressChips teamsToAddress={task.teamsToAddress} size="sm" />
                  </div>
                )}
                {task.gameVersion && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Game Build</span>
                    <span className="font-semibold text-slate-800 font-mono text-[11px] truncate block">{task.gameVersion}</span>
                  </div>
                )}
                {(task.readyForTest !== undefined || task.readyForNextBuild !== undefined) && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">QA & Build Release</span>
                    <QAStatusBadges readyForTest={task.readyForTest} readyForNextBuild={task.readyForNextBuild} size="sm" />
                  </div>
                )}
                {(task.developerStatus || task.testerStatus) && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1 col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Resolution Status</span>
                    <DevTesterStatusBadges developerStatus={task.developerStatus} testerStatus={task.testerStatus} size="sm" />
                  </div>
                )}
                {task.screenshotUrl && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-1 col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Proof Screenshots / Video Links</span>
                    <EvidenceLinkButton url={task.screenshotUrl} />
                  </div>
                )}
              </div>
            )}

            {/* Developer & Tester Notes if present */}
            {(task.developerNote || task.testerNote) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                {task.developerNote && (
                  <div className="bg-blue-50/50 p-2.5 rounded border border-blue-200">
                    <span className="text-[10px] font-bold uppercase text-blue-700 block mb-0.5">Developer Note</span>
                    <p className="text-slate-700 italic">{task.developerNote}</p>
                  </div>
                )}
                {task.testerNote && (
                  <div className="bg-emerald-50/50 p-2.5 rounded border border-emerald-200">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block mb-0.5">Tester Note</span>
                    <p className="text-slate-700 italic">{task.testerNote}</p>
                  </div>
                )}
              </div>
            )}

            {/* QUICK PICK UP / ASSIGN TASK BAR (For Unassigned or New Bugs logged by Tester/Admin) */}
            {(task.currentStage === 'Admin' || task.currentStage === 'Pending Assignment') && (
              <div className="p-3.5 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 border border-indigo-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-indigo-700" />
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Pick Up or Assign Task to Team
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    Awaiting Team Assignment
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Select a target department to assign this task and move it directly into their active Kanban column:
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {TEAMS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handlePickUpTask(t, activeRole !== 'Admin' ? activeRole : '')}
                      disabled={isSaving}
                      className="px-3 py-1.5 bg-white hover:bg-indigo-600 hover:text-white text-indigo-800 border border-indigo-200 rounded-lg text-xs font-bold shadow-2xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <ArrowRight className="h-3 w-3" />
                      <span>Assign to {t}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* SUB-TASKS & BREAKDOWN SECTION (Small tasks on top of big task) */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <ListTodo className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Sub-Tasks Breakdown (Small Tasks on Big Task)
                  </h3>
                </div>
                <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                  {subTasks.filter((s) => s.status === 'Completed').length} / {subTasks.length} Done
                </span>
              </div>

              {/* Progress Bar */}
              {subTasks.length > 0 && (
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-600 h-full transition-all duration-300"
                    style={{
                      width: `${(subTasks.filter((s) => s.status === 'Completed').length / subTasks.length) * 100}%`,
                    }}
                  />
                </div>
              )}

              {/* Sub-Tasks List */}
              {subTasks.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {subTasks.map((sub) => (
                    <div
                      key={sub.id}
                      className={`flex items-center justify-between p-2 rounded-lg border text-xs transition-all ${
                        sub.status === 'Completed'
                          ? 'bg-emerald-50/60 border-emerald-200 text-slate-500 line-through'
                          : sub.status === 'In Progress'
                          ? 'bg-amber-50/60 border-amber-200 text-slate-800'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={sub.status === 'Completed'}
                          onChange={() => handleToggleSubTask(sub.id)}
                          className="rounded text-indigo-600 h-4 w-4 focus:ring-indigo-500 cursor-pointer"
                        />
                        <span className="font-medium truncate">{sub.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {sub.assignedTeam && (
                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px] rounded border border-slate-200">
                            {sub.assignedTeam}
                          </span>
                        )}
                        {sub.assignedTo && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            @{sub.assignedTo}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteSubTask(sub.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Delete sub-task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  No small sub-tasks logged yet. Break down this task below.
                </p>
              )}

              {/* Add New Sub-task Form */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 border-t border-slate-200/80">
                <input
                  type="text"
                  placeholder="Small task title (e.g. Fix shader glitch, update API payload)..."
                  value={newSubTaskTitle}
                  onChange={(e) => setNewSubTaskTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubTask())}
                  className="sm:col-span-6 bg-white border border-slate-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
                <select
                  value={newSubTaskTeam}
                  onChange={(e) => setNewSubTaskTeam(e.target.value as TeamStage)}
                  className="sm:col-span-3 bg-white border border-slate-200 rounded p-2 text-xs text-slate-800 font-medium"
                >
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddSubTask()}
                  disabled={!newSubTaskTitle.trim()}
                  className="sm:col-span-3 py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded shadow-2xs flex items-center justify-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Sub-Task</span>
                </button>
              </div>
            </div>

            {/* Admin Overrides Bar */}
            {!isTeamRole && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Priority</label>
                  <select
                    value={adminPriority}
                    onChange={(e) => setAdminPriority(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-2 text-xs text-slate-800"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Current Stage</label>
                  <select
                    value={adminCurrentStage}
                    onChange={(e) => setAdminCurrentStage(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded p-2 text-xs text-slate-800 font-bold text-indigo-600"
                  >
                    {PIPELINE_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Global Status</label>
                  <select
                    value={adminGlobalStatus}
                    onChange={(e) => setAdminGlobalStatus(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded p-2 text-xs text-slate-800 font-bold"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">Review</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: SEQUENTIAL WORKFLOW HISTORY */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              <span>Pipeline Stage Handoff & Notes</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {TEAMS.map((tName) => {
                const key = tName === 'Back-end' ? 'backend' : (tName.toLowerCase() as keyof BugTask);
                const tData = (task[key as keyof BugTask] as any) || {};
                const isCurrentActive = task.currentStage === tName;
                const isCompleted = tData.status === 'Completed';

                return (
                  <div
                    key={tName}
                    className={`p-2.5 rounded border text-xs flex flex-col justify-between transition-all ${
                      isCurrentActive
                        ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500'
                        : isCompleted
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-slate-50/50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-900">{tName}</span>
                        {isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />}
                        {isCurrentActive && !isCompleted && (
                          <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping"></span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {tData.assignedTo ? tData.assignedTo : 'Unassigned'}
                      </p>
                      {tData.notes ? (
                        <p className="text-[10px] text-slate-700 italic mt-1 bg-white p-1 rounded border border-slate-200 line-clamp-3">
                          "{tData.notes}"
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-400 mt-1 italic">No notes</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: ACTIVE TEAM EDITABLE FIELDS */}
          {isTeamRole && (
            <div className="p-4 rounded bg-white border border-indigo-300 space-y-4 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <span>Active Team Form: {activeRole}</span>
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">
                  Editable Fields
                </span>
              </div>

              {!movePermission.allowed && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 text-amber-900 rounded-lg flex items-start gap-2.5 text-xs font-medium">
                  <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-amber-900 block">Status Movement Restricted</span>
                    <p className="text-[11px] text-amber-800 leading-snug">{movePermission.reason}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Assigned To Dropdown */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      [Team]_Assigned_To
                    </label>
                    {authStatus?.user?.name && (
                      <button
                        type="button"
                        onClick={() => setAssignedTo(authStatus.user?.name || authStatus.user?.email || activeRole)}
                        className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer flex items-center gap-1"
                        title="Claim this task for yourself"
                      >
                        <UserCheck className="h-3 w-3" />
                        <span>Claim Task</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={assignedTo || 'Unassigned'}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        const customName = prompt('Enter developer / assignee name:');
                        if (customName && customName.trim()) {
                          setAssignedTo(customName.trim());
                        }
                      } else {
                        setAssignedTo(e.target.value);
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-indigo-500 focus:bg-white"
                  >
                    <option value="Unassigned">-- Unassigned --</option>
                    {authStatus?.user?.name && (
                      <option value={authStatus.user.name}>
                        ⚡ Myself ({authStatus.user.name})
                      </option>
                    )}
                    <optgroup label="Dev Team Members">
                      {devTeamOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                    <option value="__custom__">➕ Custom Name...</option>
                  </select>
                </div>

                {/* Expected Completion Date */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Expected Completion Date
                  </label>
                  <input
                    type="date"
                    value={expectedCompletionDate}
                    onChange={(e) => setExpectedCompletionDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>

                {/* Team Status */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    [Team]_Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TeamStatus)}
                    className={`w-full bg-slate-50 border rounded p-2 text-xs font-bold focus:outline-none ${
                      status === 'Completed'
                        ? 'border-green-500 text-green-700'
                        : status === 'Review'
                        ? 'border-purple-500 text-purple-700'
                        : status === 'In Progress'
                        ? 'border-amber-500 text-amber-700'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">Review</option>
                    <option value="Completed">Completed & Pass to Next Stage</option>
                  </select>
                </div>
              </div>

              {/* Interactive Review & Quality Checklist */}
              <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Review & Quality Verification Checklist
                    </span>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                    {
                      [
                        reviewChecklist.codeReviewed,
                        reviewChecklist.functionalTested,
                        reviewChecklist.uiUxSignedOff,
                        reviewChecklist.qaRegressionCleared,
                      ].filter(Boolean).length
                    }
                    /4 Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2 rounded bg-white border border-slate-200 cursor-pointer hover:bg-purple-50/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewChecklist.codeReviewed}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setReviewChecklist((prev) => ({ ...prev, codeReviewed: checked }));
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
                    />
                    <span className="font-medium text-slate-800">1. Code & Technical Standards Reviewed</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded bg-white border border-slate-200 cursor-pointer hover:bg-purple-50/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewChecklist.functionalTested}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setReviewChecklist((prev) => ({ ...prev, functionalTested: checked }));
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
                    />
                    <span className="font-medium text-slate-800">2. Acceptance Criteria & Functionality Tested</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded bg-white border border-slate-200 cursor-pointer hover:bg-purple-50/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewChecklist.uiUxSignedOff}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setReviewChecklist((prev) => ({ ...prev, uiUxSignedOff: checked }));
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
                    />
                    <span className="font-medium text-slate-800">3. UI/UX & Asset Quality Signed Off</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded bg-white border border-slate-200 cursor-pointer hover:bg-purple-50/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewChecklist.qaRegressionCleared}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setReviewChecklist((prev) => ({ ...prev, qaRegressionCleared: checked }));
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
                    />
                    <span className="font-medium text-slate-800">4. QA Build & Regression Cleared</span>
                  </label>
                </div>
              </div>

              {/* Team Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  [Team]_Notes & Resolution Details
                </label>
                <textarea
                  rows={3}
                  placeholder="Handoff details, technical notes, or specs for subsequent teams..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* SECTION 4: TESTING TEAM WORKFLOW REVIEW GATE */}
          {(activeRole === 'Testing' || (activeRole as string) === 'Tester' || activeRole === 'Admin' || task.currentStage === 'Testing') && (
            <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-300 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-200">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Testing Team Review & Decision Gate
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                  QA Stage Gate
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                  Tester Verification & Rejection Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Provide test feedback, reproduction steps if sending back, or verification summary..."
                  value={testerFeedbackNote}
                  onChange={(e) => setTesterFeedbackNote(e.target.value)}
                  className="w-full bg-white border border-emerald-300 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Send Back Section */}
                <div className="p-3 bg-white rounded-lg border border-rose-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-800 flex items-center gap-1">
                      <Undo2 className="h-3.5 w-3.5" /> Send Back to Dev
                    </span>
                    <select
                      value={sendBackTargetTeam}
                      onChange={(e) => setSendBackTargetTeam(e.target.value as TeamStage)}
                      className="text-xs font-semibold px-2 py-1 bg-rose-50 border border-rose-200 rounded text-rose-800"
                    >
                      <option value="Unity">Unity Team</option>
                      <option value="Back-end">Back-end Team</option>
                      <option value="UIUX">UIUX Team</option>
                      <option value="Art">Art Team</option>
                      <option value="Design">Design Team</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendBackToDev}
                    disabled={isSaving}
                    className="w-full py-1.5 px-3 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded shadow-2xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Send Back to {sendBackTargetTeam}</span>
                  </button>
                </div>

                {/* Make Fixed / Pass QA Section */}
                <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-2 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Pass QA & Forward
                    </span>
                    <span className="text-[10px] text-emerald-700 font-medium">To Release Acceptance</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleMakeItFixed}
                    disabled={isSaving}
                    className="w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded shadow-2xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Make it Fixed & Pass to Release</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: ADMIN RELEASE ACCEPTANCE GATE */}
          {(activeRole === 'Admin' || task.currentStage === 'Ready for Release') && (
            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-300 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Admin Final Release Acceptance Gate
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                  Release Approval
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-900 mb-1">
                  Admin Acceptance / Release Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Enter release approval notes, build tag, or rejection reasoning..."
                  value={adminReleaseNotes}
                  onChange={(e) => setAdminReleaseNotes(e.target.value)}
                  className="w-full bg-white border border-amber-300 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-amber-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleRejectRelease}
                  disabled={isSaving}
                  className="py-1.5 px-4 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
                  <span>Reject Release & Send Back</span>
                </button>

                <button
                  type="button"
                  onClick={handleAcceptRelease}
                  disabled={isSaving}
                  className="py-1.5 px-5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded shadow-2xs flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Approve & Complete Release Acceptance</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Footer Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-50"
            >
              {isSaving ? (
                <span>Saving...</span>
              ) : saveSuccess ? (
                <span className="flex items-center gap-1.5">
                  <Check className="h-4 w-4" />
                  <span>Saved!</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Save className="h-4 w-4" />
                  <span>Save Changes & Sync</span>
                </span>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
