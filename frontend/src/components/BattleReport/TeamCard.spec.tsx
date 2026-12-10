import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TeamCard from './TeamCard';

const totals = {
  pilots: 12,
  iskLost: 1_500_000_000,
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
      <TeamCard side="a" totals={totals} units={units} onMove={vi.fn()} />,
    );
    expect(screen.getByText('Goonswarm')).toBeInTheDocument();
    expect(screen.getByText('Character 9')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('1.50B')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('shows a dash when efficiency is unknown', () => {
    render(
      <TeamCard
        side="b"
        totals={{ ...totals, efficiency: null }}
        units={[]}
        onMove={vi.fn()}
      />,
    );
    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('calls onMove with the unit key when its arrow is clicked', () => {
    const onMove = vi.fn();
    render(<TeamCard side="a" totals={totals} units={units} onMove={onMove} />);
    fireEvent.click(screen.getByRole('button', { name: /Move Goonswarm/ }));
    expect(onMove).toHaveBeenCalledWith('alliance:1');
  });
});
