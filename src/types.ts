export type TeamStage = 'Admin' | 'Design' | 'Art' | 'UIUX' | 'Back-end' | 'Unity' | 'Testing';

export type GlobalStatus = 'Open' | 'In Progress' | 'Review' | 'Completed';

export type CurrentStage = 'Pending Assignment' | TeamStage | 'Parallel Development' | 'Ready for Release';

export type TeamStatus = 'Pending' | 'Open' | 'In Progress' | 'Review' | 'Completed';

export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface TeamFieldData {
  assignedTo: string;
  assignedDate: string; // ISO date string or YYYY-MM-DD
  expectedCompletionDate: string; // YYYY-MM-DD
  status: TeamStatus;
  notes: string;
}

export interface SubTask {
  id: string;
  title: string;
  assignedTo?: string;
  assignedTeam?: TeamStage;
  status: 'Pending' | 'In Progress' | 'Completed';
  createdBy?: string;
  createdDate?: string;
}

export interface BugTask {
  rowIndex?: number; // 1-indexed row in Google Sheet for direct updates
  bugId: string;
  description: string;
  reportedDate: string; // YYYY-MM-DD
  globalStatus: GlobalStatus;
  currentStage: CurrentStage;
  priority?: Priority;
  storyPoints?: number;
  subTasks?: SubTask[];

  // Exact fields from connected Google Sheets
  reportedBy?: string;
  typeOfTest?: string;
  screenshotUrl?: string;
  device?: string;
  gameVersion?: string;
  itemType?: string; // 'Bug' | 'Feature'
  readyForTest?: string | boolean;
  readyForNextBuild?: string | boolean;
  teamsToAddress?: string;
  developerStatus?: string;
  testerStatus?: string;
  developerNote?: string;
  testerNote?: string;
  
  // Team specific fields
  admin?: TeamFieldData;
  design: TeamFieldData;
  art: TeamFieldData;
  uiux: TeamFieldData;
  backend: TeamFieldData;
  unity: TeamFieldData;
  testing?: TeamFieldData;

  lastUpdated?: string;
}

export interface AuditLogEntry {
  id: string;
  bugId: string;
  timestamp: string;
  action: string;
  performedBy: string;
  details: string;
  team?: string;
}

export interface GoogleSheetInfo {
  id: string;
  name: string;
  url: string;
  lastSynced?: string;
}

export type AccessRole = 'Admin' | 'Lead' | 'Dev' | 'Tester' | 'QA';

export type UserRole = AccessRole | TeamStage;

export interface UserAccessEntry {
  email: string;
  role: UserRole;
  teamAccess?: TeamStage | 'All Teams';
  status: 'Active' | 'Pending' | 'Revoked';
  addedBy?: string;
  addedAt?: string;
  notes?: string;
  passwordHash?: string;       // bcrypt hash — never exposed to client
  phone?: string;              // E.164 format e.g. +919876543210 (for SMS OTP)
  mustChangePassword?: boolean; // true = force password change on next login
}

export interface SheetValidationIssue {
  id: string;
  rowIndex: number;
  bugId: string;
  field: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  actionTaken?: string;
}

export interface SheetValidationResult {
  timestamp: string;
  totalRowsParsed: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  autoRoutedCount: number;
  issues: SheetValidationIssue[];
}

export interface AuthStatus {
  authenticated: boolean;
  isAuthorized?: boolean;
  userRole?: UserRole;
  user?: {
    name?: string;
    email?: string;
    picture?: string;
  };
}
