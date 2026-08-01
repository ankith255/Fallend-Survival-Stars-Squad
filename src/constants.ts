import { BugTask, TeamStage } from './types';

export const TEAMS: TeamStage[] = ['Design', 'Art', 'UIUX', 'Back-end', 'Unity', 'Testing'];

export const TEAM_ROSTERS: Record<string, string[]> = {
  Admin: ['Anki Delta (Admin)', 'Sarah Connor (Lead Admin)', 'Project Manager', 'Alex Mercer'],
  Design: ['Sarah Connor', 'Maya Lin', 'Chloe Bennet', 'David Miller'],
  Art: ['Alex Mercer', 'Daniel Craig', 'Sofia Rodriguez', 'Kai Takahashi'],
  UIUX: ['Elena Rostova', 'Hanna Abbott', 'Leo Sterling', 'Amara Okafor'],
  'Back-end': ['David Miller', 'Alice Vance', 'Bob Martinez', 'Siddharth Rao', 'Zhang Wei'],
  Unity: ['Marcus Vance', 'Xavier Woods', 'Yuki Tanaka', 'Liam Chen', 'Zoe Kravitz'],
  Testing: ['QA Lead', 'Rachel Green', 'Tom Hardy', 'Nina Patel', 'Beta Tester 1'],
};

export const TEAM_ROSTERS_BY_KEY: Record<string, string[]> = {
  admin: ['Anki Delta (Admin)', 'Sarah Connor (Lead Admin)', 'Project Manager', 'Alex Mercer'],
  design: ['Sarah Connor', 'Maya Lin', 'Chloe Bennet', 'David Miller'],
  art: ['Alex Mercer', 'Daniel Craig', 'Sofia Rodriguez', 'Kai Takahashi'],
  uiux: ['Elena Rostova', 'Hanna Abbott', 'Leo Sterling', 'Amara Okafor'],
  backend: ['David Miller', 'Alice Vance', 'Bob Martinez', 'Siddharth Rao', 'Zhang Wei'],
  'back-end': ['David Miller', 'Alice Vance', 'Bob Martinez', 'Siddharth Rao', 'Zhang Wei'],
  unity: ['Marcus Vance', 'Xavier Woods', 'Yuki Tanaka', 'Liam Chen', 'Zoe Kravitz'],
  testing: ['QA Lead', 'Rachel Green', 'Tom Hardy', 'Nina Patel', 'Beta Tester 1'],
};

export const PIPELINE_STAGES = [
  'Admin',
  'Design',
  'Art',
  'UIUX',
  'Back-end',
  'Unity',
  'Testing',
  'Ready for Release',
] as const;

export const TEAM_COLORS: Record<string, { bg: string; text: string; border: string; accent: string; badge: string }> = {
  Admin: {
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    accent: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-700',
  },
  Design: {
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    accent: 'bg-purple-600',
    badge: 'bg-purple-100 text-purple-700',
  },
  Art: {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    accent: 'bg-orange-600',
    badge: 'bg-orange-100 text-orange-700',
  },
  UIUX: {
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    accent: 'bg-indigo-600',
    badge: 'bg-indigo-100 text-indigo-700',
  },
  'Back-end': {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    accent: 'bg-blue-600',
    badge: 'bg-blue-100 text-blue-700',
  },
  Unity: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-300',
    accent: 'bg-slate-700',
    badge: 'bg-slate-200 text-slate-700',
  },
  Testing: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    accent: 'bg-emerald-600',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  'Parallel Development': {
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-300',
    accent: 'bg-indigo-600',
    badge: 'bg-gradient-to-r from-orange-100 via-indigo-100 to-blue-100 text-indigo-900 border border-indigo-200 font-extrabold',
  },
  'Ready for Release': {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    accent: 'bg-amber-600',
    badge: 'bg-amber-100 text-amber-700',
  },
};

export const SHEET_COLUMNS = [
  'Bug_ID',
  'Description',
  'Reported_Date',
  'Global_Status',
  'Current_Stage',
  'Priority',
  // Admin
  'Admin_Assigned_To',
  'Admin_Assigned_Date',
  'Admin_Expected_Completion_Date',
  'Admin_Status',
  'Admin_Notes',
  // Design
  'Design_Assigned_To',
  'Design_Assigned_Date',
  'Design_Expected_Completion_Date',
  'Design_Status',
  'Design_Notes',
  // Art
  'Art_Assigned_To',
  'Art_Assigned_Date',
  'Art_Expected_Completion_Date',
  'Art_Status',
  'Art_Notes',
  // UIUX
  'UIUX_Assigned_To',
  'UIUX_Assigned_Date',
  'UIUX_Expected_Completion_Date',
  'UIUX_Status',
  'UIUX_Notes',
  // Back-end
  'Backend_Assigned_To',
  'Backend_Assigned_Date',
  'Backend_Expected_Completion_Date',
  'Backend_Status',
  'Backend_Notes',
  // Unity
  'Unity_Assigned_To',
  'Unity_Assigned_Date',
  'Unity_Expected_Completion_Date',
  'Unity_Status',
  'Unity_Notes',
  // Testing
  'Testing_Assigned_To',
  'Testing_Assigned_Date',
  'Testing_Expected_Completion_Date',
  'Testing_Status',
  'Testing_Notes',
];

export const INITIAL_SAMPLE_BUGS: BugTask[] = [];
