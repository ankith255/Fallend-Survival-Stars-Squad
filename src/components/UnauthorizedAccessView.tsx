import React, { useState } from 'react';
import { ShieldAlert, Mail, Send, LogOut, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { requestUserAccess } from '../services/api';

interface UnauthorizedAccessViewProps {
  email?: string;
  onLogout: () => void;
  onRequestSubmitted?: () => void;
}

export const UnauthorizedAccessView: React.FC<UnauthorizedAccessViewProps> = ({
  email,
  onLogout,
  onRequestSubmitted,
}) => {
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await requestUserAccess(notes.trim() || 'Requesting team access');
      setIsSubmitted(true);
      if (onRequestSubmitted) onRequestSubmitted();
    } catch (err: any) {
      setError(err.message || 'Failed to submit request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-slate-100">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl text-center space-y-6">
        
        {/* Icon & Shield Badge */}
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold text-white tracking-tight">Authorization Required</h2>
          <p className="text-xs text-slate-400">
            You are signed in as <span className="font-semibold text-slate-200">{email || 'Google User'}</span>.
          </p>
        </div>

        <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl text-left text-xs text-slate-300 space-y-2">
          <p className="font-semibold text-amber-400 flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Google Email Access Control Active</span>
          </p>
          <p className="text-slate-400 leading-relaxed">
            The administrator must add your Google email address to the authorized team roster before granting access to team bug boards and pipeline tasks.
          </p>
        </div>

        {isSubmitted ? (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-300 text-xs space-y-2">
            <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto" />
            <div className="font-bold text-sm">Access Request Submitted!</div>
            <p className="text-emerald-400/80">
              The Admin has been notified. Once approved, refresh or re-sign in to access your team board.
            </p>
          </div>
        ) : (
          <form onSubmit={handleRequestAccess} className="space-y-3 text-left">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Optional Note for Admin (e.g. your team / role)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hi Admin, please authorize my email for Back-end team access..."
                rows={2}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {error && <div className="text-rose-400 text-xs">{error}</div>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{isSubmitting ? 'Sending Request...' : 'Request Access from Admin'}</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500">Need a different account?</span>
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 text-slate-400 hover:text-rose-400 transition-colors font-medium"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

      </div>
    </div>
  );
};
