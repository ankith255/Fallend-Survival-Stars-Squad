import React, { useState, useEffect } from 'react';
import { X, UserPlus, Shield, Check, Trash2, Mail, Clock, AlertCircle, Key, RefreshCw, CheckCircle2, ShieldCheck } from 'lucide-react';
import { UserAccessEntry, TeamStage } from '../types';
import { fetchUserRoster, authorizeUserEmail, revokeUserAccess } from '../services/api';
import { TEAMS } from '../constants';

interface UserAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRosterUpdated?: () => void;
}

export const UserAccessModal: React.FC<UserAccessModalProps> = ({
  isOpen,
  onClose,
  onRosterUpdated,
}) => {
  const [users, setUsers] = useState<UserAccessEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State for Adding New User
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<string>('Dev');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadRoster = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUserRoster();
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load user access roster');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadRoster();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await authorizeUserEmail(newEmail.trim().toLowerCase(), newRole, newNotes.trim());
      setSuccessMsg(`Authorized ${newEmail.trim()} as ${newRole}`);
      setNewEmail('');
      setNewNotes('');
      await loadRoster();
      if (onRosterUpdated) onRosterUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to add user email');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickApprove = async (email: string, role: 'Admin' | TeamStage) => {
    setError(null);
    try {
      await authorizeUserEmail(email, role, 'Approved from pending access requests');
      setSuccessMsg(`Approved access for ${email}`);
      await loadRoster();
      if (onRosterUpdated) onRosterUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to approve user');
    }
  };

  const handleRevoke = async (email: string) => {
    if (!confirm(`Are you sure you want to revoke access for ${email}?`)) return;
    setError(null);
    try {
      await revokeUserAccess(email);
      setSuccessMsg(`Revoked access for ${email}`);
      await loadRoster();
      if (onRosterUpdated) onRosterUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke user access');
    }
  };

  const pendingUsers = users.filter((u) => u.status === 'Pending');
  const activeUsers = users.filter((u) => u.status === 'Active');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden text-slate-100 flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Google Email Access Roster</h2>
              <p className="text-xs text-slate-400">Manage Authorized Gmail Accounts & Team Roles</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-300 text-sm">

          {/* Status Banners */}
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form: Add New Google Email */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-400" />
              <span>Authorize New Google Account</span>
            </h3>
            
            <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Gmail Address</label>
                <div className="relative">
                  <Mail className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@gmail.com"
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Access Level / Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Admin">Admin (Full System & User Management)</option>
                  <option value="Lead">Lead (Master Dashboard & Team Lead)</option>
                  <option value="Tester">Tester / QA (Testing Team Review & Release Gate)</option>
                  <option value="Dev">Dev (Developer / Team Member)</option>
                  <option disabled>────────── Department Specific ──────────</option>
                  {TEAMS.map((team) => (
                    <option key={team} value={team}>
                      {team} Team
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? 'Saving...' : 'Authorize'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Pending Access Requests Section */}
          {pendingUsers.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>Pending Access Requests ({pendingUsers.length})</span>
                </h3>
              </div>

              <div className="border border-amber-500/20 bg-amber-500/5 rounded-xl divide-y divide-amber-500/10 overflow-hidden">
                {pendingUsers.map((user) => (
                  <div key={user.email} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-2">
                        <span>{user.email}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                          Pending Approval
                        </span>
                      </div>
                      {user.notes && <p className="text-slate-400 text-[11px] mt-0.5">{user.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        defaultValue="Dev"
                        id={`role-select-${user.email}`}
                        className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Lead">Lead</option>
                        <option value="Dev">Dev</option>
                        {TEAMS.map((team) => (
                          <option key={team} value={team}>{team}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => {
                          const selectEl = document.getElementById(`role-select-${user.email}`) as HTMLSelectElement;
                          const selectedRole = (selectEl?.value || 'Dev') as any;
                          handleQuickApprove(user.email, selectedRole);
                        }}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded transition-colors flex items-center gap-1"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => handleRevoke(user.email)}
                        className="p-1 text-slate-400 hover:text-rose-400 rounded transition-colors"
                        title="Decline"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Authorized Users Roster */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-400" />
                <span>Active Authorized Roster ({activeUsers.length})</span>
              </h3>
              <button
                onClick={loadRoster}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800 bg-slate-950/40">
              {activeUsers.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No active authorized users found. Add user Gmail addresses above to grant access.
                </div>
              ) : (
                activeUsers.map((user) => (
                  <div key={user.email} className="p-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-800/40 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-indigo-400 text-xs">
                        {user.email[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span>{user.email}</span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                            user.role === 'Admin'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                              : user.role === 'Lead'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : user.role === 'Dev'
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                              : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                          }`}>
                            {user.role} Access
                          </span>
                        </div>
                        <p className="text-slate-400 text-[11px] mt-0.5">
                          Added {user.addedAt ? new Date(user.addedAt).toLocaleDateString() : 'System'} {user.notes ? `• ${user.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={user.role}
                        onChange={(e) => handleQuickApprove(user.email, e.target.value as any)}
                        className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-300 hover:border-slate-600 focus:outline-none"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Lead">Lead</option>
                        <option value="Dev">Dev</option>
                        {TEAMS.map((team) => (
                          <option key={team} value={team}>{team}</option>
                        ))}
                      </select>

                      <button
                        onClick={() => handleRevoke(user.email)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition-colors"
                        title="Revoke Access"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Only emails listed in this roster can log in and manage tasks.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-lg transition-colors"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
