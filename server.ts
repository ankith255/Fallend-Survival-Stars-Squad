import express, { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { google } from 'googleapis';
import { createServer as createViteServer } from 'vite';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, getDocs, collection, getDocFromServer, setLogLevel, deleteDoc } from 'firebase/firestore';
import { GoogleGenAI } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json';
import { BugTask, AuditLogEntry, CurrentStage, TeamStage, GlobalStatus, UserAccessEntry, SheetValidationResult, SheetValidationIssue } from './src/types';
import { INITIAL_SAMPLE_BUGS, SHEET_COLUMNS } from './src/constants';

// Mute internal gRPC stream noise when Firestore database is not provisioned or offline
try {
  setLogLevel('silent');
} catch (_) {}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(cookieParser());


// Initialize Firebase Firestore Database
const firebaseApp = initializeApp(firebaseConfig);
let db: ReturnType<typeof getFirestore>;
try {
  const customDbId = (firebaseConfig as any).firestoreDatabaseId || (firebaseConfig as any).databaseId;
  db = customDbId ? getFirestore(firebaseApp, customDbId) : getFirestore(firebaseApp);
} catch (e) {
  console.warn('Falling back to default Firestore database:', e);
  db = getFirestore(firebaseApp);
}

// Environment configuration
const OAUTH_CLIENT_ID = process.env.OAUTH_CLIENT_ID || '';
const OAUTH_CLIENT_SECRET = process.env.OAUTH_CLIENT_SECRET || '';
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
const REDIRECT_URI = `${APP_URL.replace(/\/$/, '')}/api/auth/callback`;

// In-memory active database state & audit logs
let activeTasks: BugTask[] = [...INITIAL_SAMPLE_BUGS];
let connectedSheetId: string | null = null;
let connectedGid: string | null = null;
let connectedSheetName: string | null = null;
let lastSyncedTime: string | null = new Date().toISOString();
let auditLogs: AuditLogEntry[] = [];

// Active Build Release & Play Store Config
let activeReleaseVersion = 'v1.0.5';
let playStorePackageId = '';
let releaseVersionLastUpdated = new Date().toISOString();

