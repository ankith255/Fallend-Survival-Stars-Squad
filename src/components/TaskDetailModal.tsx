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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-xl max-w-4xl w-full p-4 shadow-2xl relative flex flex-col justify-between max-h-[96vh] overflow-hidden">
        
        {/* Modal Top Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 shrink-0">
          <div className="flex items-center space-x-2.5">
            <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              #{task.bugId}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Reported: {task.reportedDate}</span>
              <span className="text-xs text-slate-300">&bull;</span>
              <span className="text-[11px] font-bold text-indigo-600">Stage: {task.currentStage}</span>
              <span className="text-xs text-slate-300">&bull;</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                task.globalStatus === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {task.globalStatus}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-2.5 flex-1 flex flex-col justify-between overflow-y-auto pr-1 text-xs">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            
            {/* LEFT COLUMN (6 cols): Core Bug Info + Badges + Subtasks */}
            <div className="md:col-span-6 space-y-2.5">
              
              {/* Core Bug Description Box */}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Bug className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Bug Description</span>
                  </h3>
                  {isTeamRole && (
                    <span className="text-[9px] font-medium text-slate-400 flex items-center gap-1">
                      <Lock className="h-2.5 w-2.5" /> Read-Only
                    </span>
                  )}
                </div>

                {isTeamRole ? (
                  <p className="text-xs font-medium text-slate-900 leading-snug bg-white p-2 rounded border border-slate-200 shadow-2xs max-h-24 overflow-y-auto">
                    {task.description}
                  </p>
                ) : (
                  <textarea
                    rows={2}
                    value={adminDescription}
                    onChange={(e) => setAdminDescription(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                )}

                {/* Custom Metadata Badges */}
                <div className="grid grid-cols-3 gap-1.5 text-xs pt-1">
                  {task.itemType && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Item Type</span>
                      <ItemTypeBadge itemType={task.itemType} size="sm" />
                    </div>
                  )}
                  {task.typeOfTest && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Test Category</span>
                      <TypeOfTestBadge typeOfTest={task.typeOfTest} size="sm" />
                    </div>
                  )}
                  {task.device && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Device</span>
                      <DeviceBadge device={task.device} size="sm" />
                    </div>
                  )}
                  {task.gameVersion && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Game Build</span>
                      <span className="font-bold text-slate-800 font-mono text-[10px]">{task.gameVersion}</span>
                    </div>
                  )}
                  {task.reportedBy && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Reported By</span>
                      <ReporterBadge reportedBy={task.reportedBy} size="sm" />
                    </div>
                  )}
                  {task.screenshotUrl && (
                    <div className="bg-white p-1.5 rounded border border-slate-200 text-[10px]">
                      <span className="text-slate-400 block font-semibold text-[9px]">Evidence</span>
                      <EvidenceLinkButton url={task.screenshotUrl} />
                    </div>
                  )}
                </div>

                {/* Estimation Pills */}
                <div className="flex items-center justify-between bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                    <Zap className="h-3 w-3 text-indigo-600" /> Story Points:
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 5, 8, 13].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setStoryPoints(pts)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                          storyPoints === pts
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {pts}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sub-Tasks Breakdown */}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                  <div className="flex items-center gap-1.5">
                    <ListTodo className="h-3.5 w-3.5 text-indigo-600" />
                    <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-800">
                      Sub-Tasks Breakdown
                    </h3>
                  </div>
                  <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {subTasks.filter((s) => s.status === 'Completed').length} / {subTasks.length} Done
                  </span>
                </div>

                {subTasks.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                    {subTasks.map((sub) => (
                      <div
                        key={sub.id}
                        className={`flex items-center justify-between p-1.5 rounded border text-[11px] transition-all ${
                          sub.status === 'Completed'
                            ? 'bg-emerald-50/60 border-emerald-200 text-slate-500 line-through'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={sub.status === 'Completed'}
                            onChange={() => handleToggleSubTask(sub.id)}
                            className="rounded text-indigo-600 h-3.5 w-3.5 focus:ring-indigo-500 cursor-pointer"
                          />
                          <span className="font-medium truncate">{sub.title}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {sub.assignedTeam && (
                            <span className="px-1 py-0.2 bg-slate-100 text-slate-700 font-semibold text-[9px] rounded border border-slate-200">
                              {sub.assignedTeam}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteSubTask(sub.id)}
                            className="p-0.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Sub-task */}
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    placeholder="Add small sub-task..."
                    value={newSubTaskTitle}
                    onChange={(e) => setNewSubTaskTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubTask())}
                    className="flex-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={newSubTaskTeam}
                    onChange={(e) => setNewSubTaskTeam(e.target.value as TeamStage)}
                    className="bg-white border border-slate-200 rounded px-1.5 py-1 text-xs text-slate-800 font-medium"
                  >
                    {TEAMS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAddSubTask()}
                    disabled={!newSubTaskTitle.trim()}
                    className="py-1 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded shadow-2xs flex items-center justify-center gap-1 transition-all disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Pipeline Stage Handoff Mini-Grid */}
              <div className="space-y-1">
                <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Pipeline Stage Handoff & Notes</span>
                </h3>

                <div className="grid grid-cols-3 gap-1.5">
                  {TEAMS.map((tName) => {
                    const key = tName === 'Back-end' ? 'backend' : (tName.toLowerCase() as keyof BugTask);
                    const tData = (task[key as keyof BugTask] as any) || {};
                    const isCurrentActive = task.currentStage === tName;
                    const isCompleted = tData.status === 'Completed';

                    return (
                      <div
                        key={tName}
                        className={`p-1.5 rounded border text-[10px] flex flex-col justify-between transition-all ${
                          isCurrentActive
                            ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500'
                            : isCompleted
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-slate-50/50 border-slate-200 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{tName}</span>
                          {isCompleted && <CheckCircle2 className="h-3 w-3 text-green-600" />}
                          {isCurrentActive && !isCompleted && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping"></span>
                          )}
                        </div>
                        <p className="text-[9px] text-slate-500 truncate">
                          {tData.assignedTo || 'Unassigned'}
                        </p>
                        {tData.notes && (
                          <p className="text-[9px] text-slate-700 italic truncate bg-white px-1 rounded border border-slate-200">
                            "{tData.notes}"
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN (6 cols): Active Team Edit Form + Quality Checklist + Decision Gates */}
            <div className="md:col-span-6 space-y-2.5">
              
              {/* Active Team Form */}
              {isTeamRole && (
                <div className="p-2.5 rounded-lg bg-white border border-indigo-300 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                    <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5" />
                      <span>Form: {activeRole}</span>
                    </h3>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700">
                      Editable
                    </span>
                  </div>

                  {!movePermission.allowed && (
                    <div className="p-1.5 bg-amber-50 border border-amber-200 text-amber-900 rounded flex items-center gap-1.5 text-[10px] font-medium">
                      <Lock className="h-3 w-3 text-amber-600 shrink-0" />
                      <span>{movePermission.reason}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {/* Assigned To */}
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="block text-[10px] font-bold text-slate-700">Assigned To</label>
                        {authStatus?.user?.name && (
                          <button
                            type="button"
                            onClick={() => setAssignedTo(authStatus.user?.name || authStatus.user?.email || activeRole)}
                            className="text-[9px] font-bold text-indigo-600 hover:underline cursor-pointer"
                          >
                            Claim
                          </button>
                        )}
                      </div>
                      <select
                        value={assignedTo || 'Unassigned'}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            const customName = prompt('Enter developer / assignee name:');
                            if (customName && customName.trim()) setAssignedTo(customName.trim());
                          } else {
                            setAssignedTo(e.target.value);
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-semibold focus:outline-none focus:border-indigo-500"
                      >
                        <option value="Unassigned">-- Unassigned --</option>
                        {authStatus?.user?.name && (
                          <option value={authStatus.user.name}>⚡ Myself ({authStatus.user.name})</option>
                        )}
                        <optgroup label="Team Members">
                          {devTeamOptions.map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </optgroup>
                        <option value="__custom__">➕ Custom...</option>
                      </select>
                    </div>

                    {/* Status */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as TeamStatus)}
                        className={`w-full bg-slate-50 border rounded px-2 py-1 text-xs font-bold focus:outline-none ${
                          status === 'Completed' ? 'border-green-500 text-green-700' :
                          status === 'Review' ? 'border-purple-500 text-purple-700' :
                          status === 'In Progress' ? 'border-amber-500 text-amber-700' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Review">Review</option>
                        <option value="Completed">Completed & Pass</option>
                      </select>
                    </div>
                  </div>

                  {/* Quality Checklist */}
                  <div className="p-2 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-purple-600" /> Checklist
                      </span>
                      <span className="text-[9px] font-bold text-purple-800">
                        {[reviewChecklist.codeReviewed, reviewChecklist.functionalTested, reviewChecklist.uiUxSignedOff, reviewChecklist.qaRegressionCleared].filter(Boolean).length}/4 Verified
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      <label className="flex items-center gap-1.5 p-1 rounded bg-white border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewChecklist.codeReviewed}
                          onChange={(e) => setReviewChecklist((p) => ({ ...p, codeReviewed: e.target.checked }))}
                          className="rounded text-purple-600 h-3 w-3"
                        />
                        <span className="font-medium text-slate-800 truncate">1. Code Standards</span>
                      </label>
                      <label className="flex items-center gap-1.5 p-1 rounded bg-white border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewChecklist.functionalTested}
                          onChange={(e) => setReviewChecklist((p) => ({ ...p, functionalTested: e.target.checked }))}
                          className="rounded text-purple-600 h-3 w-3"
                        />
                        <span className="font-medium text-slate-800 truncate">2. Functionality</span>
                      </label>
                      <label className="flex items-center gap-1.5 p-1 rounded bg-white border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewChecklist.uiUxSignedOff}
                          onChange={(e) => setReviewChecklist((p) => ({ ...p, uiUxSignedOff: e.target.checked }))}
                          className="rounded text-purple-600 h-3 w-3"
                        />
                        <span className="font-medium text-slate-800 truncate">3. UI/UX Signed Off</span>
                      </label>
                      <label className="flex items-center gap-1.5 p-1 rounded bg-white border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewChecklist.qaRegressionCleared}
                          onChange={(e) => setReviewChecklist((p) => ({ ...p, qaRegressionCleared: e.target.checked }))}
                          className="rounded text-purple-600 h-3 w-3"
                        />
                        <span className="font-medium text-slate-800 truncate">4. QA Cleared</span>
                      </label>
                    </div>
                  </div>

                  {/* Resolution Notes */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Team Notes / Handoff</label>
                    <textarea
                      rows={2}
                      placeholder="Handoff details, technical specs for next team..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Admin Overrides (If Admin) */}
              {!isTeamRole && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-700 block">Admin Stage Controls</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-600 mb-0.5">Priority</label>
                      <select
                        value={adminPriority}
                        onChange={(e) => setAdminPriority(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded p-1 text-xs text-slate-800"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-600 mb-0.5">Current Stage</label>
                      <select
                        value={adminCurrentStage}
                        onChange={(e) => setAdminCurrentStage(e.target.value as any)}
                        className="w-full bg-white border border-slate-200 rounded p-1 text-xs font-bold text-indigo-600"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-600 mb-0.5">Global Status</label>
                      <select
                        value={adminGlobalStatus}
                        onChange={(e) => setAdminGlobalStatus(e.target.value as any)}
                        className="w-full bg-white border border-slate-200 rounded p-1 text-xs font-bold"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Review">Review</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Testing / QA Decision Gate */}
              {(activeRole === 'Testing' || (activeRole as string) === 'Tester' || activeRole === 'Admin' || task.currentStage === 'Testing') && (
                <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-300 space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-emerald-200">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-900 flex items-center gap-1">
                      <FlaskConical className="h-3.5 w-3.5 text-emerald-700" /> Testing QA Review Gate
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">QA Gate</span>
                  </div>

                  <textarea
                    rows={1}
                    placeholder="Tester feedback notes..."
                    value={testerFeedbackNote}
                    onChange={(e) => setTesterFeedbackNote(e.target.value)}
                    className="w-full bg-white border border-emerald-300 rounded p-1.5 text-xs text-slate-800 focus:outline-none resize-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSendBackToDev}
                      disabled={isSaving}
                      className="py-1 px-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Send Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleMakeItFixed}
                      disabled={isSaving}
                      className="py-1 px-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Pass QA & Release</span>
                    </button>
                  </div>
                </div>
              )}

            </div>

          </div>

          {/* Action Footer Buttons */}
          <div className="flex items-center justify-between pt-2 mt-2.5 border-t border-slate-200 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <span>Saving...</span>
              ) : saveSuccess ? (
                <span className="flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" />
                  <span>Saved!</span>
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <Save className="h-3.5 w-3.5" />
                  <span>Save & Sync</span>
                </span>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );

};
