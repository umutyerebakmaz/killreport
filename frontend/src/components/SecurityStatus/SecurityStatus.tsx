'use client';

import Tooltip from '@/components/Tooltip/Tooltip';
import {
  formatSecurityStatus,
  getSecurityColor,
  getSecurityLabel,
} from '@/utils/security';

interface SecurityStatusProps {
  securityStatus: number | null | undefined;
  showLabel?: boolean;
  /**
   * The type size. text-base by default, as every page has always drawn it;
   * inherit takes the size of the text around it, for a line set smaller,
   * such as the battle report timeline's tooltip.
   */
  size?: 'base' | 'inherit';
}

export default function SecurityStatus({
  securityStatus,
  showLabel = false,
  size = 'base',
}: SecurityStatusProps) {
  const textColor = getSecurityColor(securityStatus);
  const label = getSecurityLabel(securityStatus);
  const formatted = formatSecurityStatus(securityStatus);

  return (
    <Tooltip content={label} position="top">
      <span
        className={`inline-flex items-center gap-1 font-medium ${size === 'base' ? 'text-base' : ''} ${textColor}`}
      >
        <span>{formatted}</span>
        {showLabel && <span className="opacity-75">({label})</span>}
      </span>
    </Tooltip>
  );
}