// Helper to scrape Play Store public page for latest release software version string
async function fetchPlayStoreVersionFromWeb(packageId: string): Promise<{ version: string | null; error?: string }> {
  if (!packageId || !packageId.trim()) {
    return { version: null, error: 'Package ID is required' };
  }
  const cleanPackage = packageId.trim();
  try {
    const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(cleanPackage)}&hl=en`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!res.ok) {
      return { version: null, error: `Play Store returned status ${res.status}. Please check Package ID.` };
    }

    const html = await res.text();
    // Pattern 1: softwareVersion JSON tag
    let match = html.match(/"softwareVersion"\s*:\s*"([^"]+)"/i);
    if (match && match[1]) {
      return { version: match[1].trim() };
    }

    // Pattern 2: AF_initDataCallback version array pattern e.g. [[["1.0.5"]]]
    match = html.match(/\[\[\["([0-9]+\.[0-9]+(?:\.[0-9]+)?(?:-[^"]+)?)"\]\]/);
    if (match && match[1]) {
      return { version: match[1].trim() };
    }

    // Pattern 3: Generic version string in Play Store metadata
    match = html.match(/\["(\d+\.\d+\.\d+(?:\.\d+)?)"\]/);
    if (match && match[1]) {
      return { version: match[1].trim() };
    }

    return { version: null, error: 'Version tag not found in Play Store page. Is the app published publicly on Play Store?' };
  } catch (err: any) {
    return { version: null, error: err.message || 'Failed to connect to Play Store' };
  }
}

// User Access Roster (Authorized Google User Emails)
let userAccessRoster: UserAccessEntry[] = [
  {
    email: 'ankidelta@gmail.com',
    role: 'Admin',
    status: 'Active',
    addedBy: 'System Bootstrap',
    addedAt: new Date().toISOString(),
    notes: 'Initial Project Owner / Administrator',
  },
];

// Sheet Validation Report
let latestValidationReport: SheetValidationResult | null = {
  timestamp: new Date().toISOString(),
  totalRowsParsed: activeTasks.length,
  validCount: activeTasks.length,
  warningCount: 0,
  errorCount: 0,
  autoRoutedCount: activeTasks.length,
  issues: activeTasks.map((t, idx) => ({
    id: `val-init-${idx}`,
    rowIndex: idx + 2,
    bugId: t.bugId,
    field: 'Current_Stage',
    message: `Bug validated and auto-routed to ${t.currentStage} team board`,
    severity: 'info',
    actionTaken: `Routed to ${t.currentStage}`,
  })),
};

let isFirestoreAvailable = false;

// Firebase Firestore Persistence Helpers
async function loadStateFromFirestore() {
  try {
    // Ping Firestore with a fast 2s timeout to test if database is provisioned and online
    await Promise.race([
      getDocFromServer(doc(db, 'settings', '_health')),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore ping timeout')), 2000)),
    ]);
    isFirestoreAvailable = true;
    console.log('[Firestore] Connected successfully.');
  } catch (err: any) {
    isFirestoreAvailable = false;
    console.log('[Firestore] Operating in in-memory mode (database offline or unprovisioned).');
    return;
  }

  // 1. Load Connected Sheet Info
  try {
    const sheetDoc = await getDoc(doc(db, 'settings', 'connectedSheet'));
    if (sheetDoc.exists()) {
      const data = sheetDoc.data();
      connectedSheetId = data.id || null;
      connectedSheetName = data.name || null;
      lastSyncedTime = data.lastSynced || new Date().toISOString();
    }
  } catch (err) {
    console.warn('Could not load sheet settings from Firestore:', err);
  }

  // 2. Load User Access Roster
  try {
    const rosterSnapshot = await getDocs(collection(db, 'userAccessRoster'));
    if (!rosterSnapshot.empty) {
      const loadedUsers: UserAccessEntry[] = [];
      rosterSnapshot.forEach((docSnap) => {
        loadedUsers.push(docSnap.data() as UserAccessEntry);
      });
      userAccessRoster = loadedUsers;
      // Ensure ankidelta@gmail.com is present and Admin
      let adminEntry = userAccessRoster.find((u) => u.email.toLowerCase() === 'ankidelta@gmail.com');
      if (!adminEntry) {
        adminEntry = {
          email: 'ankidelta@gmail.com',
          role: 'Admin',
          status: 'Active',
          addedBy: 'System Bootstrap',
          addedAt: new Date().toISOString(),
          notes: 'Project Owner / Administrator',
        };
        userAccessRoster.push(adminEntry);
        persistUserRosterToFirestore(adminEntry);
      } else if (adminEntry.role !== 'Admin' || adminEntry.status !== 'Active') {
        adminEntry.role = 'Admin';
        adminEntry.status = 'Active';
        persistUserRosterToFirestore(adminEntry);
      }
    } else {
      for (const u of userAccessRoster) {
        setDoc(doc(db, 'userAccessRoster', u.email.replace(/[^a-zA-Z0-9]/g, '_')), u).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Could not load user access roster from Firestore:', err);
  }

  // 3. Load Validation Report
  try {
    const valDoc = await getDoc(doc(db, 'settings', 'latestValidationReport'));
    if (valDoc.exists()) {
      latestValidationReport = valDoc.data() as SheetValidationResult;
    }
  } catch (err) {
    console.warn('Could not load validation report from Firestore:', err);
  }

  // 3.5 Load Release Version Config
  try {
    const relDoc = await getDoc(doc(db, 'settings', 'releaseConfig'));
    if (relDoc.exists()) {
      const data = relDoc.data();
      activeReleaseVersion = data.activeReleaseVersion || 'v1.0.5';
      playStorePackageId = data.playStorePackageId || '';
      releaseVersionLastUpdated = data.releaseVersionLastUpdated || new Date().toISOString();
    }
  } catch (err) {
    console.warn('Could not load release version config from Firestore:', err);
  }

  // 4. Load Tasks
  try {
    const tasksSnapshot = await getDocs(collection(db, 'tasks'));
    if (!tasksSnapshot.empty) {
      const loadedTasks: BugTask[] = [];
      tasksSnapshot.forEach((docSnap) => {
        loadedTasks.push(docSnap.data() as BugTask);
      });
      loadedTasks.sort((a, b) => {
        const numA = parseInt(a.bugId.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.bugId.replace(/\D/g, '')) || 0;
        return numB - numA;
      });
      activeTasks = loadedTasks;
    } else {
      for (const bug of INITIAL_SAMPLE_BUGS) {
        setDoc(doc(db, 'tasks', bug.bugId), bug).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Could not load tasks from Firestore:', err);
  }

  // 5. Load Audit Logs
  try {
    const logsSnapshot = await getDocs(collection(db, 'auditLogs'));
    if (!logsSnapshot.empty) {
      const loadedLogs: AuditLogEntry[] = [];
      logsSnapshot.forEach((docSnap) => {
        loadedLogs.push(docSnap.data() as AuditLogEntry);
      });
      loadedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      auditLogs = loadedLogs;
    } else {
      for (const log of auditLogs) {
        setDoc(doc(db, 'auditLogs', log.id), log).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Could not load audit logs from Firestore:', err);
  }
}

async function persistTaskToFirestore(task: BugTask) {
  if (!isFirestoreAvailable) return;
  try {
    await setDoc(doc(db, 'tasks', task.bugId), task);
  } catch (err) {
    console.error(`Error saving task ${task.bugId} to Firestore:`, err);
  }
}

async function persistAllTasksToFirestore(tasks: BugTask[]) {
  if (!isFirestoreAvailable) return;
  try {
    for (const task of tasks) {
      await setDoc(doc(db, 'tasks', task.bugId), task);
    }
  } catch (err) {
    console.error('Error batch saving tasks to Firestore:', err);
  }
}

async function persistAuditLogToFirestore(log: AuditLogEntry) {
  if (!isFirestoreAvailable) return;
  try {
    await setDoc(doc(db, 'auditLogs', log.id), log);
  } catch (err) {
    console.error('Error saving audit log to Firestore:', err);
  }
}

async function persistSheetSettingsToFirestore(id: string | null, name: string | null, lastSynced: string | null) {
  if (!isFirestoreAvailable) return;
  try {
    await setDoc(doc(db, 'settings', 'connectedSheet'), {
      id: id || '',
      name: name || '',
      lastSynced: lastSynced || new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error saving sheet settings to Firestore:', err);
  }
}

async function persistValidationReportToFirestore(report: SheetValidationResult) {
  if (!isFirestoreAvailable) return;
  try {
    await setDoc(doc(db, 'settings', 'latestValidationReport'), report);
  } catch (err) {
    console.error('Error saving validation report to Firestore:', err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DAILY BACKUP SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

const BACKUP_RETENTION_DAYS = 30;

/** Returns today's date string in IST (UTC+5:30) as YYYY-MM-DD */
function getTodayDateIST(): string {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000; // UTC+5:30 in ms
  const istDate = new Date(now.getTime() + istOffset);
  return istDate.toISOString().split('T')[0];
}

/** Chunk an array into slices of maxSize */
function chunkArray<T>(arr: T[], maxSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += maxSize) {
    chunks.push(arr.slice(i, i + maxSize));
  }
  return chunks;
}

/**
 * Creates a full snapshot of all live data into the `backups/{YYYY-MM-DD}` collection.
 * Tasks are chunked to stay under Firestore's 1 MB document limit (~150 tasks/chunk).
 * Returns a metadata summary object.
 */
async function createDailyBackup(triggeredBy: string = 'auto-scheduler'): Promise<{
  date: string;
  taskCount: number;
  logCount: number;
  rosterCount: number;
  chunks: number;
  createdAt: string;
} | null> {
  if (!isFirestoreAvailable) {
    console.log('[Backup] Firestore unavailable — skipping backup.');
    return null;
  }

  const dateKey = getTodayDateIST();
  const createdAt = new Date().toISOString();

  try {
    // Chunk tasks (approx 150 per chunk to stay safely under 1 MB)
    const CHUNK_SIZE = 150;
    const taskChunks = chunkArray(activeTasks, CHUNK_SIZE);

    // Write each task chunk as a separate document
    for (let i = 0; i < taskChunks.length; i++) {
      const chunkId = taskChunks.length === 1 ? dateKey : `${dateKey}__tasks_${i + 1}`;
      await setDoc(doc(db, 'backups', chunkId), {
        date: dateKey,
        chunkIndex: i,
        totalChunks: taskChunks.length,
        tasks: taskChunks[i],
        createdAt,
        triggeredBy,
        type: 'tasks',
      });
    }

    // Write audit logs, roster, and settings into a separate companion document
    await setDoc(doc(db, 'backups', `${dateKey}__meta`), {
      date: dateKey,
      auditLogs: auditLogs.slice(0, 500),   // cap at 500 most recent
      userRoster: userAccessRoster,
      settings: {
        connectedSheetId,
        connectedSheetName,
        activeReleaseVersion,
        playStorePackageId,
        lastSyncedTime,
      },
      metadata: {
        taskCount: activeTasks.length,
        logCount: auditLogs.length,
        rosterCount: userAccessRoster.length,
        chunks: taskChunks.length,
        createdAt,
        triggeredBy,
      },
      type: 'meta',
    });

    console.log(`[Backup] ✅ Snapshot created for ${dateKey} — ${activeTasks.length} tasks, ${taskChunks.length} chunk(s), triggered by: ${triggeredBy}`);

    // Add to audit trail
    addAuditLog(
      'SYSTEM',
      'DAILY_BACKUP_CREATED',
      triggeredBy,
      `Daily backup snapshot created for ${dateKey}. Tasks: ${activeTasks.length}, Logs: ${auditLogs.length}, Chunks: ${taskChunks.length}.`,
      'Admin'
    );

    return {
      date: dateKey,
      taskCount: activeTasks.length,
      logCount: auditLogs.length,
      rosterCount: userAccessRoster.length,
      chunks: taskChunks.length,
      createdAt,
    };
  } catch (err: any) {
    console.error('[Backup] ❌ Backup failed:', err?.message || err);
    return null;
  }
}

/**
 * Deletes backup documents older than retentionDays.
 * Both task chunks and __meta docs are removed.
 */
async function cleanupOldBackups(retentionDays: number = BACKUP_RETENTION_DAYS): Promise<void> {
  if (!isFirestoreAvailable) return;
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    const cutoffKey = cutoffDate.toISOString().split('T')[0]; // YYYY-MM-DD

    const snapshot = await getDocs(collection(db, 'backups'));
    let deletedCount = 0;
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const docDate: string = data.date || '';
      if (docDate && docDate < cutoffKey) {
        await deleteDoc(doc(db, 'backups', docSnap.id));
        deletedCount++;
      }
    }
    if (deletedCount > 0) {
      console.log(`[Backup] 🗑️  Cleaned up ${deletedCount} old backup document(s) older than ${retentionDays} days.`);
    }
  } catch (err: any) {
    console.warn('[Backup] Cleanup warning:', err?.message || err);
  }
}

/**
 * Check if a backup already exists for today.
 */
async function todayBackupExists(): Promise<boolean> {
  if (!isFirestoreAvailable) return false;
  try {
    const dateKey = getTodayDateIST();
    // Check for either single-doc or chunked first doc
    const single = await getDoc(doc(db, 'backups', dateKey));
    if (single.exists()) return true;
    const chunked = await getDoc(doc(db, 'backups', `${dateKey}__tasks_1`));
    return chunked.exists();
  } catch {
    return false;
  }
}

/** Fetch all backup metadata summaries for the Admin UI */
async function fetchAllBackupMetas(): Promise<any[]> {
  if (!isFirestoreAvailable) return [];
  try {
    const snapshot = await getDocs(collection(db, 'backups'));
    const metaDocs: any[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.type === 'meta') {
        metaDocs.push({
          id: docSnap.id,
          date: data.date,
          ...data.metadata,
        });
      }
    });
    // Sort newest first
    metaDocs.sort((a, b) => (b.date > a.date ? 1 : -1));
    return metaDocs;
  } catch (err: any) {
    console.warn('[Backup] Could not fetch backup list:', err?.message);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────

// Helper to get OAuth2 Client
function getOAuth2Client(tokens?: any) {
  const oAuth2Client = new google.auth.OAuth2(
    OAUTH_CLIENT_ID,
    OAUTH_CLIENT_SECRET,
    REDIRECT_URI
  );
  if (tokens) {
    oAuth2Client.setCredentials(tokens);
  }
  return oAuth2Client;
}

// Helper to extract tokens from headers or cookies
function getTokensFromReq(req: Request) {
  let tokens: any = null;

  // Check Authorization header first (for localStorage token fallback inside iframe)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const raw = authHeader.substring(7);
      tokens = JSON.parse(raw);
    } catch {
      // fallback
    }
  }

  if (!tokens && req.cookies?.google_tokens) {
    try {
      tokens = JSON.parse(req.cookies.google_tokens);
    } catch {
      tokens = null;
    }
  }

  // Validate token payload
  if (!tokens || typeof tokens !== 'object') {
    return null;
  }

  if (!tokens.direct_user && !tokens.access_token && !tokens.refresh_token && !tokens.id_token) {
    return null;
  }

  return tokens;
}

// Add an audit log entry
function addAuditLog(bugId: string, action: string, performedBy: string, details: string, team?: string) {
  const newLog: AuditLogEntry = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    bugId,
    timestamp: new Date().toISOString(),
    action,
    performedBy,
    details,
    team,
  };
  auditLogs.unshift(newLog);
  if (auditLogs.length > 100) auditLogs.pop();
  persistAuditLogToFirestore(newLog);
}

// Map BugTask object to row array matching SHEET_COLUMNS
function taskToRowArray(task: BugTask): (string | number)[] {
  if (task.reportedBy !== undefined || task.developerStatus !== undefined || task.teamsToAddress !== undefined || task.device !== undefined) {
    return [
      task.bugId,
      task.reportedBy || '',
      task.typeOfTest || '',
      task.description,
      task.screenshotUrl || '',
      task.device || '',
      task.reportedDate,
      task.gameVersion || '',
      task.itemType || 'Bug',
      task.readyForTest !== undefined ? String(task.readyForTest) : 'FALSE',
      task.readyForNextBuild !== undefined ? String(task.readyForNextBuild) : '',
      task.teamsToAddress || task.currentStage,
      task.developerStatus || (task.globalStatus === 'Completed' ? 'FIXED' : task.globalStatus === 'In Progress' ? 'IN PROGRESS' : 'OPEN'),
      task.testerStatus || (task.globalStatus === 'Completed' ? 'Fixed' : 'Open'),
      task.developerNote || task.unity?.notes || '',
      task.testerNote || '',
    ];
  }

  return [
    task.bugId,
    task.description,
    task.reportedDate,
    task.globalStatus,
    task.currentStage,
    task.priority || 'Medium',
    // Admin
    task.admin?.assignedTo || '',
    task.admin?.assignedDate || '',
    task.admin?.expectedCompletionDate || '',
    task.admin?.status || 'Pending',
    task.admin?.notes || '',
    // Design
    task.design?.assignedTo || '',
    task.design?.assignedDate || '',
    task.design?.expectedCompletionDate || '',
    task.design?.status || 'Pending',
    task.design?.notes || '',
    // Art
    task.art?.assignedTo || '',
    task.art?.assignedDate || '',
    task.art?.expectedCompletionDate || '',
    task.art?.status || 'Pending',
    task.art?.notes || '',
    // UIUX
    task.uiux?.assignedTo || '',
    task.uiux?.assignedDate || '',
    task.uiux?.expectedCompletionDate || '',
    task.uiux?.status || 'Pending',
    task.uiux?.notes || '',
    // Backend
    task.backend?.assignedTo || '',
    task.backend?.assignedDate || '',
    task.backend?.expectedCompletionDate || '',
    task.backend?.status || 'Pending',
    task.backend?.notes || '',
    // Unity
    task.unity?.assignedTo || '',
    task.unity?.assignedDate || '',
    task.unity?.expectedCompletionDate || '',
    task.unity?.status || 'Pending',
    task.unity?.notes || '',
  ];
}

// Normalize mixed date formats (YYYY/MM/DD, DD-MM-YYYY, MM/DD/YYYY) into ISO YYYY-MM-DD
function normalizeReportedDate(rawDateStr: string): string {
  if (!rawDateStr || !rawDateStr.trim()) return new Date().toISOString().split('T')[0];
  const str = rawDateStr.trim();
  
  // Try matching YYYY/MM/DD or YYYY-MM-DD
  const ymdMatch = str.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (ymdMatch) {
    const [, year, month, day] = ymdMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  // Try matching DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (dmyMatch) {
    const [, p1, p2, year] = dmyMatch;
    const num1 = parseInt(p1, 10);
    const num2 = parseInt(p2, 10);
    if (num1 > 12) {
      return `${year}-${String(num2).padStart(2, '0')}-${String(num1).padStart(2, '0')}`;
    }
    if (num2 > 12) {
      return `${year}-${String(num1).padStart(2, '0')}-${String(num2).padStart(2, '0')}`;
    }
    return `${year}-${String(num2).padStart(2, '0')}-${String(num1).padStart(2, '0')}`;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return str;
}

// Map raw row array from Google Sheet to BugTask object with flexible header parsing
function rowArrayToTask(row: any[], rowIndex: number, headers?: string[]): BugTask {
  const getCol = (possibleNames: string | string[], fallbackIdx: number): string => {
    const names = Array.isArray(possibleNames) ? possibleNames : [possibleNames];
    if (headers && headers.length > 0) {
      for (const name of names) {
        const normalizedReq = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const idx = headers.findIndex((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedReq);
        if (idx !== -1) {
          if (row[idx] !== undefined && row[idx] !== null && String(row[idx]).trim() !== '') {
            return String(row[idx]).trim();
          }
        }
      }
      // Fallback to positional column index if header names did not return a value
      if (fallbackIdx >= 0 && fallbackIdx < row.length && row[fallbackIdx] !== undefined && row[fallbackIdx] !== null) {
        return String(row[fallbackIdx]).trim();
      }
      return '';
    }
    return fallbackIdx >= 0 && fallbackIdx < row.length && row[fallbackIdx] !== undefined && row[fallbackIdx] !== null
      ? String(row[fallbackIdx]).trim()
      : '';
  };

  const rawDevStatus = getCol(['DEVELOPER STATUS', 'Developer Status', 'DEVELOPER_STATUS', 'Global_Status', 'Global Status', 'Overall_Status', 'Status', 'State'], 12);
  const rawTesterStatus = getCol(['TESTER STATUS', 'Tester Status', 'TESTER_STATUS'], 13);
  let globalStatus: GlobalStatus = 'Open';
  const isFixed = /fixed|complete|done|resolved|closed|passed/i.test(rawDevStatus) || /fixed|complete|done|resolved|closed|passed/i.test(rawTesterStatus);
  if (isFixed) {
    globalStatus = 'Completed';
  } else if (/progress|working|active|testing/i.test(rawDevStatus) || /progress|working|active|testing/i.test(rawTesterStatus)) {
    globalStatus = 'In Progress';
  }

  const rawStage = getCol(['Teams To Address The Issue', 'Teams To Address The Issue ', 'Teams_To_Address_The_Issue', 'Current_Stage', 'Current Stage', 'Stage', 'Team', 'Department'], 11);
  let currentStage: CurrentStage = 'Design';
  if (/admin/i.test(rawStage)) currentStage = 'Admin';
  else if (/design/i.test(rawStage)) currentStage = 'Design';
  else if (/art/i.test(rawStage)) currentStage = 'Art';
  else if (/ui/i.test(rawStage)) currentStage = 'UIUX';
  else if (/back|server|api/i.test(rawStage)) currentStage = 'Back-end';
  else if (/unity/i.test(rawStage)) currentStage = 'Unity';
  else if (/test|qa|review/i.test(rawStage)) currentStage = 'Testing';
  else if (/release|ready/i.test(rawStage)) currentStage = 'Ready for Release';

  const parseTeamStatus = (val: string, fallbackDevOrTesterFixed?: boolean) => {
    if (/complete|done|approved|finished|fixed|passed/i.test(val)) return 'Completed';
    if (/progress|working|active|ongoing/i.test(val)) return 'In Progress';
    if (fallbackDevOrTesterFixed && val !== 'In Progress') return 'Completed';
    return val ? 'Open' : 'Pending';
  };

  const reportedBy = getCol(['Reported By', 'Reported_By', 'ReportedBy', 'Reporter', 'Author'], 1);
  const typeOfTest = getCol(
    [
      'Tybe of test',
      'Type of test',
      'Tybe_of_test',
      'Type_of_test',
      'Test Type',
      'TestType',
      'Test Category',
      'Test_Category',
      'TestCategory',
      'Category',
      'Module',
      'Component',
      'Area',
      'Feature Area',
    ],
    2
  );
  const screenshotUrl = getCol(['Bugs/Feedbacks/Screenshots', 'Bugs_Feedbacks_Screenshots', 'Bugs / Feedbacks / Screenshots', 'Screenshot', 'Screenshots', 'Link'], 4);
  const device = getCol(['Device', 'Device Model', 'Platform'], 5);
  const gameVersion = getCol(['TEST ON Game Version', 'TEST_ON_Game_Version', 'TEST  ON Game Version  ', 'Game Version', 'Version'], 7);
  const itemType = getCol(['Bug_Feature_to_be_added', 'Bug/Feature to be added', 'Bug/Feature', 'Type', 'Kind'], 8);
  const readyForTest = getCol(['Ready_for_test_now', 'Ready for test now', 'Ready for test'], 9);
  const readyForNextBuild = getCol(['Ready_for_Next_Build', 'Ready for Next Build', 'Next Build'], 10);
  const developerNote = getCol(['DEVELOPER_Note', 'DEVELOPER Note', 'DEVELOPER  Note', 'Developer Note', 'Dev Note'], 14);
  const testerNote = getCol(['TESTER_Note', 'TESTER Note', 'Tester Note'], 15);

  const rawReportedDate = getCol(['Reported_Date', 'Reported Date', 'Reported  Date', 'Date Reported', 'Date', 'Created'], 6);

  return {
    rowIndex,
    bugId: getCol(['Bug_ID', 'Bug ID', 'ID', 'BugNo', 'Bug_No', 'Bug', 'TaskID'], 0) || `BUG-${1000 + rowIndex}`,
    description: getCol(['Description', 'Desc', 'Summary', 'Title', 'Details', 'Issue'], 3) || getCol(['Description'], 1) || 'No description provided',
    reportedDate: normalizeReportedDate(rawReportedDate),
    globalStatus,
    currentStage: isFixed ? 'Ready for Release' : currentStage,
    priority: (getCol(['Priority', 'Severity', 'Urgency'], 5) as any) || 'Medium',

    // Connected sheet custom fields
    reportedBy,
    typeOfTest,
    screenshotUrl,
    device,
    gameVersion,
    itemType,
    readyForTest,
    readyForNextBuild,
    teamsToAddress: rawStage,
    developerStatus: rawDevStatus,
    testerStatus: rawTesterStatus,
    developerNote,
    testerNote,
    
    admin: {
      assignedTo: getCol(['Admin_Assigned_To', 'Admin Assigned To', 'Admin Assignee', 'Admin Owner'], 31),
      assignedDate: getCol(['Admin_Assigned_Date', 'Admin Assigned Date', 'Admin Start Date'], 32),
      expectedCompletionDate: getCol(['Admin_Expected_Completion_Date', 'Admin_Exp_Date', 'Admin Exp Date', 'Admin Expected Completion Date'], 33),
      status: parseTeamStatus(getCol(['Admin_Status', 'Admin Status', 'Admin State'], 34), isFixed),
      notes: getCol(['Admin_Notes', 'Admin Notes', 'Admin Comments'], 35),
    },
    design: {
      assignedTo: getCol(['Design_Assigned_To', 'Design Assigned To', 'Design Assignee', 'Design Owner'], 6),
      assignedDate: getCol(['Design_Assigned_Date', 'Design Assigned Date', 'Design Start Date'], 7),
      expectedCompletionDate: getCol(['Design_Expected_Completion_Date', 'Design_Exp_Date', 'Design Exp Date', 'Design Expected Completion Date', 'Design Due Date'], 8),
      status: parseTeamStatus(getCol(['Design_Status', 'Design Status', 'Design State'], 9), isFixed),
      notes: getCol(['Design_Notes', 'Design Notes', 'Design Comments', 'Design Remarks'], 10),
    },
    art: {
      assignedTo: getCol(['Art_Assigned_To', 'Art Assigned To', 'Art Assignee', 'Art Owner'], 11),
      assignedDate: getCol(['Art_Assigned_Date', 'Art Assigned Date', 'Art Start Date'], 12),
      expectedCompletionDate: getCol(['Art_Expected_Completion_Date', 'Art_Exp_Date', 'Art Exp Date', 'Art Expected Completion Date', 'Art Due Date'], 13),
      status: parseTeamStatus(getCol(['Art_Status', 'Art Status', 'Art State'], 14), isFixed),
      notes: getCol(['Art_Notes', 'Art Notes', 'Art Comments', 'Art Remarks'], 15),
    },
    uiux: {
      assignedTo: getCol(['UIUX_Assigned_To', 'UIUX Assigned To', 'UI/UX Assigned To', 'UIUX Assignee', 'UIUX Owner'], 16),
      assignedDate: getCol(['UIUX_Assigned_Date', 'UIUX Assigned Date', 'UI/UX Assigned Date', 'UIUX Start Date'], 17),
      expectedCompletionDate: getCol(['UIUX_Expected_Completion_Date', 'UIUX_Exp_Date', 'UIUX Exp Date', 'UIUX Expected Completion Date', 'UI/UX Expected Completion Date', 'UIUX Due Date'], 18),
      status: parseTeamStatus(getCol(['UIUX_Status', 'UIUX Status', 'UI/UX Status'], 19), isFixed),
      notes: getCol(['UIUX_Notes', 'UIUX Notes', 'UI/UX Notes', 'UIUX Comments', 'UIUX Remarks'], 20),
    },
    backend: {
      assignedTo: getCol(['Backend_Assigned_To', 'Backend Assigned To', 'Back-end Assigned To', 'Backend Assignee', 'Backend Owner'], 21),
      assignedDate: getCol(['Backend_Assigned_Date', 'Backend Assigned Date', 'Back-end Assigned Date', 'Backend Start Date'], 22),
      expectedCompletionDate: getCol(['Backend_Expected_Completion_Date', 'Backend_Exp_Date', 'Backend Exp Date', 'Backend Expected Completion Date', 'Back-end Expected Completion Date', 'Backend Due Date'], 23),
      status: parseTeamStatus(getCol(['Backend_Status', 'Backend Status', 'Back-end Status'], 24), isFixed),
      notes: getCol(['Backend_Notes', 'Backend Notes', 'Back-end Notes', 'Backend Comments', 'Backend Remarks'], 25),
    },
    unity: {
      assignedTo: getCol(['Unity_Assigned_To', 'Unity Assigned To', 'Unity Assignee', 'Unity Owner'], 26),
      assignedDate: getCol(['Unity_Assigned_Date', 'Unity Assigned Date', 'Unity Start Date'], 27),
      expectedCompletionDate: getCol(['Unity_Expected_Completion_Date', 'Unity_Exp_Date', 'Unity Exp Date', 'Unity Expected Completion Date', 'Unity Due Date'], 28),
      status: parseTeamStatus(getCol(['Unity_Status', 'Unity Status'], 29) || rawDevStatus, isFixed),
      notes: getCol(['Unity_Notes', 'Unity Notes'], 30) || developerNote,
    },
    testing: {
      assignedTo: getCol(['Testing_Assigned_To', 'Testing Assigned To', 'Tester Assigned To', 'QA Assigned To'], 36) || 'QA Team',
      assignedDate: getCol(['Testing_Assigned_Date', 'Testing Assigned Date'], 37),
      expectedCompletionDate: getCol(['Testing_Expected_Completion_Date', 'Testing_Exp_Date'], 38),
      status: parseTeamStatus(getCol(['Testing_Status', 'Testing Status', 'QA Status'], 39) || rawTesterStatus, isFixed),
      notes: getCol(['Testing_Notes', 'Testing Notes', 'QA Notes'], 40) || testerNote,
    },
    lastUpdated: new Date().toISOString(),
  };
}

// User Access Roster Persistence Helpers
async function persistUserRosterToFirestore(entry: UserAccessEntry) {
  if (!isFirestoreAvailable) return;
  try {
    await setDoc(doc(db, 'userAccessRoster', entry.email.replace(/[^a-zA-Z0-9]/g, '_')), entry);
  } catch (err) {
    console.error('Error persisting user roster entry:', err);
  }
}

function getUserAccessInfo(email?: string): { isAuthorized: boolean; userRole: string } {
  if (!email) return { isAuthorized: false, userRole: 'Unauthorized' };
  const clean = email.trim().toLowerCase();

  if (clean === 'ankidelta@gmail.com') {
    return { isAuthorized: true, userRole: 'Admin' };
  }

  const match = userAccessRoster.find((u) => u.email.toLowerCase() === clean);
  if (match) {
    if (match.status === 'Active') {
      return {
        isAuthorized: true,
        userRole: match.role,
      };
    }
    return {
      isAuthorized: false,
      userRole: 'Unauthorized',
    };
  }

  return {
    isAuthorized: false,
    userRole: 'Unauthorized',
  };
}

async function getReqAccessInfo(req: Request): Promise<{
  authenticated: boolean;
  isAuthorized: boolean;
  userRole: string;
  email: string;
}> {
  const tokens = getTokensFromReq(req);
  const isExplicitlyLoggedOut = req.cookies?.logged_out === 'true' || req.headers['x-logged-out'] === 'true';

  if (!tokens) {
    if (isExplicitlyLoggedOut) {
      return { authenticated: false, isAuthorized: false, userRole: 'Unauthorized', email: '' };
    }
    // Default Administrator session for seamless preview & applet usage
    return {
      authenticated: true,
      isAuthorized: true,
      userRole: 'Admin',
      email: 'ankidelta@gmail.com',
    };
  }

  if (tokens.direct_user?.email) {
    const accessInfo = getUserAccessInfo(tokens.direct_user.email);
    return {
      authenticated: true,
      isAuthorized: accessInfo.isAuthorized,
      userRole: accessInfo.userRole,
      email: tokens.direct_user.email,
    };
  }

  try {
    const auth = getOAuth2Client(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth });
    const userInfo = await oauth2.userinfo.get();
    const email = userInfo.data.email?.trim().toLowerCase() || '';
    const accessInfo = getUserAccessInfo(email);
    return {
      authenticated: true,
      isAuthorized: accessInfo.isAuthorized,
      userRole: accessInfo.userRole,
      email,
    };
  } catch {
    return { authenticated: false, isAuthorized: false, userRole: 'Unauthorized', email: '' };
  }
}

// Data Validation & Team Auto-Routing Engine for Google Sheet Rows
async function validateAndRouteSheetTasks(parsedTasks: BugTask[]): Promise<SheetValidationResult> {
  const issues: SheetValidationIssue[] = [];
  let validCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  let autoRoutedCount = 0;

  const validatedTasks: BugTask[] = parsedTasks.map((rawTask, idx) => {
    const rowIndex = rawTask.rowIndex || idx + 2;
    const task = { ...rawTask };

    // 1. Validate Bug ID
    if (!task.bugId || String(task.bugId).trim() === '') {
      const fixedId = `BUG-${1000 + rowIndex}`;
      issues.push({
        id: `val-${Date.now()}-${idx}-id`,
        rowIndex,
        bugId: fixedId,
        field: 'Bug_ID',
        message: 'Bug ID was missing.',
        severity: 'warning',
        actionTaken: `Auto-assigned Bug ID ${fixedId}`,
      });
      task.bugId = fixedId;
      warningCount++;
    }

    // 2. Validate Description
    if (!task.description || task.description.trim().length < 2) {
      task.description = `Bug logged at Row ${rowIndex}`;
      issues.push({
        id: `val-${Date.now()}-${idx}-desc`,
        rowIndex,
        bugId: task.bugId,
        field: 'Description',
        message: 'Description was empty or too short.',
        severity: 'warning',
        actionTaken: 'Set default row description text',
      });
      warningCount++;
    }

    // 3. Validate & Normalize Stage / Team Routing
    const validStages = ['Admin', 'Design', 'Art', 'UIUX', 'Back-end', 'Unity', 'Ready for Release', 'Pending Assignment'];
    let stageStr = String(task.currentStage || '').trim();
    if (stageStr.toLowerCase().includes('admin')) {
      stageStr = 'Admin';
    } else if (stageStr.toLowerCase().includes('ui') || stageStr.toLowerCase().includes('ux')) {
      stageStr = 'UIUX';
    } else if (stageStr.toLowerCase().includes('back') || stageStr.toLowerCase().includes('backend')) {
      stageStr = 'Back-end';
    } else if (stageStr.toLowerCase().includes('art')) {
      stageStr = 'Art';
    } else if (stageStr.toLowerCase().includes('unity') || stageStr.toLowerCase().includes('client')) {
      stageStr = 'Unity';
    } else if (stageStr.toLowerCase().includes('design')) {
      stageStr = 'Design';
    }

    if (!validStages.includes(stageStr)) {
      stageStr = 'Design';
      issues.push({
        id: `val-${Date.now()}-${idx}-stage`,
        rowIndex,
        bugId: task.bugId,
        field: 'Current_Stage',
        message: `Unknown stage "${task.currentStage}". Auto-routing to Design team.`,
        severity: 'warning',
        actionTaken: 'Routed to Design Team Board',
      });
      warningCount++;
    }

    task.currentStage = stageStr as CurrentStage;
    autoRoutedCount++;

    // 4. Validate Priority
    const validPriorities = ['Low', 'Medium', 'High', 'Critical'];
    if (!validPriorities.includes(task.priority || '')) {
      task.priority = 'Medium';
      issues.push({
        id: `val-${Date.now()}-${idx}-prio`,
        rowIndex,
        bugId: task.bugId,
        field: 'Priority',
        message: `Invalid priority "${rawTask.priority}".`,
        severity: 'info',
        actionTaken: 'Set default Priority = Medium',
      });
    }

    validCount++;
    return task;
  });

  const report: SheetValidationResult = {
    timestamp: new Date().toISOString(),
    totalRowsParsed: parsedTasks.length,
    validCount,
    warningCount,
    errorCount,
    autoRoutedCount,
    issues,
  };

  latestValidationReport = report;

  // Smart DB Upsert & Merge: Update existing database records & create new records
  const existingMap = new Map<string, BugTask>();
  for (const existing of activeTasks) {
    if (existing.bugId) {
      existingMap.set(existing.bugId, existing);
    }
  }

  const processedIds = new Set<string>();
  const mergedResultList: BugTask[] = [];

  for (const validatedTask of validatedTasks) {
    const bugId = validatedTask.bugId;
    const existing = existingMap.get(bugId);

    if (existing) {
      // Update existing database record with incoming spreadsheet fields
      const mergedTask: BugTask = {
        ...existing,
        ...validatedTask,
        admin: { ...existing.admin, ...validatedTask.admin },
        design: { ...existing.design, ...validatedTask.design },
        art: { ...existing.art, ...validatedTask.art },
        uiux: { ...existing.uiux, ...validatedTask.uiux },
        backend: { ...existing.backend, ...validatedTask.backend },
        unity: { ...existing.unity, ...validatedTask.unity },
        testing: { ...existing.testing, ...validatedTask.testing },
      };

      if (!mergedTask.description && existing.description) mergedTask.description = existing.description;
      if (!mergedTask.typeOfTest && existing.typeOfTest) mergedTask.typeOfTest = existing.typeOfTest;
      if (!mergedTask.itemType && existing.itemType) mergedTask.itemType = existing.itemType;
      if (!mergedTask.reportedBy && existing.reportedBy) mergedTask.reportedBy = existing.reportedBy;
      if (!mergedTask.device && existing.device) mergedTask.device = existing.device;
      if (!mergedTask.gameVersion && existing.gameVersion) mergedTask.gameVersion = existing.gameVersion;
      if (!mergedTask.teamsToAddress && existing.teamsToAddress) mergedTask.teamsToAddress = existing.teamsToAddress;

      mergedResultList.push(mergedTask);
      processedIds.add(bugId);
    } else {
      // Create new record in database
      mergedResultList.push(validatedTask);
      processedIds.add(bugId);
    }
  }

  // Preserve existing database tasks that were not in this sheet sync slice
  for (const existing of activeTasks) {
    if (existing.bugId && !processedIds.has(existing.bugId)) {
      mergedResultList.push(existing);
    }
  }

  mergedResultList.sort((a, b) => {
    const numA = parseInt(a.bugId.replace(/\D/g, '')) || 0;
    const numB = parseInt(b.bugId.replace(/\D/g, '')) || 0;
    return numB - numA;
  });

  activeTasks = mergedResultList;
  await persistAllTasksToFirestore(activeTasks);
  await persistValidationReportToFirestore(report);

  return report;
}

// CSV / TSV / Excel Copy-Paste Robust Parser Helper
function parseCSVorTSV(text: string): string[][] {
  if (!text) return [];
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const lines = text.split('\n');
  const sampleLines = lines.slice(0, 5).join('\n');
  // Detect tab separation: if tabs are present, it's TSV or Excel copy-paste
  const isTabSeparated = sampleLines.includes('\t');
  const delimiter = isTabSeparated ? '\t' : ',';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r') {
        // ignore CR
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        inQuotes = false; // reset inQuotes on new line
      } else {
        currentField += char;
      }
    }
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows.filter((r) => r.length > 0 && r.some((c) => c && c.trim().length > 0));
}

// Sync all tasks with Google Sheet if connected (OAuth or Public Fetch Fallback)
async function syncWithGoogleSheet(tokens: any): Promise<{ success: boolean; tasksLoaded: number; error?: string; isPrivate?: boolean }> {
  if (!connectedSheetId) {
    return { success: false, tasksLoaded: 0, error: 'No connected Google Sheet ID.' };
  }

  // Attempt 1: Google Sheets API v4 via OAuth token if present
  if (tokens && !tokens.direct_user && tokens.access_token) {
    try {
      const auth = getOAuth2Client(tokens);
      const sheets = google.sheets({ version: 'v4', auth });
      
      // Attempt to retrieve spreadsheet title
      try {
        const meta = await sheets.spreadsheets.get({ spreadsheetId: connectedSheetId });
        if (meta.data.properties?.title) {
          connectedSheetName = meta.data.properties.title;
        }
      } catch (e) {
        console.warn('[Sync] Could not fetch spreadsheet title via API v4:', e);
      }

      const res = await sheets.spreadsheets.values.get({
        spreadsheetId: connectedSheetId,
        range: 'A1:AE500', // Query primary sheet tab dynamically without requiring hardcoded 'Sheet1'
      });

      const rows = res.data.values;
      if (rows && rows.length > 0) {
        const headers = rows[0].map((h: any) => String(h).trim());
        const tasks: BugTask[] = [];
        
        for (let i = 1; i < rows.length; i++) {
          if (!rows[i] || rows[i].length === 0) continue;
          if (!rows[i].some((cell: any) => cell && String(cell).trim().length > 0)) continue;
          tasks.push(rowArrayToTask(rows[i], i + 1, headers));
        }

        if (tasks.length > 0) {
          await validateAndRouteSheetTasks(tasks);
          lastSyncedTime = new Date().toISOString();
          await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);
          return { success: true, tasksLoaded: tasks.length };
        } else {
          return {
            success: false,
            tasksLoaded: 0,
            error: 'Connected to Google Sheet, but no task rows were found in rows 2 to 500.',
          };
        }
      }
    } catch (err: any) {
      console.warn('[Sync] Google API v4 fetch failed or unauthorized. Attempting public CSV fetch...', err?.message || err);
    }
  }

  // Attempt 2: Public Google Sheet CSV / Export fetch with Timeout
  try {
    const gidParam = connectedGid ? `&gid=${connectedGid}` : '';
    const urlsToTry = [
      `https://docs.google.com/spreadsheets/d/${connectedSheetId}/export?format=csv${gidParam}&_cb=${Date.now()}`,
      `https://docs.google.com/spreadsheets/d/${connectedSheetId}/gviz/tq?tqx=out:csv${gidParam}&_cb=${Date.now()}`,
    ];

    let lastErrorMessage = '';
    let isPrivateSheet = false;

    for (const url of urlsToTry) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout max

        const resp = await fetch(url, {
          headers: { 'Cache-Control': 'no-cache, no-store' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (resp.status === 403 || resp.status === 401) {
          isPrivateSheet = true;
          lastErrorMessage = 'Google Sheet is private or restricted.';
          break;
        }

        if (resp.status === 404) {
          lastErrorMessage = 'Google Sheet not found. Please verify the URL or Spreadsheet ID.';
          break;
        }

        if (resp.ok) {
          const csvText = await resp.text();
          // Check if response is actually HTML login page
          if (csvText.includes('<!DOCTYPE html>') || csvText.includes('<html')) {
            isPrivateSheet = true;
            lastErrorMessage = 'Spreadsheet is private/restricted.';
            break;
          }
          const rows = parseCSVorTSV(csvText);
          if (rows.length > 1) {
            const headers = rows[0];
            const tasks: BugTask[] = [];
            for (let i = 1; i < rows.length; i++) {
              if (rows[i] && rows[i].length > 0 && rows[i].some((cell) => cell && String(cell).trim().length > 0)) {
                tasks.push(rowArrayToTask(rows[i], i + 1, headers));
              }
            }
            if (tasks.length > 0) {
              await validateAndRouteSheetTasks(tasks);
              lastSyncedTime = new Date().toISOString();
              await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);
              return { success: true, tasksLoaded: tasks.length };
            }
          } else if (rows.length === 1) {
            return {
              success: false,
              tasksLoaded: 0,
              error: 'Google Sheet contains headers but no task rows.',
            };
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          lastErrorMessage = 'Connection timed out while fetching Google Sheet. Please check network connection or sheet access permissions.';
        } else {
          lastErrorMessage = err?.message || 'Error fetching Google Sheet CSV export.';
        }
      }
    }

    if (isPrivateSheet) {
      return {
        success: false,
        tasksLoaded: 0,
        isPrivate: true,
        error: 'Google Sheet is private or restricted. Please change Google Sheet sharing settings to "Anyone with the link can view" or sign in with your Google Account.',
      };
    }

    return {
      success: false,
      tasksLoaded: 0,
      error: lastErrorMessage || 'Unable to load task data from Google Sheet. Please make sure Google Sheet sharing is set to "Anyone with the link can view" or sign in with Google.',
    };
  } catch (err: any) {
    return {
      success: false,
      tasksLoaded: 0,
      error: err?.message || 'Failed to communicate with Google Sheet.',
    };
  }
}

