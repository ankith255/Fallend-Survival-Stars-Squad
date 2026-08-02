import React, { useState, useEffect } from 'react';
import { X, Mail, Lock, KeyRound, CheckCircle2, ShieldAlert, RefreshCw, Eye, EyeOff, Timer } from 'lucide-react';
import { forgotPassword, verifyForgotOtp } from '../services/api';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type Step = 'email' | 'otp' | 'done';

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [otpAttemptsLeft, setOtpAttemptsLeft] = useState(5);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  if (!isOpen) return null;

  const passwordStrength = (p: string) => {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
    const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    return { score: s, color: colors[s - 1] || '#ef4444', label: p ? labels[s - 1] || 'Weak' : '' };
  };

  const strength = passwordStrength(newPassword);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsLoading(true);
    setError('');
    try {
      await forgotPassword(email.trim());
      setStep('otp');
      setCountdown(60);
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setError('');
    try {
      await forgotPassword(email.trim());
      setCountdown(60);
      setOtp('');
      setOtpAttemptsLeft(5);
    } catch (err: any) {
      setError(err.message || 'Failed to resend OTP.');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim() || !newPassword) return;
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await verifyForgotOtp(email.trim(), otp.trim(), newPassword);
      setStep('done');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2500);
    } catch (err: any) {
      setError(err.message || 'OTP verification failed.');
      if (err.remaining !== undefined) setOtpAttemptsLeft(err.remaining);
      if (err.locked || err.expired) {
        setStep('email');
        setOtp('');
        setError(err.message + ' Please start again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setStep('email');
    setEmail('');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setCountdown(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-150">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
              <KeyRound className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Reset Password</h2>
              <p className="text-[11px] text-slate-500">
                {step === 'email' && 'Enter your registered email'}
                {step === 'otp' && 'Enter the OTP sent to your email'}
                {step === 'done' && 'Password reset successfully'}
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Indicators */}
        <div className="flex items-center gap-0 px-6 pt-4">
          {(['email', 'otp', 'done'] as Step[]).map((s, i) => (
            <React.Fragment key={s}>
              <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full transition-all ${
                step === s ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                : (step === 'otp' && s === 'email') || step === 'done' ? 'text-emerald-400' : 'text-slate-600'
              }`}>
                {((step === 'otp' && s === 'email') || step === 'done') && s !== 'done'
                  ? <CheckCircle2 className="w-3 h-3" />
                  : <span className="w-4 h-4 rounded-full border text-[9px] flex items-center justify-center border-current">{i + 1}</span>
                }
                <span className="hidden sm:inline">{s === 'email' ? 'Email' : s === 'otp' ? 'Verify OTP' : 'Done'}</span>
              </div>
              {i < 2 && <div className={`flex-1 h-px mx-1 ${step === 'otp' && i === 0 || step === 'done' ? 'bg-indigo-500/40' : 'bg-slate-800'}`} />}
            </React.Fragment>
          ))}
        </div>

        <div className="p-6 space-y-4">

          {/* Error */}
          {error && (
            <div className="p-3 bg-rose-950/80 border border-rose-800/80 rounded-xl text-xs text-rose-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          {/* ── STEP 1: EMAIL ── */}
          {step === 'email' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="p-3.5 bg-indigo-950/40 border border-indigo-900/60 rounded-xl text-xs text-indigo-200 space-y-1">
                <p className="font-semibold text-indigo-300">How it works:</p>
                <p className="text-indigo-300/80 leading-relaxed">
                  Enter your registered email address. We'll send a 6-digit OTP valid for 10 minutes.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    autoComplete="email"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                {isLoading ? 'Sending OTP...' : 'Send OTP to Email'}
              </button>
            </form>
          )}

          {/* ── STEP 2: OTP + NEW PASSWORD ── */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-slate-400">
                OTP sent to <span className="text-white font-mono">{email}</span>. Check your inbox (and spam folder).
                <div className="mt-1.5 flex items-center gap-1.5 text-indigo-400">
                  <Timer className="w-3 h-3" />
                  <span>OTP valid for 10 minutes · {otpAttemptsLeft} attempt{otpAttemptsLeft !== 1 ? 's' : ''} remaining</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">6-Digit OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full py-3 px-4 bg-slate-950 border border-slate-700/80 rounded-xl text-center text-2xl font-mono font-bold text-white placeholder-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 tracking-[0.4em] transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-950 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} tabIndex={-1} className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${strength.score * 20}%`, background: strength.color }} />
                    </div>
                    <p className="text-[10px] font-semibold" style={{ color: strength.color }}>{strength.label}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className={`w-full pl-10 pr-10 py-2.5 bg-slate-950 border rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 transition-all ${
                      confirmPassword && confirmPassword !== newPassword
                        ? 'border-rose-600 focus:border-rose-500 focus:ring-rose-500'
                        : 'border-slate-700/80 focus:border-indigo-500 focus:ring-indigo-500'
                    }`}
                  />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)} tabIndex={-1} className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300">
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== newPassword && (
                  <p className="text-[10px] text-rose-400 mt-1">Passwords don't match</p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={countdown > 0}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs text-indigo-400 hover:text-indigo-300 bg-slate-950 border border-slate-800 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <RefreshCw className="w-3 h-3" />
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
                <button
                  type="submit"
                  disabled={isLoading || otp.length < 6 || !newPassword || newPassword !== confirmPassword}
                  className="flex-1 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoading ? 'Verifying...' : 'Reset Password'}
                </button>
              </div>
            </form>
          )}

          {/* ── STEP 3: DONE ── */}
          {step === 'done' && (
            <div className="text-center py-6 space-y-4">
              <div className="flex justify-center">
                <div className="p-4 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                </div>
              </div>
              <div>
                <h3 className="text-lg font-bold text-white mb-1">Password Reset!</h3>
                <p className="text-sm text-slate-400">Your password has been updated successfully. Redirecting to login...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
