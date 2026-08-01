import React, { useState, useEffect } from 'react';
import { X, Bug, Plus, AlertCircle, Sparkles, Smartphone, Link, Tag, Users, User, Palette, Code, Cpu, Layout, TestTube, Compass, Radio } from 'lucide-react';
import { Priority, BugTask } from '../types';
import { TEAM_ROSTERS_BY_KEY } from '../constants';
import { fetchReleaseVersion } from '../services/api';

interface NewBugModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (description: string, priority: Priority, extraData?: Partial<BugTask>) => Promise<void>;
  defaultTeam?: string;
}

export const NewBugModal: React.FC<NewBugModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  defaultTeam = 'Design',
}) => {
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [itemType, setItemType] = useState('Bug');
  const [typeOfTest, setTypeOfTest] = useState('Buildings');
  const [device, setDevice] = useState('');
  const [gameVersion, setGameVersion] = useState('v1.0.5');
  const [teamsToAddress, setTeamsToAddress] = useState(defaultTeam);
  const [reportedBy, setReportedBy] = useState('QA Tester');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [storyPoints, setStoryPoints] = useState<number>(3);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Auto-fetch latest release build number when tester opens modal
  useEffect(() => {
    if (isOpen) {
      fetchReleaseVersion().then((data) => {
        if (data.activeReleaseVersion) {
          setGameVersion(data.activeReleaseVersion);
        }
      });
    }
  }, [isOpen]);

  // Team-specific assignees state
  const [artAssignee, setArtAssignee] = useState('');
  const [backendAssignee, setBackendAssignee] = useState('');
  const [unityAssignee, setUnityAssignee] = useState('');
  const [designAssignee, setDesignAssignee] = useState('');
  const [uiuxAssignee, setUiuxAssignee] = useState('');
  const [testingAssignee, setTestingAssignee] = useState('');

  if (!isOpen) return null;

  const isTeamAddressed = (key: string) => {
    if (!teamsToAddress) return false;
    const list = teamsToAddress.split(',').map((s) => s.trim().toLowerCase());
    if (key === 'backend' || key === 'back-end') {
      return list.some((k) => k.includes('back'));
    }
    if (key === 'uiux') {
      return list.some((k) => k.includes('ui') || k.includes('ux'));
    }
    return list.includes(key.toLowerCase());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please enter issue description');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      await onSubmit(description.trim(), priority, {
        itemType,
        typeOfTest,
        device: device.trim() || 'Unspecified Device',
        gameVersion: gameVersion.trim() || 'v1.0.5',
        teamsToAddress: teamsToAddress.trim() || 'Design',
        reportedBy: reportedBy.trim() || 'QA Tester',
        screenshotUrl: screenshotUrl.trim(),
        storyPoints,
        art: { assignedTo: artAssignee, status: artAssignee ? 'In Progress' : 'Open' } as any,
        backend: { assignedTo: backendAssignee, status: backendAssignee ? 'In Progress' : 'Open' } as any,
        unity: { assignedTo: unityAssignee, status: unityAssignee ? 'In Progress' : 'Open' } as any,
        design: { assignedTo: designAssignee, status: designAssignee ? 'In Progress' : 'Open' } as any,
        uiux: { assignedTo: uiuxAssignee, status: uiuxAssignee ? 'In Progress' : 'Open' } as any,
        testing: { assignedTo: testingAssignee, status: testingAssignee ? 'In Progress' : 'Open' } as any,
      });
      setDescription('');
      setPriority('Medium');
      setItemType('Bug');
      setTypeOfTest('Buildings');
      setDevice('');
      setTeamsToAddress('Design');
      setReportedBy('QA Tester');
      setScreenshotUrl('');
      setStoryPoints(3);
      setArtAssignee('');
      setBackendAssignee('');
      setUnityAssignee('');
      setDesignAssignee('');
      setUiuxAssignee('');
      setTestingAssignee('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to log bug');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-lg max-w-xl w-full p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-600">
              <Bug className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Log New Bug Task</h2>
              <p className="text-xs text-slate-500">
                Logged to Master Sheet & routed to Admin Team for Triage & Team Assignment.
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

        {error && (
          <div className="mt-4 p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          
          {/* Classification & Type of Test */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Classification / Item Type
              </label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="Bug">Bug</option>
                <option value="Feature">Feature to be added</option>
                <option value="Design">Design Changes</option>
                <option value="Improvement">Improvement</option>
                <option value="Not bug">How it works / Not Bug</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Type of Test / Category
              </label>
              <select
                value={typeOfTest}
                onChange={(e) => setTypeOfTest(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="Buildings">Buildings</option>
                <option value="UI">UI / UX</option>
                <option value="Combat">Combat</option>
                <option value="Economy">Economy / Gold</option>
                <option value="Sound">Sound / Audio</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
              Issue Details / Description *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Describe the bug, steps to reproduce, or issue observed..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded p-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          {/* Teams To Address & Device */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Teams To Address (Parallel Routing)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {[
                  { id: 'UIUX', label: 'UI/UX' },
                  { id: 'Art', label: 'Art' },
                  { id: 'Unity', label: 'Unity' },
                  { id: 'Back-end', label: 'Back-end' },
                  { id: 'Design', label: 'Design' },
                  { id: 'Testing', label: 'Testing' },
                ].map((t) => {
                  const selectedList = teamsToAddress
                    ? teamsToAddress.split(',').map((s) => s.trim().toLowerCase())
                    : [];
                  const isSelected = selectedList.includes(t.id.toLowerCase());
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        let currentArray = teamsToAddress
                          ? teamsToAddress.split(',').map((s) => s.trim()).filter(Boolean)
                          : [];
                        if (isSelected) {
                          currentArray = currentArray.filter(
                            (item) => item.toLowerCase() !== t.id.toLowerCase()
                          );
                        } else {
                          currentArray.push(t.id);
                        }
                        setTeamsToAddress(currentArray.join(', '));
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                placeholder="e.g. UI/UX, Art, Unity"
                value={teamsToAddress}
                onChange={(e) => setTeamsToAddress(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[10px] text-indigo-600 font-medium mt-1">
                ⚡ Selected teams will receive this task to work on in <strong>Parallel</strong>.
              </p>
            </div>

          {/* Tested Build Version & Device */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                <span>Tested Build / Game Version</span>
                <span className="text-[10px] text-emerald-700 font-extrabold flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  <Radio className="h-3 w-3 text-emerald-600 animate-pulse" /> Auto-Picked Build
                </span>
              </label>
              <input
                type="text"
                placeholder="e.g. v1.0.5"
                value={gameVersion}
                onChange={(e) => setGameVersion(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Device / Hardware
              </label>
              <input
                type="text"
                placeholder="e.g. Honor X9b, Galaxy S25, iPhone 15"
                value={device}
                onChange={(e) => setDevice(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
          </div>

          {/* Team-Specific Assignees (Dynamic based on selected teams) */}
          {(isTeamAddressed('art') || isTeamAddressed('backend') || isTeamAddressed('unity') || isTeamAddressed('design') || isTeamAddressed('uiux') || isTeamAddressed('testing')) && (
            <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                <span>Assign Task to Team Members</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Art Team Assignee */}
                {isTeamAddressed('art') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-amber-900 mb-1 flex items-center gap-1">
                      <Palette className="h-3 w-3 text-amber-600" /> Art Team Assignee
                    </label>
                    <select
                      value={artAssignee}
                      onChange={(e) => setArtAssignee(e.target.value)}
                      className="w-full bg-white border border-amber-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-medium"
                    >
                      <option value="">-- Unassigned (Art Team) --</option>
                      {(TEAM_ROSTERS_BY_KEY['art'] || []).map((m) => (
                        <option key={m} value={m}>
                          🎨 {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Back-end Team Assignee */}
                {isTeamAddressed('backend') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-indigo-900 mb-1 flex items-center gap-1">
                      <Code className="h-3 w-3 text-indigo-600" /> Back-end Team Assignee
                    </label>
                    <select
                      value={backendAssignee}
                      onChange={(e) => setBackendAssignee(e.target.value)}
                      className="w-full bg-white border border-indigo-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      <option value="">-- Unassigned (Back-end) --</option>
                      {(TEAM_ROSTERS_BY_KEY['backend'] || []).map((m) => (
                        <option key={m} value={m}>
                          💻 {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Unity Team Assignee */}
                {isTeamAddressed('unity') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-900 mb-1 flex items-center gap-1">
                      <Cpu className="h-3 w-3 text-slate-600" /> Unity Team Assignee
                    </label>
                    <select
                      value={unityAssignee}
                      onChange={(e) => setUnityAssignee(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-500 font-medium"
                    >
                      <option value="">-- Unassigned (Unity) --</option>
                      {(TEAM_ROSTERS_BY_KEY['unity'] || []).map((m) => (
                        <option key={m} value={m}>
                          🎮 {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* UIUX Team Assignee */}
                {isTeamAddressed('uiux') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-teal-900 mb-1 flex items-center gap-1">
                      <Layout className="h-3 w-3 text-teal-600" /> UI/UX Team Assignee
                    </label>
                    <select
                      value={uiuxAssignee}
                      onChange={(e) => setUiuxAssignee(e.target.value)}
                      className="w-full bg-white border border-teal-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-medium"
                    >
                      <option value="">-- Unassigned (UI/UX) --</option>
                      {(TEAM_ROSTERS_BY_KEY['uiux'] || []).map((m) => (
                        <option key={m} value={m}>
                          ✨ {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Design Team Assignee */}
                {isTeamAddressed('design') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-purple-900 mb-1 flex items-center gap-1">
                      <Compass className="h-3 w-3 text-purple-600" /> Design Team Assignee
                    </label>
                    <select
                      value={designAssignee}
                      onChange={(e) => setDesignAssignee(e.target.value)}
                      className="w-full bg-white border border-purple-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-purple-500 font-medium"
                    >
                      <option value="">-- Unassigned (Design) --</option>
                      {(TEAM_ROSTERS_BY_KEY['design'] || []).map((m) => (
                        <option key={m} value={m}>
                          📐 {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Testing Team Assignee */}
                {isTeamAddressed('testing') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-rose-900 mb-1 flex items-center gap-1">
                      <TestTube className="h-3 w-3 text-rose-600" /> Testing Team Assignee
                    </label>
                    <select
                      value={testingAssignee}
                      onChange={(e) => setTestingAssignee(e.target.value)}
                      className="w-full bg-white border border-rose-200 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-rose-500 font-medium"
                    >
                      <option value="">-- Unassigned (Testing) --</option>
                      {(TEAM_ROSTERS_BY_KEY['testing'] || []).map((m) => (
                        <option key={m} value={m}>
                          🧪 {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Priority, Story Points, Reporter, & Screenshot URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Story Points / Bug Estimation
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 5, 8, 13, 21].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setStoryPoints(pts)}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                      storyPoints === pts
                        ? 'bg-indigo-600 text-white shadow-xs scale-105'
                        : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {pts} {pts === 1 ? 'pt' : 'pts'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Reported By
              </label>
              <input
                type="text"
                placeholder="e.g. Suman, QA Lead"
                value={reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Drive / Evidence Link
              </label>
              <input
                type="url"
                placeholder="https://drive.google.com/..."
                value={screenshotUrl}
                onChange={(e) => setScreenshotUrl(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Info Banner */}
          <div className="p-3 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              <span>Automatic Pipeline Sequence:</span>
            </div>
            <p>1. Primary Key Bug ID generated automatically.</p>
            <p>2. Global Status set to <span className="text-blue-600 font-bold">Open</span>.</p>
            <p>3. Current Stage set to <span className="text-rose-600 font-bold">Admin</span> for Admin Triage & Team Assignment.</p>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-50"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
              <span>{isSubmitting ? 'Logging...' : 'Log Bug Task'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
