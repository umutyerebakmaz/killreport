import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import FleetComposition from './FleetComposition';

const fleet = {
  classes: [
    {
      name: 'Heavy Assault Cruiser',
      counts: [10, 4],
      total: 14,
      hull: { id: 12005, name: 'Ishtar' },
    },
    { name: 'Other', counts: [3, 0], total: 3, hull: null },
  ],
  max: 10,
  teamPilots: [13, 4],
};

describe('FleetComposition', () => {
  it('puts each class in a row and each team in a column', () => {
    render(<FleetComposition {...fleet} />);
    expect(
      screen.getAllByRole('columnheader').map((cell) => cell.textContent),
    ).toEqual(['Ship class', 'Team A', 'Team B']);
    const logi = screen.getByRole('row', { name: /other/i });
    expect(
      within(logi)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['3', '-']);
  });

  it('scales every bar against the largest cell', () => {
    const { container } = render(<FleetComposition {...fleet} />);
    const widths = [
      ...container.querySelectorAll<HTMLElement>('td [style]'),
    ].map((bar) => bar.style.width);
    expect(widths).toEqual(['100%', '40%', '30%', '0%']);
  });

  it('pictures a class by its hull, and Other by none', () => {
    render(<FleetComposition {...fleet} />);
    const [hac, other] = screen.getAllByRole('rowheader');
    expect(hac.querySelector('img')).not.toBeNull();
    expect(other.querySelector('img')).toBeNull();
  });

  it('shows nothing before any ship is placed', () => {
    const { container } = render(
      <FleetComposition classes={[]} max={0} teamPilots={[0, 0]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
