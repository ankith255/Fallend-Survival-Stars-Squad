import { BugTask, AuthStatus } from '../types';

export interface PermissionResult {
  allowed: boolean;
  reason?: string;
  isOwner?: boolean;
  isAdminOrLead?: boolean;
  ownerName?: string;
}

/**
 * Validates whether the logged-in user has permission to move, advance, or update a task's status.
 *
 * Rules:
 * 1. Admin or Lead role: ALWAYS allowed to move or edit any task.
 * 2. Task Owner: The user assigned to the task (`assignedTo`) for the current team/stage.
 * 3. Unassigned / Pick Up: If the task is unassigned or assigned to their team, a team member can pick it up/move it.
 * 4. Otherwise: Restricted to Task Owner, Team Lead, or Admin.
 */
export function canUserMoveTask(
  task: BugTask,
  authStatus: AuthStatus,
  activeRole?: string
): PermissionResult {
  const role = authStatus.userRole || 'Admin';
  const isAdminOrLead = role === 'Admin' || role === 'Lead';

  // Admin or Team Lead always allowed
  if (isAdminOrLead) {
    return { allowed: true, isAdminOrLead: true };
  }

  const isTestingUser = ['Testing', 'Tester', 'QA'].includes(role);
  const userTeam = isTestingUser ? 'Testing' : role;
  const targetStage = activeRole || task.currentStage;

  const teamKey = targetStage === 'Back-end' ? 'backend' : (targetStage.toLowerCase() as keyof BugTask);
  const teamData = (task[teamKey as keyof BugTask] as any) || {};

  const assignedTo = teamData.assignedTo || task.admin?.assignedTo || '';
  const userName = authStatus.user?.name || authStatus.user?.email || '';

  // Check if assignedTo matches logged in user
  const isDirectOwner =
    assignedTo &&
    assignedTo !== 'Unassigned' &&
    assignedTo !== 'Admin' &&
    (userName.toLowerCase().includes(assignedTo.toLowerCase()) ||
      assignedTo.toLowerCase().includes(userName.toLowerCase()) ||
      (authStatus.user?.email && authStatus.user.email.toLowerCase().includes(assignedTo.toLowerCase())));

  if (isDirectOwner) {
    return { allowed: true, isOwner: true, ownerName: assignedTo };
  }

  // Check if the user is in the team for this task stage and task is unassigned or assigned to team
  const isTargetTeamMember =
    userTeam.toLowerCase() === targetStage.toLowerCase() ||
    (task.teamsToAddress && task.teamsToAddress.toLowerCase().includes(userTeam.toLowerCase()));

  if (isTargetTeamMember) {
    const isUnassigned = !assignedTo || assignedTo === 'Unassigned' || assignedTo === 'Admin' || assignedTo.toLowerCase() === userTeam.toLowerCase();
    if (isUnassigned) {
      return { allowed: true, isOwner: false };
    }
  }

  // If task is assigned to someone else
  if (assignedTo && assignedTo !== 'Unassigned' && assignedTo !== 'Admin' && !isDirectOwner) {
    return {
      allowed: false,
      ownerName: assignedTo,
      reason: `Task is assigned to ${assignedTo}. Only ${assignedTo} (Task Owner), Team Lead, or Admin can move this task.`,
    };
  }

  return {
    allowed: false,
    ownerName: assignedTo,
    reason: `You are logged in as ${role}. Only the assigned Task Owner${assignedTo ? ` (${assignedTo})` : ''}, Team Lead, or Admin can move tasks in ${targetStage}.`,
  };
}
