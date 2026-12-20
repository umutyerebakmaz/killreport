import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ShipsTab from './ShipsTab';

const typhoon = {
  shipTypeId: 644,
  name: 'Typhoon',
  shipType: {
    id: 644,
    name: 'Typhoon',
    group: { id: 27, name: 'Battleship' },
  },
  pilots: 72,
  lost: 15,
  iskLost: 3_520_000_000,
  damage: 0,
};
const guardian = {
  shipTypeId: 11987,
  name: 'Guardian',
  shipType: {
    id: 11987,
    name: 'Guardian',
    group: { id: 832, name: 'Logistics' },
  },
  pilots: 4,
  lost: 0,
  iskLost: 0,
  damage: 0,
};

describe('ShipsTab', () => {
  it('lists each hull with its group, pilots, losses and their value', () => {
    render(<ShipsTab ships={[typhoon, guardian]} figures="lost" />);
    const row = screen.getByText('Typhoon').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Battleship');
    expect(row).toHaveTextContent('72');
    expect(row).toHaveTextContent('15');
    expect(row).toHaveTextContent('3.52B');
  });

  it('shows a dash where nothing was lost', () => {
    render(<ShipsTab ships={[guardian]} figures="lost" />);
    const row = screen.getByText('Guardian').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Logistics4--');
  });

  it('shows damage and its share of the table in damage mode', () => {
    render(
      <ShipsTab
        ships={[
          { ...typhoon, damage: 30_000 },
          { ...guardian, damage: 10_000 },
        ]}
        figures="damage"
      />,
    );
    expect(screen.getByText('Damage')).toBeInTheDocument();
    expect(screen.queryByText('Loss value')).toBeNull();
    const row = screen.getByText('Typhoon').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('7230.0k75%');
  });

  it('shows dashes, not NaN, when the team dealt no damage', () => {
    render(<ShipsTab ships={[guardian]} figures="damage" />);
    const row = screen.getByText('Guardian').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Logistics4--');
  });

  it('names how many hulls a group row holds in place of the group', () => {
    render(
      <ShipsTab
        ships={[
          { ...typhoon, name: 'Battleship', types: 2 },
          { ...guardian, name: 'Logistics', types: 1 },
        ]}
        figures="lost"
      />,
    );
    expect(screen.getByText('Battleship').closest('li')).toHaveTextContent(
      '2 types',
    );
    expect(screen.getByText('Logistics').closest('li')).toHaveTextContent(
      '1 type',
    );
  });

  it('says so when the team flew nothing', () => {
    render(<ShipsTab ships={[]} figures="lost" />);
    expect(screen.getByText('No ships on this team.')).toBeInTheDocument();
  });
});