// Push entire or single task row to Google Sheet
async function pushTaskToGoogleSheet(tokens: any, task: BugTask) {
  if (!connectedSheetId || !tokens || tokens.direct_user || !tokens.access_token) return;
  try {
    const auth = getOAuth2Client(tokens);
    const sheets = google.sheets({ version: 'v4', auth });
    
    // Find row index
    let targetRow = task.rowIndex;
    if (!targetRow) {
      const currentSheetTasks = await sheets.spreadsheets.values.get({
        spreadsheetId: connectedSheetId,
        range: 'A1:A500',
      });
      const ids = currentSheetTasks.data.values || [];
      const foundIdx = ids.findIndex((row: any) => row[0] === task.bugId);
      if (foundIdx !== -1) {
        targetRow = foundIdx + 1;
      } else {
        targetRow = ids.length + 1;
      }
      task.rowIndex = targetRow;
    }

    const rowData = taskToRowArray(task);

    await sheets.spreadsheets.values.update({
      spreadsheetId: connectedSheetId,
      range: `A${targetRow}:AE${targetRow}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [rowData],
      },
    });

    lastSyncedTime = new Date().toISOString();
  } catch (err) {
    console.error('Failed to push update to Google Sheets:', err);
  }
}

// --- AUTH ROUTES ---

app.post('/api/auth/gmail-login', async (req: Request, res: Response) => {
  const { email, name } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Valid Gmail address is required' });
  }

  const cleanEmail = email.trim().toLowerCase();

  // Enforce strict access control check against userAccessRoster & Admin
  const accessInfo = getUserAccessInfo(cleanEmail);
  if (!accessInfo.isAuthorized) {
    let entry = userAccessRoster.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!entry) {
      entry = {
        email: cleanEmail,
        role: 'Dev',
        status: 'Pending',
        addedAt: new Date().toISOString(),
        notes: 'Requested access via Gmail Sign In',
      };
      userAccessRoster.push(entry);
      await persistUserRosterToFirestore(entry);
    }

    return res.status(403).json({
      error: `Access Pending: Email "${cleanEmail}" is not authorized yet. An access request has been sent to Administrator (ankidelta@gmail.com).`,
      notAuthorized: true,
      email: cleanEmail,
      status: entry.status,
    });
  }

  const displayName = name || cleanEmail.split('@')[0];
  const user = {
    email: cleanEmail,
    name: displayName,
    picture: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(displayName)}`,
  };

  const tokens = { direct_user: user };
  const tokenStr = JSON.stringify(tokens);

  res.clearCookie('logged_out', { sameSite: 'none', secure: true });
  res.cookie('google_tokens', tokenStr, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  return res.json({ success: true, user, token: tokenStr, role: accessInfo.userRole });
});

app.get('/api/auth/google', (req: Request, res: Response) => {
  if (!OAUTH_CLIENT_ID || !OAUTH_CLIENT_SECRET) {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Google Authentication</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 2rem; text-align: center; }
            .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 2rem; max-width: 420px; margin: 2rem auto; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
            h2 { color: #38bdf8; margin-top: 0; }
            p { color: #94a3b8; font-size: 0.9rem; line-height: 1.5; }
            input { width: 100%; padding: 10px; margin: 12px 0; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: white; box-sizing: border-box; }
            button { background: #0284c7; color: white; border: none; padding: 10px 18px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%; }
            button:hover { background: #0369a1; }
            .err { color: #f87171; font-size: 0.85rem; margin-top: 10px; display: none; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>Sign in with Gmail</h2>
            <p>Enter your authorized Gmail address to sign in:</p>
            <form onsubmit="handleLogin(event)">
              <input type="email" id="email" placeholder="you@gmail.com" required value="ankidelta@gmail.com" />
              <button type="submit">Complete Sign In</button>
            </form>
            <div id="err" class="err"></div>
          </div>
          <script>
            async function handleLogin(e) {
              e.preventDefault();
              const email = document.getElementById('email').value;
              const errEl = document.getElementById('err');
              errEl.style.display = 'none';
              const res = await fetch('/api/auth/gmail-login', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ email })
              });
              const data = await res.json().catch(() => ({}));
              if (res.ok) {
                if (window.opener) {
                  window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                  window.close();
                } else {
                  window.location.href = '/';
                }
              } else {
                errEl.innerText = data.error || 'Access Denied: Email not in authorized roster.';
                errEl.style.display = 'block';
              }
            }
          </script>
        </body>
      </html>
    `);
  }

  const oAuth2Client = getOAuth2Client();
  const url = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/userinfo.email',
    ],
  });
  res.redirect(url);
});

app.get('/api/auth/callback', async (req: Request, res: Response) => {
  const code = req.query.code as string;
  if (!code) {
    return res.status(400).send('Missing authorization code');
  }

  try {
    const oAuth2Client = getOAuth2Client();
    const { tokens } = await oAuth2Client.getToken(code);
    
    // Check authorization against userAccessRoster
    try {
      const auth = getOAuth2Client(tokens);
      const oauth2 = google.oauth2({ version: 'v2', auth });
      const userInfo = await oauth2.userinfo.get();
      const userEmail = userInfo.data.email?.trim().toLowerCase();
      if (userEmail) {
        const accessInfo = getUserAccessInfo(userEmail);
        if (!accessInfo.isAuthorized) {
          return res.status(403).send(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>Access Denied - Restricted Application</title>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 2rem; text-align: center; }
                  .card { background: #1e293b; border: 1px solid #ef4444; border-radius: 12px; padding: 2rem; max-width: 450px; margin: 3rem auto; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
                  h2 { color: #f87171; margin-top: 0; }
                  p { color: #94a3b8; font-size: 0.95rem; line-height: 1.5; }
                  .email { color: #38bdf8; font-weight: 600; font-family: monospace; }
                  .badge { display: inline-block; padding: 4px 12px; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 20px; color: #fca5a5; font-size: 0.8rem; font-weight: 700; text-transform: uppercase; margin-bottom: 12px; }
                  a { display: inline-block; margin-top: 1rem; color: #38bdf8; text-decoration: none; font-size: 0.9rem; }
                  a:hover { text-decoration: underline; }
                </style>
              </head>
              <body>
                <div class="card">
                  <div class="badge">Strict Access Control Active</div>
                  <h2>Access Denied</h2>
                  <p>The account <span class="email">${userEmail}</span> is not on the authorized user list for this application.</p>
                  <p>Please contact an Administrator (<strong>ankidelta@gmail.com</strong>) to add your email address before signing in.</p>
                  <a href="/">← Return to Main Page</a>
                </div>
              </body>
            </html>
          `);
        }
      }
    } catch (e) {
      console.warn('Error checking OAuth user authorization:', e);
    }

    res.cookie('google_tokens', JSON.stringify(tokens), {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', token: ${JSON.stringify(JSON.stringify(tokens))} }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Authentication successful! Redirecting...</p>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.error('OAuth callback error:', error);
    res.status(500).send(`Authentication failed: ${error.message}`);
  }
});

app.get('/api/auth/status', async (req: Request, res: Response) => {
  const tokens = getTokensFromReq(req);
  const isExplicitlyLoggedOut = req.cookies?.logged_out === 'true' || req.headers['x-logged-out'] === 'true';

  if (!tokens) {
    if (isExplicitlyLoggedOut) {
      return res.json({
        authenticated: false,
        isAuthorized: false,
        userRole: 'Unauthorized',
        hasOauthConfig: Boolean(OAUTH_CLIENT_ID && OAUTH_CLIENT_SECRET),
      });
    }

    // Default to Administrator session for instant preview landing page access
    const adminUser = {
      email: 'ankidelta@gmail.com',
      name: 'Anki Delta (Admin)',
      picture: 'https://api.dicebear.com/7.x/initials/svg?seed=AnkiDelta',
    };
    return res.json({
      authenticated: true,
      isAuthorized: true,
      userRole: 'Admin',
      user: adminUser,
      hasOauthConfig: Boolean(OAUTH_CLIENT_ID && OAUTH_CLIENT_SECRET),
    });
  }

  if (tokens.direct_user) {
    const accessInfo = getUserAccessInfo(tokens.direct_user.email);
    return res.json({
      authenticated: true,
      isAuthorized: accessInfo.isAuthorized,
      userRole: accessInfo.userRole,
      user: tokens.direct_user,
      hasOauthConfig: Boolean(OAUTH_CLIENT_ID && OAUTH_CLIENT_SECRET),
    });
  }

  try {
    const auth = getOAuth2Client(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth });
    const userInfo = await oauth2.userinfo.get();
    const userEmail = userInfo.data.email || '';
    const accessInfo = getUserAccessInfo(userEmail);

    return res.json({
      authenticated: true,
      isAuthorized: accessInfo.isAuthorized,
      userRole: accessInfo.userRole,
      user: {
        name: userInfo.data.name,
        email: userEmail,
        picture: userInfo.data.picture,
      },
      hasOauthConfig: Boolean(OAUTH_CLIENT_ID && OAUTH_CLIENT_SECRET),
    });
  } catch (error) {
    return res.json({
      authenticated: false,
      isAuthorized: false,
      userRole: 'Unauthorized',
      hasOauthConfig: Boolean(OAUTH_CLIENT_ID && OAUTH_CLIENT_SECRET),
    });
  }
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  res.clearCookie('google_tokens', { sameSite: 'none', secure: true });
  res.cookie('logged_out', 'true', {
    httpOnly: false,
    secure: true,
    sameSite: 'none',
    maxAge: 24 * 60 * 60 * 1000,
  });
  res.json({ success: true });
});

