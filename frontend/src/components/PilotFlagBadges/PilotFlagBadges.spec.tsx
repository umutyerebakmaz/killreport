import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { IntelPilotFlag } from '@/generated/graphql';
import PilotFlagBadges from './PilotFlagBadges';

describe('PilotFlagBadges', () => {
  it('renders nothing without flags', () => {
    const { container } = render(<PilotFlagBadges flags={[]} />);

    expect(container.innerHTML).toBe('');
  });

  it('lists flags alphabetically with their count on hover', () => {
    render(
      <PilotFlagBadges
        flags={[
          { flag: IntelPilotFlag.Fc, count: 2 },
          { flag: IntelPilotFlag.BlackOps, count: 1 },
        ]}
      />,
    );

    const badges = [...document.querySelectorAll('.tag')].map(
      (b) => b.textContent,
    );
    expect(badges).toEqual(['BLACK OPS', 'FC']);
    fireEvent.mouseEnter(screen.getByText('FC'));
    expect(screen.getByText('Flew a Monitor · 2 times · 90 days')).toBeTruthy();
  });

  it('says what an AWOX badge counts', () => {
    render(
      <PilotFlagBadges flags={[{ flag: IntelPilotFlag.Awox, count: 2 }]} />,
    );

    fireEvent.mouseEnter(screen.getByText('AWOX'));
    expect(
      screen.getByText('Killed a corpmate · 2 times · 90 days'),
    ).toBeTruthy();
  });
});
