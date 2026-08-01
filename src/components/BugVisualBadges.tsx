import React from 'react';
import {
  Bug,
  Sparkles,
  Palette,
  Zap,
  ShieldCheck,
  Building2,
  Layout,
  Crosshair,
  Volume2,
  Gamepad2,
  Tag,
  Smartphone,
  Layers,
  FlaskConical,
  Rocket,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  User,
  HelpCircle,
  Cpu,
  Server,
  Pencil,
  LayoutGrid,
  Box,
} from 'lucide-react';

interface ItemTypeBadgeProps {
  itemType?: string;
  size?: 'sm' | 'md';
}

export const ItemTypeBadge: React.FC<ItemTypeBadgeProps> = ({ itemType, size = 'sm' }) => {
  if (!itemType) return null;

  const text = itemType.trim();
  const lower = text.toLowerCase();

  let icon = <Bug className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
  let color = 'bg-rose-50 text-rose-700 border-rose-200';

  if (lower.includes('feature')) {
    icon = <Sparkles className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-purple-50 text-purple-700 border-purple-200';
  } else if (lower.includes('design')) {
    icon = <Palette className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (lower.includes('improvement')) {
    icon = <Zap className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (lower.includes('not bug') || lower.includes('how it should work')) {
    icon = <ShieldCheck className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-slate-100 text-slate-700 border-slate-300';
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded border ${color} ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
      }`}
    >
      {icon}
      <span className="truncate">{text}</span>
    </span>
  );
};

interface TypeOfTestBadgeProps {
  typeOfTest?: string;
  size?: 'sm' | 'md';
}

export const TypeOfTestBadge: React.FC<TypeOfTestBadgeProps> = ({ typeOfTest, size = 'sm' }) => {
  if (!typeOfTest) return null;

  const text = typeOfTest.trim();
  const lower = text.toLowerCase();

  let icon = <Tag className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
  let color = 'bg-sky-50 text-sky-700 border-sky-200';

  if (lower.includes('building')) {
    icon = <Building2 className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (lower.includes('ui')) {
    icon = <Layout className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-teal-50 text-teal-700 border-teal-200';
  } else if (lower.includes('combat') || lower.includes('fight')) {
    icon = <Crosshair className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (lower.includes('sound') || lower.includes('audio') || lower.includes('music')) {
    icon = <Volume2 className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-indigo-50 text-indigo-700 border-indigo-200';
  } else if (lower.includes('game') || lower.includes('economy') || lower.includes('combat')) {
    icon = <Gamepad2 className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />;
    color = 'bg-violet-50 text-violet-700 border-violet-200';
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded border ${color} ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
      }`}
    >
      {icon}
      <span className="truncate">{text}</span>
    </span>
  );
};

interface DeviceBadgeProps {
  device?: string;
  size?: 'sm' | 'md';
}