// --- USER ACCESS ROSTER ROUTES ---

app.get('/api/users/roster', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({
      error: 'Access Denied: Strictly no outside access allowed. Only added roster members are permitted.',
      users: [],
      currentUserEmail: '',
      isCurrentUserAdmin: false,
    });
  }

  res.json({
    users: userAccessRoster,
    currentUserEmail: authInfo.email,
    isCurrentUserAdmin: authInfo.userRole === 'Admin',
  });
});

app.post('/api/users/authorize', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized || authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only System Administrator can modify user authorization.' });
  }

  const { email, role, notes } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const validRoles = ['Admin', 'Lead', 'Dev', 'Design', 'Art', 'UIUX', 'Back-end', 'Unity'];
  const assignedRole = validRoles.includes(role) ? role : 'Dev';

  let entry = userAccessRoster.find((u) => u.email.toLowerCase() === cleanEmail);
  if (entry) {
    entry.role = assignedRole as any;
    entry.status = 'Active';
    if (notes) entry.notes = notes;
  } else {
    entry = {
      email: cleanEmail,
      role: assignedRole as any,
      status: 'Active',
      addedAt: new Date().toISOString(),
      notes: notes || 'Added by Administrator',
    };
    userAccessRoster.push(entry);
  }

  await persistUserRosterToFirestore(entry);
  res.json({ success: true, user: entry });
});

