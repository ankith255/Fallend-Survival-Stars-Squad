import { BugTask, AuditLogEntry, AuthStatus, GoogleSheetInfo, UserAccessEntry } from '../types';

function getAuthToken(): string | null {
  try {
    return localStorage.getItem('flowsheet_auth_token');
  } catch {
    return null;
  }
}

async function parseJsonResponse<T = any>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return { error: text.startsWith('<!') ? `Server error (${res.status})` : text || `HTTP ${res.status}` } as unknown as T;
  }
}

async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  try {
    const res = await authFetch('/api/auth/status');
    if (!res.ok) return { authenticated: false };
    const data = await parseJsonResponse<AuthStatus>(res);
    return data && typeof data.authenticated === 'boolean' ? data : { authenticated: false };
  } catch {
    return { authenticated: false };
  }
}

export async function loginWithPassword(email: string, password: string): Promise<{ success: boolean; user?: any; notAuthorized?: boolean; noPasswordSet?: boolean; error?: string }> {
  try {
    try {
      document.cookie = 'logged_out=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    } catch {}
    const res = await authFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok) {
      if (data.noPasswordSet) {
        return { success: false, noPasswordSet: true, error: data.error };
      }
      throw new Error(data.error || 'Login failed. Please check your credentials.');
    }
    if (data.token) {
      try {
        localStorage.setItem('flowsheet_auth_token', data.token);
      } catch {}
    }
    return data;
  } catch (err: any) {
    throw new Error(err.message || 'Login failed');
  }
}

// Keep backward-compat alias for any remaining internal callers
export const directGmailLogin = loginWithPassword;

export async function logoutUser(): Promise<boolean> {
  try {
    try {
      localStorage.removeItem('flowsheet_auth_token');
    } catch {}
    const res = await authFetch('/api/auth/logout', { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchTasks(): Promise<{ tasks: BugTask[]; connectedSheet: GoogleSheetInfo | null }> {
  const res = await authFetch('/api/tasks');
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Failed to fetch tasks');
  return {
    tasks: Array.isArray(data.tasks) ? data.tasks : [],
    connectedSheet: data.connectedSheet || null,
  };
}

export async function createBugTask(
  description: string,
  priority: string = 'Medium',
  extraData?: Partial<BugTask>
): Promise<{ task: BugTask }> {
  const res = await authFetch('/api/tasks/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description, priority, ...extraData }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Failed to log new bug task');
  return data;
}

export async function updateBugTask(
  bugId: string,
  updateData: any,
  userRole: string = 'Admin'
): Promise<{ task: BugTask; auditLogs: AuditLogEntry[] }> {
  const res = await authFetch('/api/tasks/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bugId, updateData, userRole }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Failed to update task');
  return data;
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const res = await authFetch('/api/audit-logs');
  if (!res.ok) return [];
  const data = await parseJsonResponse(res);
  return data.logs || [];
}

export async function fetchUserSpreadsheets(): Promise<any[]> {
  const res = await authFetch('/api/sheets/list');
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to list spreadsheets');
  }
  return data.files || [];
}

export async function createMasterSheet(title?: string): Promise<{ sheet: GoogleSheetInfo }> {
  const res = await authFetch('/api/sheets/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to create Google Sheet');
  }
  return data;
}

export async function connectSheetById(sheetId: string): Promise<{ sheet: GoogleSheetInfo; tasks: BugTask[] }> {
  const res = await authFetch('/api/sheets/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sheetId }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to connect sheet');
  }
  return data;
}

export async function disconnectSheet(): Promise<boolean> {
  const res = await authFetch('/api/sheets/disconnect', { method: 'POST' });
  return res.ok;
}

export async function syncSheetNow(): Promise<{ lastSynced: string; tasks: BugTask[]; sheetInfo: GoogleSheetInfo | null; validationResult?: any }> {
  const res = await authFetch('/api/sheets/sync', { method: 'POST' });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Sync failed');
  return data;
}

export async function connectSheetByUrl(urlOrId: string): Promise<{ sheet: GoogleSheetInfo; tasks: BugTask[]; validationResult?: any }> {
  const res = await authFetch('/api/sheets/connect-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urlOrId }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to connect sheet URL');
  }
  return data;
}