export const DeviceBadge: React.FC<DeviceBadgeProps> = ({ device, size = 'sm' }) => {
  if (!device) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
      }`}
    >
      <Smartphone className={size === 'sm' ? 'h-3 w-3 text-slate-400' : 'h-3.5 w-3.5 text-slate-400'} />
      <span className="truncate">{device}</span>
    </span>
  );
};

interface TeamsToAddressChipsProps {
  teamsToAddress?: string;
  size?: 'sm' | 'md';
}

export const TeamsToAddressChips: React.FC<TeamsToAddressChipsProps> = ({
  teamsToAddress,
  size = 'sm',
}) => {
  if (!teamsToAddress) return null;

  // Split comma-separated teams
  const teamList = teamsToAddress
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (teamList.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {teamList.map((team, idx) => {
        const lower = team.toLowerCase();
        let color = 'bg-slate-800 text-white border-slate-700';
        let icon = <Layers className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />;

        if (lower.includes('unity')) {
          color = 'bg-slate-900 text-slate-100 border-slate-700';
          icon = <Box className={size === 'sm' ? 'h-2.5 w-2.5 text-slate-300' : 'h-3 w-3 text-slate-300'} />;
        } else if (lower.includes('back')) {
          color = 'bg-indigo-700 text-indigo-100 border-indigo-800';
          icon = <Server className={size === 'sm' ? 'h-2.5 w-2.5 text-indigo-300' : 'h-3 w-3 text-indigo-300'} />;
        } else if (lower.includes('design')) {
          color = 'bg-purple-700 text-purple-100 border-purple-800';
          icon = <Pencil className={size === 'sm' ? 'h-2.5 w-2.5 text-purple-300' : 'h-3 w-3 text-purple-300'} />;
        } else if (lower.includes('ui')) {
          color = 'bg-teal-700 text-teal-100 border-teal-800';
          icon = <LayoutGrid className={size === 'sm' ? 'h-2.5 w-2.5 text-teal-300' : 'h-3 w-3 text-teal-300'} />;
        } else if (lower.includes('art')) {
          color = 'bg-amber-700 text-amber-100 border-amber-800';
          icon = <Palette className={size === 'sm' ? 'h-2.5 w-2.5 text-amber-300' : 'h-3 w-3 text-amber-300'} />;
        }

        return (
          <span
            key={`${team}-${idx}`}
            className={`inline-flex items-center gap-1 font-semibold rounded border shadow-2xs ${color} ${
              size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[11px]'
            }`}
          >
            {icon}
            <span>{team}</span>
          </span>
        );
      })}
    </div>
  );
};

interface QAStatusBadgesProps {
  readyForTest?: boolean | string;
  readyForNextBuild?: boolean | string;
  size?: 'sm' | 'md';
}

export const QAStatusBadges: React.FC<QAStatusBadgesProps> = ({
  readyForTest,
  readyForNextBuild,
  size = 'sm',
}) => {
  if (readyForTest === undefined && readyForNextBuild === undefined) return null;

  const isReadyForTest = typeof readyForTest === 'boolean' ? readyForTest : Boolean(readyForTest && (readyForTest === 'TRUE' || readyForTest === 'true' || readyForTest === 'Yes' || readyForTest === '1'));
  const isReadyForNextBuild = typeof readyForNextBuild === 'boolean' ? readyForNextBuild : Boolean(readyForNextBuild && (readyForNextBuild === 'TRUE' || readyForNextBuild === 'true' || readyForNextBuild === 'Yes' || readyForNextBuild === '1'));

  return (
    <div className="flex items-center gap-1">
      {readyForTest !== undefined && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded border ${
            isReadyForTest
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-slate-100 text-slate-500 border-slate-200'
          } ${size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-xs'}`}
          title={isReadyForTest ? 'Ready for QA Testing Now' : 'Not ready for QA yet'}
        >
          <FlaskConical className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          <span>{isReadyForTest ? 'Ready QA' : 'QA Pending'}</span>
        </span>
      )}

      {readyForNextBuild !== undefined && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded border ${
            isReadyForNextBuild
              ? 'bg-sky-100 text-sky-800 border-sky-300'
              : 'bg-slate-100 text-slate-500 border-slate-200'
          } ${size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-xs'}`}
          title={isReadyForNextBuild ? 'Scheduled for Next Build Release' : 'Not scheduled for next build'}
        >
          <Rocket className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          <span>{isReadyForNextBuild ? 'Next Build' : 'Build Hold'}</span>
        </span>
      )}
    </div>
  );
};

interface DevTesterStatusBadgesProps {
  developerStatus?: string;
  testerStatus?: string;
  size?: 'sm' | 'md';
}

export const DevTesterStatusBadges: React.FC<DevTesterStatusBadgesProps> = ({
  developerStatus,
  testerStatus,
  size = 'sm',
}) => {
  if (!developerStatus && !testerStatus) return null;

  const getDevStyle = (status: string) => {
    const l = status.toLowerCase();
    if (l.includes('fixed') || l.includes('done')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (l.includes('progress') || l.includes('working')) return 'bg-blue-50 text-blue-700 border-blue-200';
    if (l.includes('not bug')) return 'bg-slate-100 text-slate-600 border-slate-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const getTesterStyle = (status: string) => {
    const l = status.toLowerCase();
    if (l.includes('fixed') || l.includes('pass')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (l.includes('not fixed') || l.includes('fail')) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (l.includes('testing')) return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      {developerStatus && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded border ${getDevStyle(
            developerStatus
          )} ${size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-xs'}`}
        >
          <Cpu className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          <span>Dev: {developerStatus}</span>
        </span>
      )}

      {testerStatus && (
        <span
          className={`inline-flex items-center gap-1 font-bold rounded border ${getTesterStyle(
            testerStatus
          )} ${size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-xs'}`}
        >
          <FlaskConical className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          <span>QA: {testerStatus}</span>
        </span>
      )}
    </div>
  );
};

interface ReporterBadgeProps {
  reportedBy?: string;
  size?: 'sm' | 'md';
}

export const ReporterBadge: React.FC<ReporterBadgeProps> = ({ reportedBy, size = 'sm' }) => {
  if (!reportedBy) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 text-slate-600 bg-slate-50 border border-slate-200 rounded font-medium ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
      }`}
    >
      <User className={size === 'sm' ? 'h-3 w-3 text-indigo-500' : 'h-3.5 w-3.5 text-indigo-500'} />
      <span className="truncate">{reportedBy}</span>
    </span>
  );
};

interface EvidenceLinkButtonProps {
  url?: string;
}

export const EvidenceLinkButton: React.FC<EvidenceLinkButtonProps> = ({ url }) => {
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded transition-colors"
      title="Open Screenshots / Proof Media"
    >
      <ExternalLink className="h-2.5 w-2.5" />
      <span>Proof Link</span>
    </a>
  );
};
