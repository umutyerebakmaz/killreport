import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The chart draws on a canvas jsdom has not got; the tab around it is tested.
vi.mock('next/dynamic', () => ({ default: () => () => null }));

import FleetTab from './FleetTab';

describe('FleetTab', () => {
  it('names each team with its pilots above the chart', () => {
    render(
      <FleetTab
        classes={[
          {
            name: 'Logistics',
            counts: [3, 1],
            total: 4,
            hulls: [[], []],
          },
        ]}
        max={3}
        teamPilots={[13, 4]}
      />,
    );
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['Team A13 pilots', 'Team B4 pilots']);
  });

  it('says so before any ship is placed', () => {
    render(<FleetTab classes={[]} max={0} teamPilots={[0, 0]} />);
    expect(screen.getByText('No ships placed yet.')).toBeInTheDocument();
  });
});
