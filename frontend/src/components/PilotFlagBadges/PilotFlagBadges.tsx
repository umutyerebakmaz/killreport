import Tooltip from '@/components/Tooltip/Tooltip';
import { IntelPilotFlag } from '@/generated/graphql';

/**
 * Badge colours, one mood each: FC solid orange, the one that leads;
 * Links in pink, a maybe-FC; Titan solid red and Super a red outline, the
 * two that end a fight; Awox in yellow, a warning to its own side; Ganker
 * in purple;
 * Capital in the site's orange; Black Ops as
 * what it is, a black ground with a faint edge and dim ink; Logistics in
 * EVE's green, the calm of reps landing; Cyno in the bright accent cyan, a
 * beacon about to light.
 */
const FLAG_STYLE: Record<IntelPilotFlag, string> = {
  [IntelPilotFlag.Fc]: 'text-black bg-orange-400 font-semibold',
  [IntelPilotFlag.Links]: 'text-pink-400 bg-pink-400/15',
  [IntelPilotFlag.Titan]: 'text-white bg-destroyed-fill font-semibold',
  [IntelPilotFlag.Super]: 'text-destroyed border border-destroyed/60',
  [IntelPilotFlag.Capital]: 'text-orange-400 bg-orange-400/10',
  [IntelPilotFlag.BlackOps]: 'text-gray-400 bg-black border border-white/15',
  [IntelPilotFlag.Logistics]: 'text-dropped bg-dropped/10',
  [IntelPilotFlag.Cyno]: 'text-accent-hover bg-accent/20',
  [IntelPilotFlag.Awox]: 'text-yellow-400 bg-yellow-400/15',
  [IntelPilotFlag.Ganker]: 'text-purple-400 bg-purple-400/15',
};

/** What each flag means, in a few words; the hover line adds how often. */
const FLAG_HINT: Record<IntelPilotFlag, string> = {
  [IntelPilotFlag.Fc]: 'Flew a Monitor',
  [IntelPilotFlag.Links]: 'Flew a Command Ship or Command Destroyer',
  [IntelPilotFlag.Titan]: 'Flew a titan',
  [IntelPilotFlag.Super]: 'Flew a supercarrier',
  [IntelPilotFlag.Capital]: 'Flew a capital',
  [IntelPilotFlag.BlackOps]: 'Flew a Black Ops',
  [IntelPilotFlag.Logistics]: 'Flew logistics',
  [IntelPilotFlag.Cyno]: 'Lost a ship with a cyno',
  [IntelPilotFlag.Awox]: 'Killed a corpmate',
  [IntelPilotFlag.Ganker]: 'Lost a ship to CONCORD in highsec',
};

const times = (n: number) => (n === 1 ? 'once' : `${n} times`);

/**
 * The flag's hover line: what, how often, over what window. A report shared
 * before counts existed has none, and its line leaves the count out.
 */
function flagHint(flag: IntelPilotFlag, count: number | undefined): string {
  return [FLAG_HINT[flag], count && times(count), '90 days']
    .filter(Boolean)
    .join(' · ');
}

/** How a flag reads on its badge: BLACK_OPS is "BLACK OPS". */
const flagLabel = (flag: IntelPilotFlag) => flag.replace('_', ' ');

/** A pilot's badges in alphabetical order of what they read. */
const sortFlags = (flags: IntelPilotFlag[]) =>
  [...flags].sort((a, b) => flagLabel(a).localeCompare(flagLabel(b)));

interface PilotFlagBadgesProps {
  /** A count, when known, goes into the badge's hover line. */
  flags: { flag: IntelPilotFlag; count?: number | null }[];
  className?: string;
}

/**
 * A pilot's Intel flags as flat badges (the shared .tag), alphabetical, each
 * with a one-line hover: what, how often, over what window. The rules are in
 * backend/docs/intel/pilot-flags.md.
 */
export default function PilotFlagBadges({
  flags,
  className = '',
}: PilotFlagBadgesProps) {
  if (flags.length === 0) return null;
  const counts = new Map(flags.map((f) => [f.flag, f.count ?? undefined]));
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {sortFlags(flags.map((f) => f.flag)).map((flag) => (
        <Tooltip key={flag} content={flagHint(flag, counts.get(flag))}>
          <span
            className={`tag rounded-none whitespace-nowrap ${FLAG_STYLE[flag]}`}
          >
            {flagLabel(flag)}
          </span>
        </Tooltip>
      ))}
    </div>
  );
}
