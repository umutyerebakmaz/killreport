import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TeamCard from './TeamCard';

const totals = {
  pilots: 12,
  iskLost: 1_500_000_000,
  iskDestroyed: 4_500_000_000,
  shipsLost: 7,
  damageDealt: 123456,
  efficiency: 0.75,
};
const units = [
  {
    key: 'alliance:1',
    alliance: { id: 1, name: 'Goonswarm', ticker: 'GSF' },
    pilots: 8,
    iskLost: 1_000_000_000,
    shipsLost: 4,
    damageDealt: 100000,
  },
  {
    key: 'character:9',
    pilots: 1,
    iskLost: 0,
    shipsLost: 0,
    damageDealt: 5,
  },
];

describe('TeamCard', () => {
  it('shows totals and unit names, with a fallback for unfetched entities', () => {
    render(
      <TeamCard
        index={0}
        teamCount={2}
        totals={totals}
        units={units}
        onMove={vi.fn()}
      />,
    );
    expect(screen.getByText('Goonswarm')).toBeInTheDocument();
    expect(screen.getByText('Character 9')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('1.50B')).toBeInTheDocument();
    expect(screen.getByText('4.50B')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('shows a dash when efficiency is unknown', () => {
    render(
      <TeamCard
        index={1}
        teamCount={2}
        totals={{ ...totals, efficiency: null }}
        units={[]}
        onMove={vi.fn()}
      />,
    );
    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('is titled by its letter', () => {
    render(
      <TeamCard
        index={2}
        teamCount={3}
        totals={totals}
        units={[]}
        onMove={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Team C' })).toBeInTheDocument();
  });

  it('offers a move to every other team and calls onMove with its index', () => {
    const onMove = vi.fn();
    render(
      <TeamCard
        index={2}
        teamCount={4}
        totals={totals}
        units={[units[0]]}
        onMove={onMove}
      />,
    );
    const moves = screen.getAllByRole('button', { name: /Move Goonswarm/ });
    expect(moves.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Move Goonswarm to team A',
      'Move Goonswarm to team B',
      'Move Goonswarm to team D',
    ]);
    fireEvent.click(moves[2]);
    expect(onMove).toHaveBeenCalledWith('alliance:1', 3);
  });
});
