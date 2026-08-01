import React, { useState, useEffect, useCallback } from 'react';
import { BugTask, AuditLogEntry, AuthStatus, GoogleSheetInfo, TeamStage } from './types';
import {
  fetchAuthStatus,
  fetchTasks,
  createBugTask,
  updateBugTask,
  fetchAuditLogs,
  logoutUser,
  syncSheetNow,
  fetchUserRoster,
} from './services/api';
import { Header } from './components/Header';
import { AdminDashboard } from './components/AdminDashboard';
import { TeamKanbanBoard } from './components/TeamKanbanBoard';
import { SheetExplorerView } from './components/SheetExplorerView';
import { TaskDetailModal } from './components/TaskDetailModal';
import { NewBugModal } from './components/NewBugModal';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { AuditLogDrawer } from './components/AuditLogDrawer';
import { LoginModal } from './components/LoginModal';
import { UserAccessModal } from './components/UserAccessModal';
import { SheetValidationModal } from './components/SheetValidationModal';
import { ReleaseVersionModal } from './components/ReleaseVersionModal';
import { BackupStatusModal } from './components/BackupStatusModal';
import { UnauthorizedAccessView } from './components/UnauthorizedAccessView';
import { AccessGateView } from './components/AccessGateView';
import { canUserMoveTask } from './utils/permissions';