export async function uploadManualSheetData(
  rawText: string,
  fileName?: string
): Promise<{ sheet: GoogleSheetInfo; tasks: BugTask[]; validationReport?: any }> {
  const res = await authFetch('/api/sheets/upload-manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rawText, fileName }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to parse uploaded spreadsheet data');
  }
  return data;
}

export async function fetchValidationResult(): Promise<any> {
  const res = await authFetch('/api/sheets/validation-report');
  if (!res.ok) return null;
  const data = await parseJsonResponse(res);
  return data.report || null;
}

export async function fetchUserRoster(): Promise<{ users: UserAccessEntry[]; currentUserEmail?: string; isCurrentUserAdmin?: boolean }> {
  const res = await authFetch('/api/users/roster');
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Failed to fetch user access roster');
  return data;
}

export async function authorizeUserEmail(email: string, role: string, notes?: string): Promise<{ success: boolean; user: UserAccessEntry }> {
  const res = await authFetch('/api/users/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, role, notes }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to authorize user email');
  }
  return data;
}

export async function requestUserAccess(notes?: string): Promise<{ success: boolean; message: string }> {
  const res = await authFetch('/api/users/request-access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to request access');
  }
  return data;
}

export async function revokeUserAccess(email: string): Promise<{ success: boolean }> {
  const res = await authFetch('/api/users/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to revoke user access');
  }
  return data;
}

export async function setUserPassword(email: string, newPassword: string): Promise<{ success: boolean; message: string }> {
  const res = await authFetch('/api/auth/set-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, newPassword }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to set password');
  }
  return data;
}

export async function forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
  return data;
}

export async function verifyForgotOtp(
  email: string,
  otp: string,
  newPassword: string
): Promise<{ success: boolean; message: string; expired?: boolean; locked?: boolean; remaining?: number }> {
  const res = await fetch('/api/auth/verify-forgot-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'OTP verification failed'), data);
  return data;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
  const res = await authFetch('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Failed to change password');
  return data;
}

export async function fetchReleaseVersion(): Promise<{ activeReleaseVersion: string; playStorePackageId?: string; releaseVersionLastUpdated?: string }> {
  try {
    const res = await authFetch('/api/release-version');
    if (!res.ok) return { activeReleaseVersion: 'v1.0.5' };
    const data = await parseJsonResponse(res);
    return {
      activeReleaseVersion: data.activeReleaseVersion || 'v1.0.5',
      playStorePackageId: data.playStorePackageId || '',
      releaseVersionLastUpdated: data.releaseVersionLastUpdated,
    };
  } catch {
    return { activeReleaseVersion: 'v1.0.5' };
  }
}

export async function updateReleaseConfig(data: {
  newVersion?: string;
  packageId?: string;
  fetchPlayStore?: boolean;
}): Promise<{ success: boolean; activeReleaseVersion: string; playStorePackageId?: string; notice?: string }> {
  const res = await authFetch('/api/release-version', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const resData = await parseJsonResponse(res);
  if (!res.ok) {
    throw new Error(resData.error || 'Failed to update release configuration');
  }
  return resData;
}

// ─── Backup API ───────────────────────────────────────────────────────────────

export interface BackupMeta {
  id: string;
  date: string;
  taskCount: number;
  logCount: number;
  rosterCount: number;
  chunks: number;
  createdAt: string;
  triggeredBy: string;
}

export async function fetchBackups(): Promise<{ backups: BackupMeta[]; retentionDays: number }> {
  try {
    const res = await authFetch('/api/backups');
    if (!res.ok) return { backups: [], retentionDays: 30 };
    return await parseJsonResponse(res);
  } catch {
    return { backups: [], retentionDays: 30 };
  }
}

export async function triggerBackup(): Promise<{ success: boolean; backup: BackupMeta }> {
  const res = await authFetch('/api/backups/trigger', { method: 'POST' });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Backup trigger failed');
  return data;
}

export async function importTasksBulk(tasks: Partial<BugTask>[]): Promise<{ success: boolean; count: number }> {
  const res = await authFetch('/api/tasks/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tasks }),
  });
  const data = await parseJsonResponse(res);
  if (!res.ok) throw new Error(data.error || 'Bulk task import failed');
  return data;
}


