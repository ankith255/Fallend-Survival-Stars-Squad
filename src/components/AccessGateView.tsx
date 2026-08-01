import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  KeyRound,
  UserPlus,
  LogIn,
  CheckCircle2,
  Users,
  Building2,
  HelpCircle,
  Zap,
} from 'lucide-react';
import { directGmailLogin, requestUserAccess } from '../services/api';

interface AccessGateViewProps {
  onLoginSuccess: () => void;
  onLaunchOAuthPopup: () => void;
}

export const AccessGateView: React.FC<AccessGateViewProps> = ({
  onLoginSuccess,
  onLaunchOAuthPopup,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  
  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginName, setLoginName] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState('Back-end');
  const [regReason, setRegReason] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState('');
  const [regError, setRegError] = useState('');

  // Quick preset account sign in
  const handleQuickPresetLogin = async (email: string, name: string) => {
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await directGmailLogin(email, name);
      if (res.notAuthorized) {
        setLoginError(res.error || 'Access Denied: Email not registered on authorized roster.');
      } else {
        onLoginSuccess();
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Direct Gmail Login submit
  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) return;
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const res = await directGmailLogin(loginEmail.trim(), loginName.trim() || undefined);
      if (res.notAuthorized) {
        setLoginError(res.error || 'Access Denied: Email not registered on authorized roster.');
        // Trigger auth reload so user transitions to UnauthorizedAccessView if pending
        onLoginSuccess();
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
    if (!regEmail.trim()) return;
    setIsRegistering(true);
    setRegError('');
    setRegSuccessMsg('');

    try {
      // First sign in with the email to establish session token
      await directGmailLogin(regEmail.trim(), regName.trim() || undefined);
      // Submit registration request
      const note = `Requested Role: ${regRole}. ${regReason.trim() ? 'Note: ' + regReason.trim() : ''}`;
      await requestUserAccess(note);

      setRegSuccessMsg(
        `Registration request for ${regEmail} (${regRole} Role) submitted successfully! System Administrator (ankidelta@gmail.com) has been notified for approval.`
      );
      // Reload auth state to move to user pending gate
      onLoginSuccess();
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
              
              {/* Quick Role Switcher Presets */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Quick Instant Login Presets</span>
                  <span className="text-[10px] text-indigo-400 font-normal">Click to Sign In</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleQuickPresetLogin('ankidelta@gmail.com', 'Anki Delta')}
                    disabled={isLoggingIn}
                    type="button"
                    className="p-2.5 bg-slate-950 hover:bg-indigo-950/50 border border-slate-800 hover:border-indigo-500/50 rounded-xl text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-indigo-300">
                        System Admin
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        Admin
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      ankidelta@gmail.com
                    </p>
                  </button>

                  <button
                    onClick={() => handleQuickPresetLogin('sarah.connor@fss.dev', 'Sarah Connor')}
                    disabled={isLoggingIn}
                    type="button"
                    className="p-2.5 bg-slate-950 hover:bg-indigo-950/50 border border-slate-800 hover:border-indigo-500/50 rounded-xl text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-indigo-300">
                        Sarah Connor
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        Lead
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      sarah.connor@fss.dev
                    </p>
                  </button>

                  <button
                    onClick={() => handleQuickPresetLogin('david.miller@fss.dev', 'David Miller')}
                    disabled={isLoggingIn}
                    type="button"
                    className="p-2.5 bg-slate-950 hover:bg-indigo-950/50 border border-slate-800 hover:border-indigo-500/50 rounded-xl text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-indigo-300">
                        David Miller
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        Back-end
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      david.miller@fss.dev
                    </p>
                  </button>

                  <button
                    onClick={() => handleQuickPresetLogin('elena.rostova@fss.dev', 'Elena Rostova')}
                    disabled={isLoggingIn}
                    type="button"
                    className="p-2.5 bg-slate-950 hover:bg-indigo-950/50 border border-slate-800 hover:border-indigo-500/50 rounded-xl text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-indigo-300">
                        Elena Rostova
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Tester QA
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      elena.rostova@fss.dev
                    </p>
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3.5 bg-rose-950/90 border border-rose-800 rounded-xl text-xs text-rose-200 space-y-1">
                  <p className="font-bold text-rose-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                    <span>Login Notice</span>
                  </p>
                  <p className="text-rose-200/90 leading-relaxed">{loginError}</p>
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
                  Or Sign In with Email
                </span>
              </div>

              {/* Direct Email Form */}
              <form onSubmit={handleDirectSignIn} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Gmail or Member Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="ankidelta@gmail.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Display Name (Optional)
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder="e.g. Lead Developer"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{isLoggingIn ? 'Verifying Authorization...' : 'Sign In & Access Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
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

    </div>
  );
};