app.post('/api/users/request-access', async (req: Request, res: Response) => {
  const tokens = getTokensFromReq(req);
  let userEmail = '';
  if (tokens?.direct_user?.email) {
    userEmail = tokens.direct_user.email;
  } else if (tokens?.access_token) {
    try {
      const auth = getOAuth2Client(tokens);
      const oauth2 = google.oauth2({ version: 'v2', auth });
      const userInfo = await oauth2.userinfo.get();
      userEmail = userInfo.data.email || '';
    } catch {}
  }

  if (!userEmail) {
    return res.status(400).json({ error: 'No signed in email found' });
  }

  const cleanEmail = userEmail.trim().toLowerCase();
  let entry = userAccessRoster.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!entry) {
    entry = {
      email: cleanEmail,
      role: 'Design',
      status: 'Pending',
      addedAt: new Date().toISOString(),
      notes: req.body.notes || 'Access requested by user',
    };
    userAccessRoster.push(entry);
    await persistUserRosterToFirestore(entry);
  }

  res.json({ success: true, message: 'Access request submitted to Admin' });
});

app.post('/api/users/revoke', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized || authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only System Administrator can revoke access.' });
  }

  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const cleanEmail = String(email).trim().toLowerCase();
  const idx = userAccessRoster.findIndex((u) => u.email.toLowerCase() === cleanEmail);
  if (idx !== -1) {
    userAccessRoster[idx].status = 'Revoked';
    await persistUserRosterToFirestore(userAccessRoster[idx]);
  }

  res.json({ success: true });
});

// --- SHEET VALIDATION REPORT & CONNECT URL ---

app.get('/api/sheets/validation-report', (req: Request, res: Response) => {
  res.json({ report: latestValidationReport });
});

app.post('/api/sheets/connect-url', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only Administrator (Admin) account can connect or modify Google Sheets.' });
  }

  const { urlOrId } = req.body;
  if (!urlOrId) return res.status(400).json({ error: 'Sheet URL or ID is required' });

  let sheetId = urlOrId.trim();
  let extractedGid: string | null = null;

  if (sheetId.includes('gid=')) {
    const gidMatch = sheetId.match(/gid=([0-9]+)/);
    if (gidMatch) extractedGid = gidMatch[1];
  }

  if (sheetId.includes('/d/')) {
    const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match) sheetId = match[1];
  }

  connectedSheetId = sheetId;
  connectedGid = extractedGid;
  connectedSheetName = `Bug Tracker Sheet (${sheetId.slice(0, 8)}...)`;
  lastSyncedTime = new Date().toISOString();

  const tokens = getTokensFromReq(req);
  const syncResult = await syncWithGoogleSheet(tokens);

  if (!syncResult.success) {
    return res.status(syncResult.isPrivate ? 403 : 400).json({
      error: syncResult.error || 'Failed to sync or read data from the Google Sheet.',
    });
  }

  await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);

  res.json({
    sheet: {
      id: connectedSheetId,
      name: connectedSheetName,
      url: `https://docs.google.com/spreadsheets/d/${connectedSheetId}/edit`,
      lastSynced: lastSyncedTime,
    },
    tasks: activeTasks,
    validationResult: latestValidationReport,
  });
});

// --- GOOGLE SHEETS & DRIVE API ROUTES ---

// List spreadsheets in user's Drive
app.get('/api/sheets/list', async (req: Request, res: Response) => {
  const tokens = getTokensFromReq(req);
  if (!tokens || (!tokens.access_token && !tokens.refresh_token)) {
    return res.status(401).json({ error: 'Google Account not connected or missing OAuth tokens. Please sign in with Google.' });
  }

  try {
    const auth = getOAuth2Client(tokens);
    const drive = google.drive({ version: 'v3', auth });

    const response = await drive.files.list({
      q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
      fields: 'files(id, name, webViewLink, modifiedTime)',
      pageSize: 20,
    });

    res.json({ files: response.data.files || [] });
  } catch (error: any) {
    console.warn('Google Drive list error:', error?.message || error);
    const msg = error?.message || '';
    if (msg.includes('No access, refresh token') || msg.includes('invalid_grant') || error?.code === 401 || error?.code === 403) {
      return res.status(401).json({ error: 'Google authentication session expired or missing token. Please connect your Google Account.' });
    }
    res.status(500).json({ error: error.message || 'Failed to list Google Sheets' });
  }
});

// Create a new Master Google Sheet automatically
app.post('/api/sheets/create', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only Administrator (Admin) account can create Google Sheets.' });
  }

  const tokens = getTokensFromReq(req);
  if (!tokens || (!tokens.access_token && !tokens.refresh_token)) {
    return res.status(401).json({ error: 'Google Account not connected or missing OAuth tokens.' });
  }

  try {
    const auth = getOAuth2Client(tokens);
    const sheets = google.sheets({ version: 'v4', auth });

    const title = req.body.title || `Bug & Task Master Tracker (${new Date().toLocaleDateString()})`;

    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: { title },
        sheets: [
          {
            properties: { title: 'Sheet1' },
            data: [
              {
                startRow: 0,
                startColumn: 0,
                rowData: [
                  {
                    values: SHEET_COLUMNS.map((col) => ({
                      userEnteredValue: { stringValue: col },
                      userEnteredFormat: {
                        textFormat: { bold: true },
                        backgroundColor: { red: 0.9, green: 0.94, blue: 0.98 },
                      },
                    })),
                  },
                  // Add initial sample tasks if requested
                  ...activeTasks.map((t) => ({
                    values: taskToRowArray(t).map((val) => ({
                      userEnteredValue: { stringValue: String(val) },
                    })),
                  })),
                ],
              },
            ],
          },
        ],
      },
    });

    const spreadsheetId = response.data.spreadsheetId;
    const spreadsheetUrl = response.data.spreadsheetUrl;

    connectedSheetId = spreadsheetId || null;
    connectedSheetName = title;
    lastSyncedTime = new Date().toISOString();
    await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);

    res.json({
      success: true,
      sheet: {
        id: connectedSheetId,
        name: connectedSheetName,
        url: spreadsheetUrl,
        lastSynced: lastSyncedTime,
      },
    });
  } catch (error: any) {
    console.error('Error creating Google Sheet:', error);
    res.status(500).json({ error: error.message || 'Failed to create Google Sheet' });
  }
});

