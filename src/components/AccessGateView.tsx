import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  ArrowRight,
  ShieldAlert,
  KeyRound,
  UserPlus,
  LogIn,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { loginWithPassword, requestUserAccess } from '../services/api';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface AccessGateViewProps {
  onLoginSuccess: () => void;
  onLaunchOAuthPopup: () => void;
}

export const AccessGateView: React.FC<AccessGateViewProps> = ({
  onLoginSuccess,
  onLaunchOAuthPopup,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  
  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNoPassword, setLoginNoPassword] = useState(false);

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState('Back-end');
  const [regReason, setRegReason] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState('');
  const [regError, setRegError] = useState('');

  // Direct Email + Password Login submit
  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) return;
    setIsLoggingIn(true);
    setLoginError('');
    setLoginNoPassword(false);
    try {
      const res = await loginWithPassword(loginEmail.trim(), loginPassword);
      if (res.noPasswordSet) {
        setLoginNoPassword(true);
        setLoginError(res.error || 'No password has been set for this account. Contact an Administrator.');
        return;
      }
      onLoginSuccess();
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Registration Request submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEmail.trim() || !regName.trim()) return;
    setIsRegistering(true);
    setRegError('');
    setRegSuccessMsg('');

    try {
      // Submit a Pending access request — no login token needed
      const note = `Requested Role: ${regRole}. ${regReason.trim() ? 'Note: ' + regReason.trim() : ''} Name: ${regName.trim()}`;
      // We call the request-access endpoint without a session (server will create a Pending entry)
      const res = await fetch('/api/users/request-access-public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail.trim(), name: regName.trim(), role: regRole, notes: note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to submit registration');

      setRegSuccessMsg(
        `Registration request for ${regEmail} (${regRole} Role) submitted. The System Administrator will review your request and set your password.`
      );
    } catch (err: any) {
      setRegError(err.message || 'Failed to submit registration request. Please try again.');
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white">
      
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 bg-gradient-to-tr from-indigo-600 to-indigo-500 rounded-lg flex items-center justify-center text-white font-extrabold text-sm shadow-sm border border-indigo-400/30">
            FSS
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">
              Fallend Survival Stars Squad
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">
              Squad Breakthroughs : The Chronicle of Stars &bull; Team Portal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-1 rounded-full text-xs font-semibold">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Roster Protected</span>
        </div>
      </header>

      {/* Main Authentication Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden">
          
          {/* Background Glow Effects */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

          {/* Portal Title & Subtitle */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>Team Authentication Portal</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {activeTab === 'login' ? 'Member Sign In' : 'Register New Account'}
            </h2>

            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
              {activeTab === 'login'
                ? 'Sign in to access your team workflow board, pipeline tasks, and audit logs.'
                : 'Request roster access if you are a new team member joining the squad.'}
            </p>
          </div>

          {/* Navigation Tabs (Sign In vs Register) */}
          <div className="grid grid-cols-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
            <button
              onClick={() => {
                setActiveTab('login');
                setLoginError('');
              }}
              className={`py-2.5 px-4 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'login'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Login</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('register');
                setRegError('');
                setRegSuccessMsg('');
              }}
              className={`py-2.5 px-4 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'register'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Register / Request Access</span>
            </button>
          </div>

          {/* ================= TAB 1: LOGIN PAGE ================= */}
          {activeTab === 'login' && (
            <div className="space-y-5 animate-in fade-in duration-200">

              {loginError && (
                <div className={`p-3.5 rounded-xl text-xs space-y-1 border ${
                  loginNoPassword
                    ? 'bg-amber-950/90 border-amber-700 text-amber-200'
                    : 'bg-rose-950/90 border-rose-800 text-rose-200'
                }`}>
                  <p className={`font-bold flex items-center gap-1.5 ${
                    loginNoPassword ? 'text-amber-300' : 'text-rose-300'
                  }`}>
                    <ShieldAlert className="w-4 h-4" />
                    <span>{loginNoPassword ? 'Password Not Set' : 'Login Failed'}</span>
                  </p>
                  <p className="leading-relaxed">{loginError}</p>
                </div>
              )}

              {/* OAuth Google Button */}
              <button
                onClick={onLaunchOAuthPopup}
                type="button"
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2 shadow-md hover:border-slate-600"
              >
                <KeyRound className="w-4 h-4 text-indigo-400" />
                <span>Sign In with Google Account (OAuth)</span>
              </button>

              <div className="relative flex items-center justify-center my-2">
                <div className="border-t border-slate-800 w-full" />
                <span className="bg-slate-900 px-3 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                  Or Sign In with Email & Password
                </span>
              </div>

              {/* Email + Password Form */}
              <form onSubmit={handleDirectSignIn} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="your@email.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{isLoggingIn ? 'Verifying...' : 'Sign In & Access Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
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

            </div>
          )}

          {/* ================= TAB 2: REGISTER PAGE ================= */}
          {activeTab === 'register' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              
              {regSuccessMsg ? (
                <div className="p-4 bg-emerald-950/80 border border-emerald-800 rounded-xl text-xs space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>Registration Submitted</span>
                  </div>
                  <p className="text-emerald-200 leading-relaxed">{regSuccessMsg}</p>
                  <div className="pt-2 border-t border-emerald-900/80 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveTab('login')}
                      className="text-xs font-bold text-emerald-300 hover:underline flex items-center gap-1"
                    >
                      <span>Return to Sign In</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-3">
                  
                  {regError && (
                    <div className="p-3 bg-rose-950/90 border border-rose-800 rounded-xl text-xs text-rose-200">
                      {regError}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. Alex Mercer"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Gmail / Work Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="alex.mercer@fss.dev"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Requested Team Workspace / Role
                    </label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    >
                      <option value="Admin">Admin (Full Access & Roster Control)</option>
                      <option value="Lead">Team Lead (Stage Coordinator)</option>
                      <option value="Back-end">Back-end Development</option>
                      <option value="Unity">Unity Client Development</option>
                      <option value="Design">Game Design Team</option>
                      <option value="Art">Art & Animation Team</option>
                      <option value="UIUX">UI/UX Interface Team</option>
                      <option value="Testing">QA Testing & Bug Reporter</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Reason / Notes for Admin (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={regReason}
                      onChange={(e) => setRegReason(e.target.value)}
                      placeholder="e.g. Joining Unity sprint dev team for Season 2 update."
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span>{isRegistering ? 'Submitting Registration...' : 'Submit Registration Request'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <p className="text-[11px] text-slate-500 text-center leading-relaxed pt-1">
                    After registration, your email is submitted to the Admin Roster approval queue.
                  </p>
                </form>
              )}

            </div>
          )}

          {/* Footer Workspace Badges */}
          <div className="pt-4 border-t border-slate-800/80 space-y-2 text-center">
            <span className="text-[11px] font-semibold text-slate-400">Authorized Team Roles</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
              {['Admin', 'Lead', 'Design', 'Art', 'UIUX', 'Back-end', 'Unity', 'Testing'].map((role) => (
                <span key={role} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300 font-mono">
                  {role}
                </span>
              ))}
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-3 px-6 text-center text-xs text-slate-500">
        Fallend Survival Stars Squad &copy; {new Date().getFullYear()} &bull; Strictly Private Team Pipeline
      </footer>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
        onSuccess={() => {
          setShowForgotPassword(false);
          setLoginPassword('');
        }}
      />
    </div>
  );
};

export default AccessGateView;
