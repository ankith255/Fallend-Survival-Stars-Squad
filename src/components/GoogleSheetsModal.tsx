import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  X,
  Plus,
  Link,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  FolderOpen,
  Sparkles,
  Unlink,
  Upload,
  FileText,
  ClipboardList,
} from 'lucide-react';
import { AuthStatus, GoogleSheetInfo } from '../types';
import {
  fetchUserSpreadsheets,
  createMasterSheet,
  connectSheetByUrl,
  disconnectSheet,
  uploadManualSheetData,
  syncSheetNow,
} from '../services/api';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  authStatus: AuthStatus;
  sheetInfo: GoogleSheetInfo | null;
  onSheetConnected: (sheet: GoogleSheetInfo) => void;
  onSheetDisconnected: () => void;
  onGoogleLogin: () => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  isOpen,
  onClose,
  authStatus,
  sheetInfo,
  onSheetConnected,
  onSheetDisconnected,
  onGoogleLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'URL' | 'MANUAL' | 'DRIVE'>('URL');
  const [spreadsheets, setSpreadsheets] = useState<any[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [pasteDataInput, setPasteDataInput] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const isAdmin = authStatus.authenticated && authStatus.userRole === 'Admin';

  useEffect(() => {
    if (isOpen && activeTab === 'DRIVE') {
      loadDriveFiles();
    }
  }, [isOpen, activeTab, authStatus.authenticated]);

  const loadDriveFiles = async () => {
    if (!authStatus.authenticated) {
      setDriveError('Google Account authentication required to list files from Google Drive.');
      return;
    }
    setLoadingDrive(true);
    setDriveError('');
    try {
      const files = await fetchUserSpreadsheets();
      setSpreadsheets(files);
    } catch (err: any) {
      setDriveError(err.message || 'Failed to load Google Drive spreadsheets. Please check your Google Account connection.');
    } finally {
      setLoadingDrive(false);
    }
  };

  const handleCreateNewSheet = async () => {
    if (!isAdmin) {
      setErrorMessage('Action Restricted: Only Administrator (Admin) account can connect or create Google Sheets.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const result = await createMasterSheet();
      setSuccessMessage('Successfully created new Master Google Sheet!');
      onSheetConnected(result.sheet);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create Google Sheet');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConnectUrl = async (sheetIdOrUrl: string) => {
    if (!isAdmin) {
      setErrorMessage('Action Restricted: Only Administrator (Admin) account can connect Google Sheet URL.');
      return;
    }
    if (!sheetIdOrUrl.trim()) return;
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const result = await connectSheetByUrl(sheetIdOrUrl.trim());
      setSuccessMessage('Successfully connected to Google Sheet and synced row data!');
      onSheetConnected(result.sheet);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to connect sheet');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setErrorMessage('');
    setSuccessMessage('');

    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      setErrorMessage(
        'Excel binary files (.xlsx/.xls) cannot be read directly as plain text. Please save or export your file as CSV (.csv) or TSV (.tsv), or copy and paste the rows directly into the text box below.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setPasteDataInput(content);
        setSuccessMessage(`Loaded ${file.name}. Click "Import & Parse Rows" below to load into the Master Database.`);
      }
    };
    reader.readAsText(file);
  };

  const handleImportManualData = async () => {
    if (!isAdmin) {
      setErrorMessage('Action Restricted: Only Administrator (Admin) account can import manual spreadsheet data.');
      return;
    }
    if (!pasteDataInput.trim()) return;
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const result = await uploadManualSheetData(pasteDataInput.trim(), selectedFileName || 'Uploaded CSV/TSV');
      setSuccessMessage('Successfully imported spreadsheet rows and synced all data directly into the Master Database table!');
      onSheetConnected(result.sheet);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to import spreadsheet data');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!isAdmin) {
      setErrorMessage('Action Restricted: Only Administrator (Admin) account can disconnect Google Sheet connection.');
      return;
    }
    await disconnectSheet();
    onSheetDisconnected();
    setSuccessMessage('Disconnected from current sheet source');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-lg max-w-2xl w-full p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-600">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Google Sheet Connection & Data Source</h2>
              <p className="text-xs text-slate-500">
                Connect via URL, select from Google Drive, or manually upload/paste CSV/TSV data.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Access Restriction Warning for Non-Admin */}
        {!isAdmin && (
          <div className="mt-4 p-3 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              <strong>Access Restricted:</strong> Google Sheet database connection, auto-creation, and disconnect options are restricted strictly to <strong>Administrator (Admin)</strong> account. Users logged in as <strong>{authStatus.userRole || 'Lead'}</strong> have read-only view access.
            </span>
          </div>
        )}

        {/* Success / Error Banners */}
        {successMessage && (
          <div className="mt-4 p-3 rounded bg-green-50 border border-green-200 text-green-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Current Connection Status */}
        {sheetInfo && (
          <div className="mt-4 p-4 rounded bg-slate-50 border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Currently Connected & Master Database Synced
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-1">{sheetInfo.name}</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  ID: {sheetInfo.id} {sheetInfo.lastSynced ? `• Last Synced: ${new Date(sheetInfo.lastSynced).toLocaleTimeString()}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    setIsSubmitting(true);
                    setErrorMessage('');
                    try {
                      const res = await syncSheetNow();
                      if (res.sheetInfo) onSheetConnected(res.sheetInfo);
                      setSuccessMessage('Successfully synced latest spreadsheet rows directly into Master Database Table!');
                    } catch (e: any) {
                      setErrorMessage('Sync failed: ' + (e.message || 'Error communicating with server'));
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                  title="Pull latest sheet rows and sync directly to master database table"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
                  <span>{isSubmitting ? 'Syncing...' : 'Sync to Master DB'}</span>
                </button>

                {sheetInfo.url && (
                  <a
                    href={sheetInfo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shadow-sm"
                  >
                    <span>Open Sheet</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  onClick={handleDisconnect}
                  disabled={!isAdmin}
                  className="p-1.5 rounded text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  title={isAdmin ? "Disconnect Sheet Source" : "Disconnecting sheet source is restricted strictly to Admin role"}
                >
                  <Unlink className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs for Connection Methods */}
        <div className="mt-5 flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab('URL')}
            className={`px-4 py-2 font-bold text-xs flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'URL'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Link className="h-3.5 w-3.5" />
            <span>Connect via URL / ID</span>
          </button>

          <button
            onClick={() => setActiveTab('MANUAL')}
            className={`px-4 py-2 font-bold text-xs flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'MANUAL'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Manual Upload / Paste CSV</span>
          </button>

          {authStatus.authenticated && (
            <button
              onClick={() => setActiveTab('DRIVE')}
              className={`px-4 py-2 font-bold text-xs flex items-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'DRIVE'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Google Drive Files</span>
            </button>
          )}
        </div>

        {/* TAB 1: Connect via URL or ID */}
        {activeTab === 'URL' && (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded bg-slate-50 border border-slate-200">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Link className="h-4 w-4 text-indigo-600" />
                <span>Google Sheet Link or Sheet ID</span>
              </label>
              <p className="text-xs text-slate-500 mb-3">
                Paste any Google Spreadsheet URL (public viewable link or shared sheet) or Sheet ID.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
                  value={manualUrlInput}
                  onChange={(e) => setManualUrlInput(e.target.value)}
                  disabled={!isAdmin}
                  className="flex-1 bg-white border border-slate-200 rounded px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 disabled:bg-slate-100 disabled:text-slate-400"
                />
                <button
                  onClick={() => handleConnectUrl(manualUrlInput)}
                  disabled={!isAdmin || !manualUrlInput.trim() || isSubmitting}
                  className="px-4 py-2 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                  title={isAdmin ? "Connect Google Sheet" : "Connecting Sheet URL is restricted strictly to Admin"}
                >
                  {isSubmitting ? 'Connecting...' : 'Connect Sheet URL'}
                </button>
              </div>
            </div>

            {/* Quick Create option */}
            {authStatus.authenticated && (
              <div className="p-4 rounded bg-indigo-50/60 border border-indigo-200 flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Auto-Create Master Google Sheet in Drive</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Creates a pre-formatted sheet in your Drive with all 31 bug tracker columns.
                  </p>
                </div>
                <button
                  onClick={handleCreateNewSheet}
                  disabled={!isAdmin || isSubmitting}
                  className="px-3.5 py-1.5 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 disabled:opacity-50 cursor-pointer"
                  title={isAdmin ? "Create Master Sheet" : "Creating Master Sheet is restricted strictly to Admin"}
                >
                  Create Master Sheet
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Manual Upload / Copy-Paste Data */}
        {activeTab === 'MANUAL' && (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Upload className="h-4 w-4 text-indigo-600" />
                  <span>Option A: Upload CSV or TSV File</span>
                </label>
                <div className="flex items-center gap-3 mt-2">
                  <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors">
                    <FileText className="h-4 w-4 text-indigo-600" />
                    <span>Choose File (.csv, .tsv, .txt)</span>
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {selectedFileName && (
                    <span className="text-xs text-slate-600 font-mono bg-slate-100 px-2 py-1 rounded">
                      {selectedFileName}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <ClipboardList className="h-4 w-4 text-indigo-600" />
                  <span>Option B: Direct Copy-Paste Spreadsheet Text</span>
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Copy cells from Google Sheets or Excel and paste directly below:
                </p>
                <textarea
                  rows={6}
                  placeholder="Bug_ID, Description, Reported_Date, Global_Status, Current_Stage, Priority...&#10;BUG-1001, Login button unresponsive on iOS, 2026-07-27, Open, Design, High..."
                  value={pasteDataInput}
                  onChange={(e) => setPasteDataInput(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded p-3 text-xs font-mono text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                ></textarea>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleImportManualData}
                  disabled={!isAdmin || !pasteDataInput.trim() || isSubmitting}
                  className="px-5 py-2 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  title={isAdmin ? "Import & Validate Rows" : "Importing spreadsheet data is restricted strictly to Admin"}
                >
                  <Upload className="h-4 w-4" />
                  <span>{isSubmitting ? 'Importing Data...' : 'Import & Validate Rows'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Google Drive Files */}
        {activeTab === 'DRIVE' && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FolderOpen className="h-4 w-4 text-indigo-600" />
                <span>Select Sheet from Google Drive</span>
              </h3>
              {authStatus.authenticated && (
                <button
                  onClick={loadDriveFiles}
                  disabled={loadingDrive}
                  className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingDrive ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {!authStatus.authenticated ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded text-center space-y-3">
                <p className="text-xs text-amber-900 font-medium">
                  Google Account authentication required to browse and select files directly from your Google Drive.
                </p>
                <button
                  onClick={onGoogleLogin}
                  className="px-4 py-2 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors inline-flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Sign In with Google</span>
                </button>
              </div>
            ) : driveError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded space-y-3">
                <div className="flex items-start gap-2 text-rose-800 text-xs">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Unable to list Google Drive files</p>
                    <p className="mt-0.5 text-rose-700">{driveError}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={onGoogleLogin}
                    className="px-3 py-1.5 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                  >
                    Connect / Reconnect Google Account
                  </button>
                  <button
                    onClick={loadDriveFiles}
                    className="px-3 py-1.5 rounded text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded max-h-56 overflow-y-auto divide-y divide-slate-200">
                {loadingDrive ? (
                  <div className="p-6 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                    <RefreshCw className="h-5 w-5 text-indigo-600 animate-spin" />
                    <span className="font-medium text-slate-700">Connecting to Google Drive and fetching spreadsheets...</span>
                  </div>
                ) : spreadsheets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 space-y-3">
                    <p>No Google Sheets found in your Google Drive account.</p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={handleCreateNewSheet}
                        disabled={!isAdmin || isSubmitting}
                        className="px-3.5 py-1.5 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isSubmitting ? 'Creating Sheet...' : 'Create New Master Sheet'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  spreadsheets.map((file) => (
                    <div
                      key={file.id}
                      className="p-3 flex items-center justify-between hover:bg-white transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-xs font-semibold text-slate-900 truncate">{file.name}</p>
                        <p className="text-[10px] text-slate-500">
                          Modified: {file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : 'N/A'}
                        </p>
                      </div>
                      <button
                        onClick={() => handleConnectUrl(file.id)}
                        disabled={!isAdmin || isSubmitting}
                        className="px-3 py-1.5 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shrink-0 disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-sm"
                        title={isAdmin ? "Connect this Sheet" : "Connecting Sheet is restricted strictly to Admin"}
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="h-3 w-3 animate-spin" />
                            <span>Connecting...</span>
                          </>
                        ) : (
                          <span>Connect</span>
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