// Connect existing Google Sheet by ID or URL
app.post('/api/sheets/connect', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only Administrator (Admin) account can connect Google Sheets.' });
  }

  let { sheetId } = req.body;
  if (!sheetId) {
    return res.status(400).json({ error: 'Sheet ID or URL is required' });
  }

  // Extract ID if URL passed
  if (sheetId.includes('/d/')) {
    const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match) sheetId = match[1];
  }

  connectedSheetId = sheetId;
  connectedSheetName = `Sheet (${sheetId.slice(0, 6)}...)`;
  lastSyncedTime = new Date().toISOString();

  const tokens = getTokensFromReq(req);
  const syncResult = await syncWithGoogleSheet(tokens);

  if (!syncResult.success) {
    return res.status(syncResult.isPrivate ? 403 : 400).json({
      error: syncResult.error || 'Could not load data from Google Sheet.',
    });
  }

  await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);

  res.json({
    success: true,
    sheet: {
      id: connectedSheetId,
      name: connectedSheetName,
      lastSynced: lastSyncedTime,
    },
    tasks: activeTasks,
  });
});

// Disconnect Google Sheet
app.post('/api/sheets/disconnect', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only Administrator (Admin) account can disconnect Google Sheets.' });
  }

  connectedSheetId = null;
  connectedSheetName = null;
  await persistSheetSettingsToFirestore(null, null, lastSyncedTime);
  res.json({ success: true });
});

// Sync Google Sheet manually
app.post('/api/sheets/sync', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  const tokens = getTokensFromReq(req);
  let syncResult: { success: boolean; tasksLoaded: number; error?: string; isPrivate?: boolean } = {
    success: true,
    tasksLoaded: activeTasks.length,
  };

  if (connectedSheetId) {
    syncResult = await syncWithGoogleSheet(tokens);
  }

  if (!syncResult.success) {
    return res.status(syncResult.isPrivate ? 403 : 400).json({
      error: syncResult.error || 'Failed to sync with connected Google Sheet.',
    });
  }

  const userDisplayName = authInfo.email || 'Team Member';
  addAuditLog(
    'SHEET_SYNC',
    'SHEET_SYNCED',
    userDisplayName,
    `Google Sheet synchronized with database (${activeTasks.length} total tasks)`,
    'Sheet'
  );
  res.json({
    success: true,
    lastSynced: lastSyncedTime,
    tasks: activeTasks,
    sheetInfo: connectedSheetId
      ? { id: connectedSheetId, name: connectedSheetName, lastSynced: lastSyncedTime }
      : null,
    auditLogs,
  });
});

// Upload or Paste Manual Spreadsheet Data (CSV / TSV / Excel paste)
app.post('/api/sheets/upload-manual', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Only Administrator (Admin) account can upload or import manual spreadsheet data.' });
  }

  const { rawText, fileName } = req.body;
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return res.status(400).json({ error: 'Please provide valid CSV or TSV spreadsheet text data.' });
  }

  try {
    const rows = parseCSVorTSV(rawText.trim());
    if (rows.length === 0) {
      return res.status(400).json({ error: 'No rows found in the provided spreadsheet data.' });
    }

    const headers = rows[0].map((h) => String(h).trim());
    const tasks: BugTask[] = [];

    // If first row has headers, start from index 1. If no header detected, process row 0.
    const isFirstRowHeader = headers.some(
      (h) => h.toLowerCase().includes('bug') || h.toLowerCase().includes('desc') || h.toLowerCase().includes('status') || h.toLowerCase().includes('stage')
    );
    const startIndex = isFirstRowHeader ? 1 : 0;

    for (let i = startIndex; i < rows.length; i++) {
      if (rows[i] && rows[i].length > 0 && rows[i].some((cell) => cell.length > 0)) {
        tasks.push(rowArrayToTask(rows[i], i + (isFirstRowHeader ? 1 : 1), isFirstRowHeader ? headers : undefined));
      }
    }

    if (tasks.length === 0) {
      return res.status(400).json({ error: 'Could not extract valid bug task rows from the input data.' });
    }

    const validationReport = await validateAndRouteSheetTasks(tasks);
    connectedSheetId = `manual-${Date.now()}`;
    connectedSheetName = fileName ? `Uploaded (${fileName})` : 'Manually Uploaded Spreadsheet Data';
    lastSyncedTime = new Date().toISOString();

    await persistSheetSettingsToFirestore(connectedSheetId, connectedSheetName, lastSyncedTime);

    const userDisplayName = authInfo.email || 'Team Member';
    addAuditLog(
      'SHEET_UPLOAD',
      'SHEET_MODIFIED',
      userDisplayName,
      `Uploaded spreadsheet data (${fileName || 'CSV/TSV'}). ${tasks.length} tasks imported into Master Sheet.`,
      'Sheet'
    );

    res.json({
      success: true,
      sheet: {
        id: connectedSheetId,
        name: connectedSheetName,
        lastSynced: lastSyncedTime,
      },
      tasks: activeTasks,
      validationReport,
      auditLogs,
    });
  } catch (err: any) {
    console.error('Error parsing manual spreadsheet data:', err);
    res.status(500).json({ error: err.message || 'Failed to parse spreadsheet data' });
  }
});

// --- TASK & PIPELINE WORKFLOW ROUTES ---

// GET All Tasks
app.get('/api/tasks', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({
      error: 'Access Denied: Strictly no outside access allowed. Only added team members on the authorized roster are permitted.',
      tasks: [],
      connectedSheet: null,
    });
  }

  const tokens = getTokensFromReq(req);
  if (connectedSheetId && tokens) {
    try {
      await syncWithGoogleSheet(tokens);
    } catch (syncErr) {
      console.warn('Sync with Google Sheet warning during GET /api/tasks:', syncErr);
    }
  }
  res.json({
    tasks: activeTasks,
    connectedSheet: connectedSheetId
      ? { id: connectedSheetId, name: connectedSheetName, lastSynced: lastSyncedTime }
      : null,
  });
});

// CREATE New Bug Task (Logged in Master)
app.post('/api/tasks/create', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({ error: 'Access Denied: Strictly no outside access allowed. Only added roster members can create tasks.' });
  }

  const {
    description,
    priority = 'Medium',
    itemType,
    typeOfTest,
    device,
    gameVersion,
    teamsToAddress,
    reportedBy,
    screenshotUrl,
    storyPoints,
  } = req.body;

  if (!description) {
    return res.status(400).json({ error: 'Description is required' });
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const nextIdNum = 1001 + activeTasks.length;
  const newBugId = `BUG-${nextIdNum}`;

  const teamsStr = (teamsToAddress || '').toLowerCase();
  const isMultiTeam = teamsStr.includes(',') || teamsStr.split(' ').length > 1;

  const newTask: BugTask = {
    bugId: newBugId,
    description,
    reportedDate: todayStr,
    globalStatus: isMultiTeam ? 'In Progress' : 'Open',
    currentStage: isMultiTeam ? 'Parallel Development' : 'Admin',
    priority,
    itemType: itemType || 'Bug',
    typeOfTest: typeOfTest || '',
    device: device || '',
    gameVersion: gameVersion || activeReleaseVersion || '',
    teamsToAddress: teamsToAddress || '',
    reportedBy: reportedBy || 'QA Tester',
    screenshotUrl: screenshotUrl || '',
    storyPoints: storyPoints !== undefined ? Number(storyPoints) : 3,
    admin: {
      assignedTo: 'Admin',
      assignedDate: todayStr,
      expectedCompletionDate: '',
      status: 'Open',
      notes: 'Logged task.',
    },
    design: {
      assignedTo: req.body.design?.assignedTo || req.body.designAssignee || '',
      assignedDate: teamsStr.includes('design') ? todayStr : '',
      expectedCompletionDate: req.body.design?.expectedCompletionDate || '',
      status: req.body.design?.status || (teamsStr.includes('design') ? 'Open' : 'Pending'),
      notes: req.body.design?.notes || '',
    },
    art: {
      assignedTo: req.body.art?.assignedTo || req.body.artAssignee || '',
      assignedDate: teamsStr.includes('art') ? todayStr : '',
      expectedCompletionDate: req.body.art?.expectedCompletionDate || '',
      status: req.body.art?.status || (teamsStr.includes('art') ? 'Open' : 'Pending'),
      notes: req.body.art?.notes || '',
    },
    uiux: {
      assignedTo: req.body.uiux?.assignedTo || req.body.uiuxAssignee || '',
      assignedDate: (teamsStr.includes('ui') || teamsStr.includes('ux')) ? todayStr : '',
      expectedCompletionDate: req.body.uiux?.expectedCompletionDate || '',
      status: req.body.uiux?.status || ((teamsStr.includes('ui') || teamsStr.includes('ux')) ? 'Open' : 'Pending'),
      notes: req.body.uiux?.notes || '',
    },
    backend: {
      assignedTo: req.body.backend?.assignedTo || req.body.backendAssignee || '',
      assignedDate: teamsStr.includes('back') ? todayStr : '',
      expectedCompletionDate: req.body.backend?.expectedCompletionDate || '',
      status: req.body.backend?.status || (teamsStr.includes('back') ? 'Open' : 'Pending'),
      notes: req.body.backend?.notes || '',
    },
    unity: {
      assignedTo: req.body.unity?.assignedTo || req.body.unityAssignee || '',
      assignedDate: teamsStr.includes('unity') ? todayStr : '',
      expectedCompletionDate: req.body.unity?.expectedCompletionDate || '',
      status: req.body.unity?.status || (teamsStr.includes('unity') ? 'Open' : 'Pending'),
      notes: req.body.unity?.notes || '',
    },
    testing: {
      assignedTo: req.body.testing?.assignedTo || req.body.testingAssignee || '',
      assignedDate: teamsStr.includes('test') ? todayStr : '',
      expectedCompletionDate: req.body.testing?.expectedCompletionDate || '',
      status: req.body.testing?.status || (teamsStr.includes('test') ? 'Open' : 'Pending'),
      notes: req.body.testing?.notes || '',
    },
    lastUpdated: new Date().toISOString(),
  };

  activeTasks.unshift(newTask);
  await persistTaskToFirestore(newTask);
  addAuditLog(newBugId, 'BUG_CREATED', 'System/Master', `Logged new bug task: "${description.slice(0, 45)}..."`, 'Master');

  const tokens = getTokensFromReq(req);
  if (connectedSheetId && tokens) {
    await pushTaskToGoogleSheet(tokens, newTask);
  }

  res.json({ success: true, task: newTask });
});

