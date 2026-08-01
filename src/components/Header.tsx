import React, { useRef, useEffect } from 'react';
import { Smartphone, DatabaseBackup } from 'lucide-react';
import {
  Bug,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  History,
  User,
  LogOut,
  Layers,
  ShieldCheck,
  Lock,
  Sparkles,
  ExternalLink,
  Shield,
  CheckCircle2,
  Search,
  X,
} from 'lucide-react';
import { AuthStatus, GoogleSheetInfo, TeamStage } from '../types';
import { TEAMS, TEAM_COLORS } from '../constants';

interface HeaderProps {
  currentRole: string;
  onSelectRole: (role: string) => void;
  authStatus: AuthStatus;
  sheetInfo: GoogleSheetInfo | null;
  isSyncing: boolean;
  onSync: () => void;
  onOpenSheetModal: () => void;
  onOpenNewBugModal: () => void;
  onOpenAuditLogs: () => void;
  onOpenUserRosterModal?: () => void;
  onOpenValidationModal?: () => void;
  onOpenReleaseVersionModal?: () => void;
  onOpenBackupModal?: () => void;
  pendingRosterCount?: number;
  onGoogleLogin: () => void;
  onLogout: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  onSelectRole,
  authStatus,
  sheetInfo,
  isSyncing,
  onSync,
  onOpenSheetModal,
  onOpenNewBugModal,
  onOpenAuditLogs,
  onOpenUserRosterModal,
  onOpenValidationModal,
  onOpenReleaseVersionModal,
  onOpenBackupModal,
  pendingRosterCount = 0,
  onGoogleLogin,
  onLogout,
  searchQuery = '',
  onSearchChange,
}) => {
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!headerRef.current) return;
    const updateHeight = () => {
      if (headerRef.current) {
        const h = headerRef.current.getBoundingClientRect().height;
        if (h > 0) {
          document.documentElement.style.setProperty('--header-height', `${Math.round(h)}px`);
        }
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(headerRef.current);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, []);

  const activeUserRole = authStatus.authenticated ? (authStatus.userRole || 'Dev') : 'Guest';
  const isAdmin = authStatus.authenticated && authStatus.userRole === 'Admin';
  const isAdminOrLead = authStatus.authenticated && ['Admin', 'Lead'].includes(authStatus.userRole || '');

  // Normalize user team if they are assigned to a specific team (e.g. Design, Art, UIUX, Back-end, Unity, Testing)
  const isTestingRole = ['Testing', 'Tester', 'QA'].includes(activeUserRole);
  const userTeamName = isTestingRole ? 'Testing' : activeUserRole;

  return (
    <header ref={headerRef} className="bg-slate-900 border-b border-slate-800 text-slate-300 sticky top-0 z-40 shadow-md">
      {/* Top Bar: Brand, Google Sheets Connection, Account, Actions */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          
          {/* App Title & Logo */}
          <div className="flex items-center space-x-3 shrink-0">
            <div className="w-9 h-9 bg-gradient-to-tr from-indigo-600 to-indigo-500 rounded-lg flex items-center justify-center text-white font-extrabold text-sm shadow-sm border border-indigo-400/30">
              FSS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Fallend Survival Stars Squad
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Game Dev Pipeline
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Squad Breakthroughs : The Chronicle of Stars &bull; The Dev Odyssey
              </p>
            </div>
          </div>

          {/* Center / Right Control Panel */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            
            {/* Active Role Level Access Badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs">
              <Shield className={`h-3.5 w-3.5 ${isAdminOrLead ? 'text-amber-400' : 'text-emerald-400'}`} />
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Access:</span>
              <span className={`text-xs font-bold ${
                isAdminOrLead ? 'text-amber-300' : 'text-emerald-300'
              }`}>
                {activeUserRole} {isAdminOrLead ? '(Full)' : '(Team)'}
              </span>
            </div>

            {/* Google Sheets Sync Pill */}
            {isAdmin ? (
              <button
                onClick={onOpenSheetModal}
                id="header-google-sheet-btn"
                title="Configure Connected Google Sheet"
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                  sheetInfo
                    ? 'bg-slate-800 text-indigo-300 border-indigo-500/50 hover:bg-slate-800/80'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {isSyncing ? (
                  <RefreshCw className="h-4 w-4 text-indigo-400 animate-spin" />
                ) : (
                  <FileSpreadsheet className={`h-4 w-4 ${sheetInfo ? 'text-indigo-400' : 'text-slate-400'}`} />
                )}
                <span className="max-w-[130px] truncate font-mono">
                  {isSyncing ? 'Syncing...' : sheetInfo ? sheetInfo.name : 'Connect Sheet'}
                </span>
                {isSyncing ? (
                  <span className="text-[10px] text-indigo-400 font-sans">•••</span>
                ) : sheetInfo ? (
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
                ) : null}
              </button>
            ) : sheetInfo ? (
              <div
                id="header-google-sheet-btn"
                title={`Connected Sheet: ${sheetInfo.name}`}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border bg-slate-800/60 text-slate-300 border-slate-700/60"
              >
                {isSyncing ? (
                  <RefreshCw className="h-4 w-4 text-indigo-400 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4 text-indigo-400" />
                )}
                <span className="max-w-[130px] truncate font-mono text-slate-300">
                  {isSyncing ? 'Syncing...' : sheetInfo.name}
                </span>
                <span className="h-2 w-2 rounded-full bg-green-500"></span>
              </div>
            ) : null}

            {/* Quick Refresh Button */}
            {sheetInfo && (
              <button
                onClick={onSync}
                disabled={isSyncing}
                title="Sync now with Google Sheets"
                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin text-indigo-400' : ''}`} />
              </button>
            )}

            {/* Validation Logs Button */}
            {onOpenValidationModal && (
              <button
                onClick={onOpenValidationModal}
                id="header-validation-logs-btn"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
                title="View Google Sheet Validation Logs"
              >
                <span>Validation Logs</span>
              </button>
            )}

            {/* Release Build Version Button (Admin Only) */}
            {onOpenReleaseVersionModal && isAdmin && (
              <button
                onClick={onOpenReleaseVersionModal}
                id="header-release-version-btn"
                title="Set Active Release Build Version (auto-picked by testers)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border bg-emerald-900/40 hover:bg-emerald-900/70 border-emerald-500/50 text-emerald-300 transition-colors"
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                <span>Release Build</span>
              </button>
            )}

            {/* Database Backup Button (Admin Only) */}
            {onOpenBackupModal && isAdmin && (
              <button
                onClick={onOpenBackupModal}
                id="header-backup-btn"
                title="View backup snapshots or trigger a manual backup"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border bg-slate-800 hover:bg-slate-700 border-indigo-500/40 text-indigo-300 transition-colors"
              >
                <DatabaseBackup className="h-3.5 w-3.5 text-indigo-400" />
                <span>DB Backup</span>
              </button>
            )}

            {/* User Access Roster Button (Only visible to Admin & Lead) */}
            {onOpenUserRosterModal && isAdminOrLead && (
              <button
                onClick={onOpenUserRosterModal}
                id="header-user-roster-btn"
                title="Manage User Access Roster"
                className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300 transition-colors"
              >
                <span>User Access</span>
                {pendingRosterCount > 0 && (
                  <span className="bg-amber-500 text-slate-950 font-bold text-[10px] px-1.5 py-0.2 rounded-full">
                    {pendingRosterCount}
                  </span>
                )}
              </button>
            )}

            {/* Audit Logs Drawer Button */}
            {authStatus.authenticated && (
              <button
                onClick={onOpenAuditLogs}
                id="header-audit-log-btn"
                title="System Audit Trail & Sheet Changes"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
              >
                <History className="h-3.5 w-3.5 text-indigo-400" />
                <span>Audit Log</span>
              </button>
            )}

            {/* Google Account Auth Button */}
            {authStatus.authenticated ? (
              <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1">
                {authStatus.user?.picture ? (
                  <img
                    src={authStatus.user.picture}
                    alt={authStatus.user.name || 'User'}
                    className="h-5 w-5 rounded-full"
                  />
                ) : (
                  <User className="h-4 w-4 text-indigo-400" />
                )}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-200 max-w-[110px] truncate">
                    {authStatus.user?.name || authStatus.user?.email || 'Gmail User'}
                  </span>
                </div>
                <button
                  onClick={onLogout}
                  title="Sign Out"
                  className="text-slate-400 hover:text-rose-400 p-0.5 rounded transition-colors ml-1"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onGoogleLogin}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all"
              >
                <User className="h-3.5 w-3.5" />
                <span>Gmail Sign In</span>
              </button>
            )}

            {/* Log Bug Primary Button */}
            <button
              onClick={onOpenNewBugModal}
              id="header-log-bug-btn"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all transform active:scale-95"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
              <span>Log Bug</span>
            </button>
          </div>
        </div>

        {/* Role & Team Selector Navigation Tabs */}
        <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between overflow-x-auto no-scrollbar scroll-smooth gap-1">
          <div className="flex items-center space-x-1 py-1">
            
            <div className="flex items-center space-x-1 shrink-0">
              {isAdminOrLead && (
                <>
                  <span className="text-[10px] uppercase font-extrabold text-slate-500 tracking-wider mr-1 hidden sm:inline-block">
                    Dashboards:
                  </span>

                  {/* Admin / Master Dashboard Tab */}
                  <button
                    onClick={() => onSelectRole('Admin')}
                    id="role-tab-admin"
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-medium text-xs transition-colors whitespace-nowrap cursor-pointer ${
                      currentRole === 'Admin'
                        ? 'bg-indigo-600 text-white font-bold shadow-xs'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                    title="Master Dashboard Overview"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Master Dashboard</span>
                  </button>
                </>
              )}

              {/* Sheet Explorer Visualizer & Editor Tab */}
              <button
                onClick={() => onSelectRole('SheetExplorer')}
                id="role-tab-sheet-explorer"
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-medium text-xs transition-colors whitespace-nowrap cursor-pointer ${
                  currentRole === 'SheetExplorer'
                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
                title="Sheet Data Visualizer & Direct Cell Editor"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                <span>Sheet Visualizer ✏️</span>
              </button>

              <div className="h-4 w-px bg-slate-800 mx-1"></div>
            </div>

            <span className="text-[10px] uppercase font-extrabold text-slate-500 tracking-wider mr-1 hidden sm:inline-block">
              Teams:
            </span>

            {/* 6 Team Views Tabs */}
            {TEAMS.map((team) => {
              const isActive = currentRole === team;
              const isUserAssignedTeam = userTeamName.toLowerCase() === team.toLowerCase();
              return (
                <button
                  key={team}
                  onClick={() => onSelectRole(team)}
                  id={`role-tab-${team.toLowerCase()}`}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium text-xs transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-xs'
                      : isUserAssignedTeam
                      ? 'bg-slate-800 text-emerald-300 border border-emerald-500/40 hover:bg-slate-750'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-white' : isUserAssignedTeam ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                  <span>{team}</span>
                  {isUserAssignedTeam && !isActive && (
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-extrabold px-1 rounded">My Team</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-400 px-2.5 py-1">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="uppercase tracking-widest font-bold text-slate-400 text-[10px]">Real-time DB Active</span>
          </div>
        </div>
      </div>
    </header>
  );
};

