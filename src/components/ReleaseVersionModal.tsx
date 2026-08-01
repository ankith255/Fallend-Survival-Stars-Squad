import React, { useState, useEffect } from 'react';
import { X, Smartphone, RefreshCw, Check, AlertCircle, Sparkles, Download, Layers } from 'lucide-react';
import { fetchReleaseVersion, updateReleaseConfig } from '../services/api';

interface ReleaseVersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVersionUpdated?: (newVersion: string) => void;
}

export const ReleaseVersionModal: React.FC<ReleaseVersionModalProps> = ({
  isOpen,
  onClose,
  onVersionUpdated,
}) => {
  const [activeVersion, setActiveVersion] = useState('v1.0.5');
  const [packageId, setPackageId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingPlayStore, setIsFetchingPlayStore] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      fetchReleaseVersion()
        .then((data) => {
          setActiveVersion(data.activeReleaseVersion || 'v1.0.5');
          setPackageId(data.playStorePackageId || '');
        })
        .finally(() => setIsLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVersion.trim()) return;
    setIsLoading(true);
    setMessage(null);
    try {
      const res = await updateReleaseConfig({
        newVersion: activeVersion.trim(),
        packageId: packageId.trim(),
      });
      setActiveVersion(res.activeReleaseVersion);
      setMessage({ text: 'Active Release Build Version updated successfully ✓' });
      if (onVersionUpdated) onVersionUpdated(res.activeReleaseVersion);
      setTimeout(() => onClose(), 1500);
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to update release version', isError: true });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFetchPlayStore = async () => {
    if (!packageId.trim()) {
      setMessage({ text: 'Please enter a Play Store Android Package ID (e.g. com.game.fallend)', isError: true });
      return;
    }
    setIsFetchingPlayStore(true);
    setMessage(null);
    try {
      const res = await updateReleaseConfig({
        packageId: packageId.trim(),
        fetchPlayStore: true,
      });
      setActiveVersion(res.activeReleaseVersion);
      if (res.notice) {
        setMessage({ text: res.notice, isError: res.notice.includes('Note:') || res.notice.includes('Could not') });
      } else {
        setMessage({ text: `Fetched version ${res.activeReleaseVersion} from Play Store! ✓` });
      }
      if (onVersionUpdated) onVersionUpdated(res.activeReleaseVersion);
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to fetch Play Store version', isError: true });
    } finally {
      setIsFetchingPlayStore(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl relative">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Release Build & Play Store Sync</h2>
              <p className="text-xs text-slate-500">Auto-picked when testers log bugs</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {message && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs flex items-center gap-2 ${
              message.isError
                ? 'bg-rose-50 border border-rose-200 text-rose-700'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium'
            }`}
          >
            {message.isError ? <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" /> : <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveManual} className="mt-5 space-y-4 text-xs">
          
          {/* Active Build Version Field */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
              Active Build / Release Version *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                placeholder="e.g. v1.0.5 or v1.0.6-build.1042"
                value={activeVersion}
                onChange={(e) => setActiveVersion(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-indigo-700 focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
              <span className="absolute right-2.5 top-2 text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                Live Build
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              This version is automatically assigned when testers create or verify bug reports.
            </p>
          </div>

          {/* Play Store Package Sync */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>Google Play Store Package ID</span>
              </label>
              <span className="text-[10px] font-semibold text-slate-500">Auto-Fetch</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="com.gamestudio.fallendsurvival"
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleFetchPlayStore}
                disabled={isFetchingPlayStore || !packageId.trim()}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-all shadow-2xs disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                title="Fetch latest version string directly from Play Store"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetchingPlayStore ? 'animate-spin' : ''}`} />
                <span>{isFetchingPlayStore ? 'Fetching...' : 'Fetch Version'}</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-500">
              Enter your Android package name to automatically fetch the published Play Store version string whenever a new update releases.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Set Active Release'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