export default function App() {
  const [currentRole, setCurrentRole] = useState<string>('Admin');
  const [tasks, setTasks] = useState<BugTask[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sheetInfo, setSheetInfo] = useState<GoogleSheetInfo | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({ authenticated: false });
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [pendingRosterCount, setPendingRosterCount] = useState(0);

  // Modals state
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [isNewBugModalOpen, setIsNewBugModalOpen] = useState(false);
  const [isAuditLogsOpen, setIsAuditLogsOpen] = useState(false);
  const [isUserRosterModalOpen, setIsUserRosterModalOpen] = useState(false);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState(false);
  const [isReleaseVersionModalOpen, setIsReleaseVersionModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<BugTask | null>(null);

  // Load roster pending count
  const loadRosterCount = useCallback(async () => {
    try {
      const roster = await fetchUserRoster();
      const pending = roster.users?.filter((u) => u.status === 'Pending').length || 0;
      setPendingRosterCount(pending);
    } catch {}
  }, []);

  // Check auth & load tasks on initial mount
  const loadInitialData = useCallback(async () => {
    setIsLoadingAuth(true);
    try {
      const auth = await fetchAuthStatus();
      setAuthStatus(auth);
      if (auth.authenticated && auth.userRole) {
        if (['Tester', 'QA'].includes(auth.userRole)) {
          setCurrentRole('Testing');
        } else {
          setCurrentRole(auth.userRole);
        }
      }
      // Instantly unblock authentication loading state
      setIsLoadingAuth(false);

      if (auth.authenticated && auth.isAuthorized) {
        fetchTasks()
          .then((data) => {
            setTasks(data.tasks);
            setSheetInfo(data.connectedSheet);
          })
          .catch((err) => console.error('Error loading tasks:', err));

        fetchAuditLogs()
          .then((logs) => setAuditLogs(logs))
          .catch((err) => console.error('Error loading audit logs:', err));

        loadRosterCount();
      }
    } catch (err) {
      console.error('Error loading initial data:', err);
      setIsLoadingAuth(false);
    }
  }, [loadRosterCount]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Listen for OAuth postMessage callback from popup
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        if (event.data?.token) {
          try {
            localStorage.setItem('flowsheet_auth_token', event.data.token);
          } catch {}
        }
        loadInitialData();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadInitialData]);

  // Manual sync trigger
  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const res = await syncSheetNow();
      setTasks(res.tasks);
      if (res.sheetInfo) setSheetInfo(res.sheetInfo);
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Login handler with Popup
  const handleGoogleLogin = () => {
    const width = 500;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;
    window.open(
      '/api/auth/google',
      'GoogleAuthPopup',
      `width=${width},height=${height},top=${top},left=${left}`
    );
  };

  // Logout
  const handleLogout = async () => {
    await logoutUser();
    setAuthStatus({ authenticated: false });
  };

  // Create new bug
  const handleCreateBug = async (description: string, priority: string, extraData?: Partial<BugTask>) => {
    const res = await createBugTask(description, priority, extraData);
    setTasks((prev) => [res.task, ...prev]);
    const logs = await fetchAuditLogs();
    setAuditLogs(logs);
  };

  // Save task update
  const handleSaveTask = async (bugId: string, updateData: any) => {
    const effectiveRole = currentRole === 'SheetExplorer' ? 'Admin' : currentRole;
    const res = await updateBugTask(bugId, updateData, effectiveRole);
    setTasks((prev) => prev.map((t) => (t.bugId === bugId ? res.task : t)));
    setAuditLogs(res.auditLogs || []);
  };

  // Quick Advance on Team Kanban Board
  const handleQuickAdvance = async (bugId: string, team: TeamStage) => {
    const targetTask = tasks.find((t) => t.bugId === bugId);
    if (!targetTask) return;

    // Check movement authorization
    const perm = canUserMoveTask(targetTask, authStatus, team);
    if (!perm.allowed) {
      alert(perm.reason || 'Only task owner, Team Lead, or Admin can move this task.');
      return;
    }

    const teamKey = team === 'Back-end' ? 'backend' : (team.toLowerCase() as keyof BugTask);
    const currentTeamStatus = (targetTask[teamKey as keyof BugTask] as any)?.status || 'Pending';

    let nextStatus = 'Completed';
    if (!currentTeamStatus || currentTeamStatus === 'Pending' || currentTeamStatus === 'Open') {
      nextStatus = 'In Progress';
    } else if (currentTeamStatus === 'In Progress') {
      nextStatus = 'Review';
    } else if (currentTeamStatus === 'Review') {
      nextStatus = 'Completed';
    }

    const currentAssignee = (targetTask[teamKey as keyof BugTask] as any)?.assignedTo;
    const updateData = {
      [teamKey]: {
        status: nextStatus,
        assignedTo: currentAssignee || authStatus.user?.name || authStatus.userRole || 'Team Member',
      },
    };
    await handleSaveTask(bugId, updateData);
  };

  // Authorization Gate
  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-400">Verifying Member Authorization...</p>
        </div>
      </div>
    );
  }

  // Gate 1: Unauthenticated Visitor (Strict Private Access Control)
  if (!authStatus.authenticated) {
    return (
      <AccessGateView
        onLoginSuccess={loadInitialData}
        onLaunchOAuthPopup={handleGoogleLogin}
      />
    );
  }

  // Gate 2: Authenticated but Not Authorized on Active Team Roster
  if (authStatus.authenticated && authStatus.isAuthorized === false) {
    return (
      <UnauthorizedAccessView
        email={authStatus.user?.email}
        onLogout={handleLogout}
        onRequestSubmitted={loadRosterCount}
      />
    );
  }

  const userRole = authStatus.userRole || '';
  const isAdminOrLead = authStatus.authenticated && ['Admin', 'Lead'].includes(userRole);
  const isTestingRole = ['Testing', 'Tester', 'QA'].includes(userRole);
  const userDefaultTeam = isTestingRole ? 'Testing' : (userRole || 'Back-end');

  // Enforce access control for main views: restrict Admin master dashboard view to Admin & Lead roles
  const effectiveViewRole = (!isAdminOrLead && currentRole === 'Admin')
    ? userDefaultTeam
    : currentRole;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans antialiased selection:bg-indigo-500 selection:text-white">
      
      {/* Navigation Header */}
      <Header
        currentRole={effectiveViewRole}
        onSelectRole={setCurrentRole}
        authStatus={authStatus}
        sheetInfo={sheetInfo}
        isSyncing={isSyncing}
        onSync={handleManualSync}
        onOpenSheetModal={() => setIsSheetsModalOpen(true)}
        onOpenNewBugModal={() => setIsNewBugModalOpen(true)}
        onOpenAuditLogs={() => setIsAuditLogsOpen(true)}
        onOpenUserRosterModal={() => setIsUserRosterModalOpen(true)}
        onOpenValidationModal={() => setIsValidationModalOpen(true)}
        onOpenReleaseVersionModal={() => setIsReleaseVersionModalOpen(true)}
        onOpenBackupModal={() => setIsBackupModalOpen(true)}
        pendingRosterCount={pendingRosterCount}
        onGoogleLogin={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main View Area */}
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8">
        {effectiveViewRole === 'Admin' ? (
          <AdminDashboard
            tasks={tasks}
            onSelectTask={setSelectedTask}
            onOpenNewBug={() => setIsNewBugModalOpen(true)}
            onOpenSheetsModal={() => setIsSheetsModalOpen(true)}
            onUpdateTask={handleSaveTask}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        ) : effectiveViewRole === 'SheetExplorer' ? (
          <SheetExplorerView
            tasks={tasks}
            sheetInfo={sheetInfo}
            isSyncing={isSyncing}
            onSync={handleManualSync}
            onSelectTask={setSelectedTask}
            onOpenSheetsModal={() => setIsSheetsModalOpen(true)}
            onSelectTeamRole={(team) => setCurrentRole(team)}
            onUpdateTask={handleSaveTask}
            userRole={authStatus.userRole}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        ) : (
          <TeamKanbanBoard
            team={effectiveViewRole as TeamStage}
            tasks={tasks}
            authStatus={authStatus}
            onSelectTask={setSelectedTask}
            onQuickAdvance={handleQuickAdvance}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onClearSearch={() => setSearchQuery('')}
          />
        )}
      </main>

      {/* Modals & Drawers */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={loadInitialData}
        onLaunchOAuthPopup={handleGoogleLogin}
      />

      <UserAccessModal
        isOpen={isUserRosterModalOpen}
        onClose={() => setIsUserRosterModalOpen(false)}
        onRosterUpdated={loadInitialData}
      />

      <SheetValidationModal
        isOpen={isValidationModalOpen}
        onClose={() => setIsValidationModalOpen(false)}
        sheetInfo={sheetInfo}
        onSyncComplete={handleManualSync}
      />

      <ReleaseVersionModal
        isOpen={isReleaseVersionModalOpen}
        onClose={() => setIsReleaseVersionModalOpen(false)}
      />

      <BackupStatusModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        onSync={fetchTasks}
      />

      <TaskDetailModal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        activeRole={currentRole}
        authStatus={authStatus}
        onSave={handleSaveTask}
      />

      <NewBugModal
        isOpen={isNewBugModalOpen}
        onClose={() => setIsNewBugModalOpen(false)}
        onSubmit={handleCreateBug}
        defaultTeam={effectiveViewRole !== 'Admin' && effectiveViewRole !== 'SheetExplorer' ? effectiveViewRole : 'Art'}
      />

      <GoogleSheetsModal
        isOpen={isSheetsModalOpen}
        onClose={() => setIsSheetsModalOpen(false)}
        authStatus={authStatus}
        sheetInfo={sheetInfo}
        onSheetConnected={(sheet) => {
          setSheetInfo(sheet);
          handleManualSync();
        }}
        onSheetDisconnected={() => setSheetInfo(null)}
        onGoogleLogin={() => setIsLoginModalOpen(true)}
      />

      <AuditLogDrawer
        isOpen={isAuditLogsOpen}
        onClose={() => setIsAuditLogsOpen(false)}
        logs={auditLogs}
        onRefresh={async () => {
          const logs = await fetchAuditLogs();
          setAuditLogs(logs);
        }}
      />

    </div>
  );
}
