import Link from 'next/link';
import type { ReactNode } from 'react';

import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import Tooltip from '@/components/Tooltip/Tooltip';

export interface ReportSystem {
  id: number;
  name: string;
  securityStatus?: number | null;
  constellation?: { region?: { id: number; name: string } | null } | null;
}

/**
 * The place a fight was in, coloured as on the most valuable killmail card:
 * the system orange, as the killmail row links it, and its region blue.
 */
const SYSTEM_LINK =
  'font-medium text-orange-400 transition-colors hover:text-orange-500';
const REGION_LINK =
  'font-medium text-blue-400 transition-colors hover:text-blue-500';

export function SystemLink({ system }: { system: ReportSystem }) {
  return (
    <Tooltip content="Show Solar System Info" position="top">
      <Link
        href={`/solar-systems/${system.id}`}
        className={SYSTEM_LINK}
        prefetch={false}
      >
        {system.name}
      </Link>
    </Tooltip>
  );
}

export function SystemSecurity({ system }: { system: ReportSystem }) {
  return typeof system.securityStatus === 'number' ? (
    <SecurityStatus securityStatus={system.securityStatus} />
  ) : null;
}

/** The system's region after a middle dot; nothing until it is fetched. */
export function RegionLink({ system }: { system: ReportSystem }) {
  const region = system.constellation?.region;
  if (!region) return null;
  return (
    <span className="inline-flex items-baseline gap-x-1.5">
      <span aria-hidden className="text-ink-muted">
        ·
      </span>
      <Tooltip content="Show Region Info" position="top">
        <Link
          href={`/regions/${region.id}`}
          className={REGION_LINK}
          prefetch={false}
        >
          {region.name}
        </Link>
      </Tooltip>
    </span>
  );
}

/**
 * A report's first system with its security status and region. The other
 * systems are the caller's to show, in `children`: the list counts them, the
 * report page opens them. Above a row's report link, so each name opens its
 * own page.
 */
export default function ReportLocation({
  system,
  children,
}: {
  system: ReportSystem;
  children?: ReactNode;
}) {
  return (
    <div className="relative z-10 flex flex-wrap items-baseline gap-x-1.5 w-fit">
      <SystemLink system={system} />
      <SystemSecurity system={system} />
      <RegionLink system={system} />
      {children}
    </div>
  );
}