// UPDATE Task (Enforces Sequential Pipeline Logic & Auto-Transitions)
app.post('/api/tasks/update', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({ error: 'Access Denied: Strictly no outside access allowed. Only added roster members can update tasks.' });
  }

  const { bugId, updateData, userRole = 'Admin' } = req.body;
  if (!bugId || !updateData) {
    return res.status(400).json({ error: 'Bug ID and updateData are required' });
  }

  const idx = activeTasks.findIndex((t) => t.bugId === bugId);
  if (idx === -1) {
    return res.status(404).json({ error: `Task ${bugId} not found` });
  }

  const task = { ...activeTasks[idx] };
  const todayStr = new Date().toISOString().split('T')[0];

  // Helper for team key conversion
  const getTeamKey = (t: string): 'admin' | 'design' | 'art' | 'uiux' | 'backend' | 'unity' => {
    if (t === 'Back-end') return 'backend';
    return t.toLowerCase() as any;
  };

  // Check team updates or direct team fields update
  (['admin', 'design', 'art', 'uiux', 'backend', 'unity', 'testing'] as const).forEach((key) => {
    if (updateData[key]) {
      const existingTeamData = (task as any)[key] || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' };
      const prevStatus = existingTeamData ? existingTeamData.status : 'Pending';
      const newStatus = updateData[key].status || prevStatus;

      (task as any)[key] = {
        ...existingTeamData,
        ...updateData[key],
      };

      // Timestamp Assigned Date if newly assigned or missing
      if (updateData[key].assignedTo && !(task as any)[key].assignedDate) {
        (task as any)[key].assignedDate = todayStr;
        addAuditLog(bugId, 'ASSIGNED', userRole, `Assigned ${key.toUpperCase()} task to ${updateData[key].assignedTo}`, key);
      }

      // Log status edit
      if (newStatus !== prevStatus) {
        addAuditLog(bugId, 'STATUS_UPDATE', userRole, `Changed ${key.toUpperCase()} status from "${prevStatus}" to "${newStatus}"`, key);
        if (newStatus === 'Review' && task.globalStatus !== 'Completed') {
          task.globalStatus = 'Review';
        }
      }
    }
  });

  // Global & Stage Updates / Parallel Pipeline Auto-Advancement Rule:
  // Step 1: Admin Completed -> Current_Stage = Design
  // Step 2: Design Completed -> Unblocks Parallel Development (Art, UI/UX, Back-end start in PARALLEL)
  // Step 3: When Art, UI/UX, AND Back-end ALL finish (Completed) -> Current_Stage = Unity
  // Step 4: Unity Completed -> Current_Stage = Testing (QA Review)
  // Step 5: Testing Passed QA -> Current_Stage = Ready for Release (Pending Admin Acceptance)
  // Step 6: Admin Release Acceptance -> Global_Status = Completed

  if (updateData.admin?.status === 'Completed' && task.currentStage === 'Admin') {
    task.currentStage = 'Design';
    task.globalStatus = 'In Progress';
    if (!task.design.assignedDate) task.design.assignedDate = todayStr;
    addAuditLog(bugId, 'STAGE_ADVANCED', 'Admin Manager', 'Admin triage completed. Task moved to Design stage.', 'Design');
  }

  // Trigger parallel work when Design completes
  if (updateData.design?.status === 'Completed' && (task.currentStage === 'Design' || task.currentStage === 'Admin')) {
    task.currentStage = 'Parallel Development';
    task.globalStatus = 'In Progress';
    if (!task.art.assignedDate) task.art.assignedDate = todayStr;
    if (!task.uiux.assignedDate) task.uiux.assignedDate = todayStr;
    if (!task.backend.assignedDate) task.backend.assignedDate = todayStr;
    
    // Set team statuses to Open if currently Pending so teams see active tasks on their boards
    if (!task.art.status || task.art.status === 'Pending') task.art.status = 'Open';
    if (!task.uiux.status || task.uiux.status === 'Pending') task.uiux.status = 'Open';
    if (!task.backend.status || task.backend.status === 'Pending') task.backend.status = 'Open';

    addAuditLog(
      bugId,
      'PARALLEL_DEV_STARTED',
      'Design Team',
      'Design completed! Art, UI/UX, and Back-end teams can now work in parallel.',
      'Parallel Development'
    );
  }

  // Check if all parallel development stages for this task are completed
  if (task.currentStage === 'Parallel Development' || ['Art', 'UIUX', 'Back-end', 'Unity', 'Design'].includes(task.currentStage)) {
    const teamsLower = (task.teamsToAddress || '').toLowerCase();
    
    // Determine which teams are targeted in the parallel phase
    const isTargetedParallel = {
      design: teamsLower.includes('design') || (task.design?.status && task.design.status !== 'Pending'),
      art: teamsLower.includes('art') || (task.art?.status && task.art.status !== 'Pending'),
      uiux: (teamsLower.includes('ui') || teamsLower.includes('ux')) || (task.uiux?.status && task.uiux.status !== 'Pending'),
      backend: teamsLower.includes('back') || (task.backend?.status && task.backend.status !== 'Pending'),
      unityInParallel: teamsLower.includes('unity') || (task.unity?.status && task.unity.status !== 'Pending'),
    };

    // If no team explicitly matched from text or status, default parallel set is Art, UIUX, Back-end
    if (!isTargetedParallel.design && !isTargetedParallel.art && !isTargetedParallel.uiux && !isTargetedParallel.backend && !isTargetedParallel.unityInParallel) {
      isTargetedParallel.art = true;
      isTargetedParallel.uiux = true;
      isTargetedParallel.backend = true;
    }

    const isDesignDone = !isTargetedParallel.design || task.design?.status === 'Completed';
    const isArtDone = !isTargetedParallel.art || task.art?.status === 'Completed';
    const isUiuxDone = !isTargetedParallel.uiux || task.uiux?.status === 'Completed';
    const isBackendDone = !isTargetedParallel.backend || task.backend?.status === 'Completed';
    const isParallelUnityDone = !isTargetedParallel.unityInParallel || task.unity?.status === 'Completed';

    const parallelWorkDone = isDesignDone && isArtDone && isUiuxDone && isBackendDone;

    if (parallelWorkDone) {
      if (isTargetedParallel.unityInParallel) {
        // Unity WAS part of the parallel set -> Wait for Unity to finish as well before advancing to Testing
        if (isParallelUnityDone && task.currentStage !== 'Testing' && task.currentStage !== 'Ready for Release' && task.globalStatus !== 'Completed') {
          task.currentStage = 'Testing';
          task.globalStatus = 'Review';
          if (!task.testing) {
            task.testing = { assignedTo: '', assignedDate: todayStr, expectedCompletionDate: '', status: 'Open', notes: '' };
          }
          if (!task.testing.assignedDate) task.testing.assignedDate = todayStr;
          task.testing.status = 'Open';
          task.testerStatus = 'Ready for Test';

          addAuditLog(
            bugId,
            'STAGE_ADVANCED',
            'Parallel Dev Teams',
            'All parallel development tasks (including Unity) completed! Advanced task to Testing stage for QA review.',
            'Testing'
          );
        }
      } else {
        // Unity was NOT part of parallel set -> Transition task to Unity stage so Unity team can integrate!
        if (task.currentStage !== 'Unity' && task.currentStage !== 'Testing' && task.currentStage !== 'Ready for Release' && task.globalStatus !== 'Completed') {
          task.currentStage = 'Unity';
          task.globalStatus = 'In Progress';
          if (!task.unity) {
            task.unity = { assignedTo: '', assignedDate: todayStr, expectedCompletionDate: '', status: 'Open', notes: '' };
          }
          if (!task.unity.assignedDate) task.unity.assignedDate = todayStr;
          if (!task.unity.status || task.unity.status === 'Pending') task.unity.status = 'Open';

          addAuditLog(
            bugId,
            'STAGE_ADVANCED',
            'Parallel Dev Teams',
            'All parallel development tasks (Art, UI/UX, Back-end) completed! Task advanced to Unity stage for integration.',
            'Unity'
          );
        }
      }
    }
  }

  if (updateData.unity?.status === 'Completed' && task.currentStage === 'Unity') {
    task.currentStage = 'Testing';
    task.globalStatus = 'Review';
    if (!task.testing) {
      task.testing = { assignedTo: '', assignedDate: todayStr, expectedCompletionDate: '', status: 'Open', notes: '' };
    }
    if (!task.testing.assignedDate) task.testing.assignedDate = todayStr;
    task.testerStatus = 'Ready for Test';
    addAuditLog(bugId, 'STAGE_ADVANCED', 'Unity Manager', 'Unity dev completed. Task moved to Testing stage for QA Team review.', 'Testing');
  }

  if (updateData.testing?.status === 'Completed' && task.currentStage === 'Testing') {
    task.currentStage = 'Ready for Release';
    task.globalStatus = 'Review';
    task.testerStatus = 'Passed QA';
    addAuditLog(bugId, 'STAGE_ADVANCED', 'Testing Team', 'Testing Team passed QA. Task moved to Ready for Release for Admin Release Acceptance.', 'Admin');
  }

  // Explicit Tester Workflow Actions
  if (updateData.testerAction === 'SEND_BACK') {
    const targetTeam = (updateData.targetTeam || 'Unity') as CurrentStage;
    const targetKey = targetTeam === 'Back-end' ? 'backend' : (targetTeam.toLowerCase() as keyof BugTask);
    task.currentStage = targetTeam;
    task.globalStatus = 'In Progress';
    task.testerStatus = 'Send Back';
    const feedbackNote = updateData.testerNote || updateData.notes || 'Sent back to Dev team for revisions.';
    task.testerNote = feedbackNote;
    if (task[targetKey as keyof BugTask]) {
      (task[targetKey as keyof BugTask] as any).status = 'In Progress';
    }
    if (!task.testing) {
      task.testing = { assignedTo: '', assignedDate: todayStr, expectedCompletionDate: '', status: 'In Progress', notes: '' };
    }
    task.testing.status = 'In Progress';
    task.testing.notes = `Sent back to ${targetTeam}: ${feedbackNote}`;
    addAuditLog(bugId, 'QA_REJECTED', userRole || 'Tester', `Tester rejected QA & sent task back to ${targetTeam} team: "${feedbackNote}"`, 'Testing');
  }

  if (updateData.testerAction === 'MAKE_FIXED') {
    task.currentStage = 'Ready for Release';
    task.globalStatus = 'Review';
    task.testerStatus = 'Passed QA';
    const verifyNote = updateData.testerNote || updateData.notes || 'Verified fix & Passed QA.';
    task.testerNote = verifyNote;
    if (!task.testing) {
      task.testing = { assignedTo: 'QA Team', assignedDate: todayStr, expectedCompletionDate: todayStr, status: 'Completed', notes: verifyNote };
    } else {
      task.testing.status = 'Completed';
      task.testing.notes = verifyNote;
    }

    // Mark status as Completed across all assigned development teams that worked on this bug
    const teamDepartmentKeys = ['admin', 'design', 'art', 'uiux', 'backend', 'unity'] as const;
    teamDepartmentKeys.forEach((deptKey) => {
      if ((task as any)[deptKey]) {
        if ((task as any)[deptKey].assignedTo || (task as any)[deptKey].status === 'In Progress' || (task as any)[deptKey].status === 'Open' || (task.teamsToAddress || '').toLowerCase().includes(deptKey.replace('backend', 'back'))) {
          (task as any)[deptKey].status = 'Completed';
          if (!(task as any)[deptKey].notes) {
            (task as any)[deptKey].notes = 'Verified fixed in QA testing.';
          }
        }
      }
    });

    addAuditLog(bugId, 'QA_PASSED', userRole || 'Tester', `Tester verified fix (Passed QA). Status set to Completed across all assigned teams. Task advanced to Admin for Release Acceptance.`, 'Testing');
  }

  // Explicit Admin Release Acceptance Actions
  if (updateData.adminAction === 'ACCEPT_RELEASE' || (updateData.globalStatus === 'Completed' && userRole === 'Admin')) {
    task.globalStatus = 'Completed';
    task.currentStage = 'Ready for Release';
    
    // Automatically set status to Completed on all team departments & tester board
    const allTeamDepartmentKeys = ['admin', 'design', 'art', 'uiux', 'backend', 'unity', 'testing'] as const;
    allTeamDepartmentKeys.forEach((deptKey) => {
      if (!task[deptKey]) {
        task[deptKey] = {
          assignedTo: deptKey === 'admin' ? 'Admin' : '',
          assignedDate: todayStr,
          expectedCompletionDate: todayStr,
          status: 'Completed',
          notes: 'Completed & Released by Admin Approval.',
        };
      } else {
        (task[deptKey] as any).status = 'Completed';
        if (!(task[deptKey] as any).notes) {
          (task[deptKey] as any).notes = 'Release approved by Admin.';
        }
      }
    });

    task.testerStatus = 'Passed QA';
    if (!task.testerNote) {
      task.testerNote = updateData.notes || 'Release accepted and marked Completed by Admin.';
    }
    
    addAuditLog(bugId, 'RELEASE_ACCEPTED', userRole || 'Admin', `Admin approved release acceptance for task ${bugId}. Global status & all team department statuses automated to Completed!`, 'Admin');
  }

  if (updateData.adminAction === 'REJECT_RELEASE') {
    const returnStage = (updateData.targetStage || 'Testing') as CurrentStage;
    task.currentStage = returnStage;
    task.globalStatus = 'In Progress';
    addAuditLog(bugId, 'RELEASE_REJECTED', userRole || 'Admin', `Admin returned task from release acceptance back to ${returnStage}: "${updateData.notes || 'Needs further review'}"`, 'Admin');
  }

  if (updateData.subTasks) {
    task.subTasks = updateData.subTasks;
    addAuditLog(bugId, 'SUBTASKS_UPDATED', userRole, `Updated sub-tasks breakdown for task ${bugId}`, userRole);
  }

  if (updateData.assignToTeam) {
    const targetStage = updateData.assignToTeam as CurrentStage;
    task.currentStage = targetStage;
    task.globalStatus = 'In Progress';
    const deptKey = targetStage === 'Back-end' ? 'backend' : (targetStage.toLowerCase() as keyof BugTask);
    if ((task as any)[deptKey]) {
      (task as any)[deptKey].status = 'In Progress';
      if (updateData.assignedTo) {
        (task as any)[deptKey].assignedTo = updateData.assignedTo;
      }
      if (!(task as any)[deptKey].assignedDate) {
        (task as any)[deptKey].assignedDate = todayStr;
      }
    }
    addAuditLog(bugId, 'TASK_ASSIGNED', userRole, `Picked up / assigned task to ${targetStage} team (${updateData.assignedTo || userRole})`, targetStage);
  }

  // Admin Manual Overrides
  if (updateData.currentStage && userRole === 'Admin') {
    const oldStage = task.currentStage;
    task.currentStage = updateData.currentStage;
    addAuditLog(bugId, 'ADMIN_OVERRIDE', 'Admin', `Manual stage override from ${oldStage} to ${updateData.currentStage}`, 'Admin');
  }

  const performerName = authInfo.email || userRole || 'User';

  if (updateData.globalStatus) {
    const oldStatus = task.globalStatus;
    if (oldStatus !== updateData.globalStatus) {
      task.globalStatus = updateData.globalStatus;
      addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated Global Status for Bug #${bugId} from "${oldStatus}" to "${updateData.globalStatus}"`, 'Sheet');
    }
  }

  if (updateData.description && updateData.description !== task.description) {
    const oldDesc = task.description;
    task.description = updateData.description;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated description for Bug #${bugId}: "${updateData.description.slice(0, 40)}..."`, 'Sheet');
  }

  if (updateData.priority && updateData.priority !== task.priority) {
    const oldPriority = task.priority;
    task.priority = updateData.priority;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated priority for Bug #${bugId} from "${oldPriority}" to "${updateData.priority}"`, 'Sheet');
  }

  if (updateData.developerNote !== undefined && updateData.developerNote !== task.developerNote) {
    task.developerNote = updateData.developerNote;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated developer notes for Bug #${bugId}`, 'Sheet');
  }

  if (updateData.testerNote !== undefined && updateData.testerNote !== task.testerNote) {
    task.testerNote = updateData.testerNote;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated tester notes for Bug #${bugId}`, 'Sheet');
  }

  if (updateData.teamsToAddress !== undefined && updateData.teamsToAddress !== task.teamsToAddress) {
    task.teamsToAddress = updateData.teamsToAddress;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated target teams for Bug #${bugId} to "${updateData.teamsToAddress}"`, 'Sheet');
  }

  if (updateData.device !== undefined && updateData.device !== task.device) {
    task.device = updateData.device;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated device info for Bug #${bugId} to "${updateData.device}"`, 'Sheet');
  }

  if (updateData.gameVersion !== undefined && updateData.gameVersion !== task.gameVersion) {
    task.gameVersion = updateData.gameVersion;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated game version for Bug #${bugId} to "${updateData.gameVersion}"`, 'Sheet');
  }

  if (updateData.itemType && updateData.itemType !== task.itemType) {
    task.itemType = updateData.itemType;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated classification for Bug #${bugId} to "${updateData.itemType}"`, 'Sheet');
  }

  if (updateData.typeOfTest && updateData.typeOfTest !== task.typeOfTest) {
    task.typeOfTest = updateData.typeOfTest;
    addAuditLog(bugId, 'SHEET_CELL_UPDATED', performerName, `Updated type of test for Bug #${bugId} to "${updateData.typeOfTest}"`, 'Sheet');
  }

  if (updateData.storyPoints !== undefined) {
    task.storyPoints = Number(updateData.storyPoints) || 0;
    addAuditLog(bugId, 'ESTIMATION_UPDATED', userRole, `Updated story points estimation to ${task.storyPoints} pts`, userRole);
  }

  task.lastUpdated = new Date().toISOString();
  activeTasks[idx] = task;
  await persistTaskToFirestore(task);

  // Push cell update directly to Google Sheet if connected
  const tokens = getTokensFromReq(req);
  if (connectedSheetId && tokens) {
    await pushTaskToGoogleSheet(tokens, task);
  }

  res.json({ success: true, task, auditLogs });
});

