import React, { useState } from 'react';
import { X, Mail, ShieldCheck, Key, HelpCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { loginWithPassword } from '../services/api';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: () => void;
  onLaunchOAuthPopup: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onLaunchOAuthPopup,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  if (!isOpen) return null;

  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await loginWithPassword(email.trim(), password);
      if (res.noPasswordSet) {
        setErrorMsg(res.error || 'No password set for this account. Contact an Administrator.');
        return;
      }
      onLoginSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Team Sign In</h2>
              <p className="text-xs text-slate-400">Email & password required for access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">

          {/* Access Levels Banner */}
          <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-bold text-indigo-300 uppercase tracking-wider text-[10px]">
                Roster-Protected Access
              </p>
              <span className="text-[10px] text-amber-400 font-semibold">Admin Authorized Only</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Only authorized team members with a valid password can access this workspace.
            </p>
            <div className="grid grid-cols-3 gap-2 text-[11px] text-center font-semibold pt-1">
              <span className="py-1 px-1.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                ⚡ Admin
              </span>
              <span className="py-1 px-1.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                👑 Lead
              </span>
              <span className="py-1 px-1.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20">
                🛠️ Dev
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-950/80 border border-rose-800/80 rounded-lg text-xs text-rose-200 space-y-1">
              <div className="font-bold flex items-center gap-1 text-rose-300">
                <ShieldCheck className="h-4 w-4 text-rose-400 shrink-0" />
                <span>Sign In Failed</span>
              </div>
              <p className="leading-relaxed text-rose-200/90">{errorMsg}</p>
            </div>
          )}

          {/* Email + Password Sign-In Form */}
          <form onSubmit={handleDirectSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  autoComplete="email"
                  className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full pl-9 pr-10 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2 text-slate-500 hover:text-slate-300 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                Forgot your password?
              </button>
            </div>
          </form>

          <div className="relative flex items-center justify-center my-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-800"></div></div>
            <span className="relative px-3 bg-slate-900 text-xs text-slate-500 uppercase font-medium">Or</span>
          </div>

          {/* OAuth Redirect Login */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                onLaunchOAuthPopup();
                onClose();
              }}
              className="w-full py-2 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Key className="h-4 w-4 text-indigo-400" />
              <span>Sign In with Google OAuth Popup</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInstructions(!showInstructions)}
              className="w-full text-center text-xs text-indigo-400 hover:text-indigo-300 flex items-center justify-center gap-1 transition-colors"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>How to configure Google OAuth?</span>
            </button>

            {showInstructions && (
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg text-xs text-slate-300 space-y-2 text-left leading-relaxed">
                <p className="font-semibold text-indigo-300 flex items-center gap-1">
                  <Key className="h-3.5 w-3.5" /> GCP OAuth Credentials Guide:
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-400">
                  <li>Go to <strong>Google Cloud Console Credentials</strong>.</li>
                  <li>Click <strong>Create Credentials &gt; OAuth client ID</strong>.</li>
                  <li>Select <strong>Web application</strong>.</li>
                  <li>Add <strong>Authorized redirect URI</strong>: <code className="text-xs bg-slate-900 px-1 py-0.5 rounded text-indigo-300">/api/auth/callback</code></li>
                  <li>Set environment variables <code className="text-indigo-300">OAUTH_CLIENT_ID</code> and <code className="text-indigo-300">OAUTH_CLIENT_SECRET</code>.</li>
                </ol>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
        onSuccess={() => {
          setShowForgotPassword(false);
          setPassword('');
          onLoginSuccess();
          onClose();
        }}
      />
    </div>
  );
};
