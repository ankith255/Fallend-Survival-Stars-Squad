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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white border border-slate-200 text-slate-800 rounded-xl max-w-3xl w-full p-4 sm:p-5 shadow-2xl relative flex flex-col justify-between max-h-[96vh] overflow-hidden">
        
        {/* Compact Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600">
              <Bug className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">Log New Bug Task</h2>
              <p className="text-[11px] text-slate-500">
                Routed to Master Sheet & Admin Triage
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-2 p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-3 flex-1 flex flex-col justify-between overflow-y-auto pr-1 text-xs">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            
            {/* LEFT COLUMN (7 cols) */}
            <div className="md:col-span-7 space-y-2.5">
              
              {/* Classification & Test Category */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Classification / Type
                  </label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    <option value="Bug">Bug</option>
                    <option value="Feature">Feature request</option>
                    <option value="Design">Design Changes</option>
                    <option value="Improvement">Improvement</option>
                    <option value="Not bug">How it works / Not Bug</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Test Category
                  </label>
                  <select
                    value={typeOfTest}
                    onChange={(e) => setTypeOfTest(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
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
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Issue Description *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe the bug, steps to reproduce, or issue observed..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white resize-none"
                />
              </div>

              {/* Teams To Address */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                  <span>Teams To Address (Parallel Routing)</span>
                  <span className="text-[9px] text-indigo-600 font-bold">⚡ Parallel Workflow</span>
                </label>
                <div className="flex flex-wrap gap-1 mb-1.5">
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
                        className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer border ${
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
              </div>

              {/* Dynamic Assignees (Compact Grid) */}
              {(isTeamAddressed('art') || isTeamAddressed('backend') || isTeamAddressed('unity') || isTeamAddressed('design') || isTeamAddressed('uiux') || isTeamAddressed('testing')) && (
                <div className="p-2 bg-indigo-50/50 border border-indigo-100 rounded-lg space-y-1.5">
                  <div className="flex items-center gap-1 font-bold text-slate-800 text-[10px] uppercase tracking-wider">
                    <Users className="h-3 w-3 text-indigo-600" />
                    <span>Assign Team Members</span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Art Assignee */}
                    {isTeamAddressed('art') && (
                      <select
                        value={artAssignee}
                        onChange={(e) => setArtAssignee(e.target.value)}
                        className="w-full bg-white border border-amber-200 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-amber-500 font-medium"
                      >
                        <option value="">-- Art Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['art'] || []).map((m) => (
                          <option key={m} value={m}>🎨 {m}</option>
                        ))}
                      </select>
                    )}

                    {/* Back-end Assignee */}
                    {isTeamAddressed('backend') && (
                      <select
                        value={backendAssignee}
                        onChange={(e) => setBackendAssignee(e.target.value)}
                        className="w-full bg-white border border-indigo-200 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                      >
                        <option value="">-- Back-end Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['backend'] || []).map((m) => (
                          <option key={m} value={m}>💻 {m}</option>
                        ))}
                      </select>
                    )}

                    {/* Unity Assignee */}
                    {isTeamAddressed('unity') && (
                      <select
                        value={unityAssignee}
                        onChange={(e) => setUnityAssignee(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-slate-500 font-medium"
                      >
                        <option value="">-- Unity Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['unity'] || []).map((m) => (
                          <option key={m} value={m}>🎮 {m}</option>
                        ))}
                      </select>
                    )}

                    {/* UI/UX Assignee */}
                    {isTeamAddressed('uiux') && (
                      <select
                        value={uiuxAssignee}
                        onChange={(e) => setUiuxAssignee(e.target.value)}
                        className="w-full bg-white border border-teal-200 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-teal-500 font-medium"
                      >
                        <option value="">-- UI/UX Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['uiux'] || []).map((m) => (
                          <option key={m} value={m}>✨ {m}</option>
                        ))}
                      </select>
                    )}

                    {/* Design Assignee */}
                    {isTeamAddressed('design') && (
                      <select
                        value={designAssignee}
                        onChange={(e) => setDesignAssignee(e.target.value)}
                        className="w-full bg-white border border-purple-200 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-purple-500 font-medium"
                      >
                        <option value="">-- Design Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['design'] || []).map((m) => (
                          <option key={m} value={m}>📐 {m}</option>
                        ))}
                      </select>
                    )}

                    {/* Testing Assignee */}
                    {isTeamAddressed('testing') && (
                      <select
                        value={testingAssignee}
                        onChange={(e) => setTestingAssignee(e.target.value)}
                        className="w-full bg-white border border-rose-200 rounded px-1.5 py-1 text-[11px] text-slate-800 focus:outline-none focus:border-rose-500 font-medium"
                      >
                        <option value="">-- Testing Assignee --</option>
                        {(TEAM_ROSTERS_BY_KEY['testing'] || []).map((m) => (
                          <option key={m} value={m}>🧪 {m}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN (5 cols) */}
            <div className="md:col-span-5 space-y-2.5">
              
              {/* Build Version & Device */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                    <span>Build Version</span>
                    <span className="text-[8px] text-emerald-700 font-extrabold bg-emerald-50 px-1 rounded border border-emerald-200">
                      Auto
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="v1.0.5"
                    value={gameVersion}
                    onChange={(e) => setGameVersion(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Device / Hardware
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Honor X9b"
                    value={device}
                    onChange={(e) => setDevice(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              {/* Priority & Story Points */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Estimation
                  </label>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[1, 2, 3, 5, 8].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setStoryPoints(pts)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                          storyPoints === pts
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {pts}pt
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reported By */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Reported By
                </label>
                <input
                  type="text"
                  placeholder="e.g. Suman (QA Lead)"
                  value={reportedBy}
                  onChange={(e) => setReportedBy(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                />
              </div>

              {/* Evidence Link */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Drive / Evidence Link
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/..."
                  value={screenshotUrl}
                  onChange={(e) => setScreenshotUrl(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                />
              </div>
            </div>

          </div>

          {/* Footer Actions & Info Hint */}
          <div className="flex items-center justify-between gap-2 pt-2.5 mt-3 border-t border-slate-200 shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
              <Sparkles className="h-3 w-3 text-indigo-600 shrink-0" />
              <span>Auto Bug #ID generated • Initial stage set to <strong>Admin</strong></span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
                <span>{isSubmitting ? 'Logging...' : 'Log Bug Task'}</span>
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );

};
