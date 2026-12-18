import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ShipsTab from './ShipsTab';

const typhoon = {
  shipTypeId: 644,
  name: 'Typhoon',
  shipType: { id: 644, name: 'Typhoon', group: { name: 'Battleship' } },
  pilots: 72,
  lost: 15,
  iskLost: 3_520_000_000,
};
const guardian = {
  shipTypeId: 11987,
  name: 'Guardian',
  shipType: { id: 11987, name: 'Guardian', group: { name: 'Logistics' } },
  pilots: 4,
  lost: 0,
  iskLost: 0,
};

describe('ShipsTab', () => {
  it('lists each hull with its group, pilots, losses and their value', () => {
    render(<ShipsTab ships={[typhoon, guardian]} />);
    const row = screen.getByText('Typhoon').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Battleship');
    expect(row).toHaveTextContent('72');
    expect(row).toHaveTextContent('15');
    expect(row).toHaveTextContent('3.52B');
  });

  it('shows a dash where nothing was lost', () => {
    render(<ShipsTab ships={[guardian]} />);
    const row = screen.getByText('Guardian').closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Logistics4--');
  });

  it('says so when the team flew nothing', () => {
    render(<ShipsTab ships={[]} />);
    expect(screen.getByText('No ships on this team.')).toBeInTheDocument();
  });
});