// GET Release Config & Active Build Version
app.get('/api/release-version', async (req: Request, res: Response) => {
  res.json({
    activeReleaseVersion,
    playStorePackageId,
    releaseVersionLastUpdated,
  });
});

// POST Update Release Config or Fetch from Play Store
app.post('/api/release-version', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({ error: 'Access Denied' });
  }

  const { newVersion, packageId, fetchPlayStore } = req.body || {};
  let updatedVersion = activeReleaseVersion;
  let fetchNotice = '';

  if (packageId !== undefined) {
    playStorePackageId = String(packageId).trim();
  }

  if (fetchPlayStore && playStorePackageId) {
    const playRes = await fetchPlayStoreVersionFromWeb(playStorePackageId);
    if (playRes.version) {
      updatedVersion = playRes.version.startsWith('v') ? playRes.version : `v${playRes.version}`;
      activeReleaseVersion = updatedVersion;
      fetchNotice = `Successfully fetched latest version ${updatedVersion} from Play Store!`;
    } else {
      fetchNotice = `Play Store Fetch Note: ${playRes.error || 'Could not auto-detect version'}`;
    }
  } else if (newVersion && String(newVersion).trim()) {
    activeReleaseVersion = String(newVersion).trim();
    updatedVersion = activeReleaseVersion;
  }

  releaseVersionLastUpdated = new Date().toISOString();

  // Persist to Firestore
  if (isFirestoreAvailable) {
    setDoc(doc(db, 'settings', 'releaseConfig'), {
      activeReleaseVersion,
      playStorePackageId,
      releaseVersionLastUpdated,
    }).catch(() => {});
  }

  addAuditLog(
    'SYSTEM',
    'RELEASE_CONFIG_UPDATED',
    authInfo.email || 'Admin',
    `Active release build version set to "${activeReleaseVersion}". ${fetchNotice}`,
    'Admin'
  );

  res.json({
    success: true,
    activeReleaseVersion,
    playStorePackageId,
    releaseVersionLastUpdated,
    notice: fetchNotice,
  });
});

// ─── BACKUP API ENDPOINTS ────────────────────────────────────────────────────

// GET /api/backups — list all available backup snapshots (Admin only)
app.get('/api/backups', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized || authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const backups = await fetchAllBackupMetas();
  res.json({ backups, retentionDays: BACKUP_RETENTION_DAYS });
});

// POST /api/backups/trigger — manually trigger a backup snapshot (Admin only)
app.post('/api/backups/trigger', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized || authInfo.userRole !== 'Admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const result = await createDailyBackup(authInfo.email || 'Admin (manual)');
  if (!result) {
    return res.status(503).json({ error: 'Backup failed. Firestore may be unavailable.' });
  }
  // Also run cleanup while we're at it
  cleanupOldBackups().catch(() => {});
  res.json({ success: true, backup: result });
});

// POST /api/tasks/import — Bulk import/restore tasks from CSV or JSON backup file (Authorized users)
app.post('/api/tasks/import', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({ error: 'Access Denied: Only authorized users can import data.' });
  }

  const { tasks: importedTasks } = req.body;
  if (!Array.isArray(importedTasks) || importedTasks.length === 0) {
    return res.status(400).json({ error: 'No valid tasks provided for import.' });
  }

  let successCount = 0;
  for (const item of importedTasks) {
    if (!item.bugId || !item.description) continue;
    const existingIdx = activeTasks.findIndex((t) => t.bugId === item.bugId);
    const sanitizedTask: BugTask = {
      bugId: String(item.bugId),
      description: String(item.description),
      reportedDate: item.reportedDate || new Date().toISOString().split('T')[0],
      globalStatus: item.globalStatus || 'Open',
      currentStage: item.currentStage || 'Admin',
      priority: item.priority || 'Medium',
      itemType: item.itemType || 'Bug',
      typeOfTest: item.typeOfTest || '',
      device: item.device || '',
      gameVersion: item.gameVersion || '',
      teamsToAddress: item.teamsToAddress || '',
      reportedBy: item.reportedBy || 'QA Tester',
      screenshotUrl: item.screenshotUrl || '',
      storyPoints: item.storyPoints !== undefined ? Number(item.storyPoints) : 3,
      admin: item.admin || { assignedTo: 'Admin', assignedDate: '', expectedCompletionDate: '', status: 'Open', notes: '' },
      design: item.design || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      art: item.art || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      uiux: item.uiux || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      backend: item.backend || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      unity: item.unity || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      testing: item.testing || { assignedTo: '', assignedDate: '', expectedCompletionDate: '', status: 'Pending', notes: '' },
      subTasks: Array.isArray(item.subTasks) ? item.subTasks : [],
      lastUpdated: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      activeTasks[existingIdx] = sanitizedTask;
    } else {
      activeTasks.push(sanitizedTask);
    }
    await persistTaskToFirestore(sanitizedTask);
    successCount++;
  }

  addAuditLog(
    'SYSTEM',
    'BACKUP_RESTORE_IMPORT',
    authInfo.email || 'Admin',
    `Bulk imported & restored ${successCount} tasks from file.`,
    'Master'
  );

  res.json({ success: true, count: successCount });
});

// POST /api/ai/analyze-bug — Google AI Studio / Gemini Bug Auto-Analyzer
app.post('/api/ai/analyze-bug', async (req: Request, res: Response) => {
  const { description } = req.body;
  if (!description) {
    return res.status(400).json({ error: 'Bug description is required for AI analysis.' });
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    return res.status(503).json({
      error: 'Google AI Studio GEMINI_API_KEY is not set. Get a free API key at https://aistudio.google.com/app/apikey and set GEMINI_API_KEY=your_key in your .env or Cloud environment.',
    });
  }

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const response = await aiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Analyze this game development bug report and return a JSON object with: priority (Low/Medium/High/Critical), itemType (Bug/Feature Request/UIUX Polish/Backend API/Performance/Art Asset), targetTeam (Unity/Back-end/UIUX/Art/Design/Testing), estimatedStoryPoints (1 to 13), and summaryNote.\n\nBug Description: "${description}"`,
    });
    res.json({ success: true, aiAnalysis: response.text });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Google AI Studio request failed' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

// GET Audit Logs
app.get('/api/audit-logs', async (req: Request, res: Response) => {
  const authInfo = await getReqAccessInfo(req);
  if (!authInfo.isAuthorized) {
    return res.status(403).json({ error: 'Access Denied: Strictly no outside access allowed.', logs: [] });
  }
  res.json({ logs: auditLogs });
});

// Express API 404 handler for missing API routes
app.use('/api/*', (req: Request, res: Response) => {
  res.status(404).json({ error: `API route not found: ${req.originalUrl}` });
});

// Global API error handler
app.use((err: any, req: Request, res: Response, next: any) => {
  if (req.originalUrl && req.originalUrl.startsWith('/api')) {
    console.error('API Error:', err);
    return res.status(500).json({ error: err?.message || 'Internal Server Error' });
  }
  next(err);
});

// START EXPRESS SERVER & VITE MIDDLEWARE
async function startServer() {
  // Load state asynchronously without blocking server boot
  loadStateFromFirestore()
    .then(async () => {
      // After state is loaded, check if today's backup already exists
      const alreadyBacked = await todayBackupExists();
      if (!alreadyBacked) {
        console.log('[Backup] No backup found for today — creating startup snapshot...');
        await createDailyBackup('server-startup');
        await cleanupOldBackups();
      } else {
        console.log(`[Backup] Today's backup (${getTodayDateIST()}) already exists. Skipping.`);
      }

      // Schedule next backup at midnight IST every 24 hours
      const now = new Date();
      const istOffset = 5.5 * 60 * 60 * 1000;
      const nowIST = new Date(now.getTime() + istOffset);
      const midnightIST = new Date(nowIST);
      midnightIST.setUTCHours(18, 30, 0, 0); // 18:30 UTC = 00:00 IST
      if (midnightIST.getTime() <= now.getTime()) {
        midnightIST.setDate(midnightIST.getDate() + 1);
      }
      const msUntilMidnight = midnightIST.getTime() - now.getTime();

      setTimeout(() => {
        // Run at midnight IST, then every 24h
        createDailyBackup('daily-scheduler').then(() => cleanupOldBackups()).catch(console.error);
        setInterval(() => {
          createDailyBackup('daily-scheduler').then(() => cleanupOldBackups()).catch(console.error);
        }, 24 * 60 * 60 * 1000);
      }, msUntilMidnight);

      const hoursUntil = (msUntilMidnight / 3600000).toFixed(1);
      console.log(`[Backup] Daily scheduler armed — next run at midnight IST (~${hoursUntil}h from now).`);
    })
    .catch((err) => console.warn('Background Firestore state load warning:', err));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
