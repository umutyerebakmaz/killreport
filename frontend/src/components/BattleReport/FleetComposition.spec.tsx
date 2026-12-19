import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import FleetComposition from './FleetComposition';

const ishtar = { id: 12005, name: 'Ishtar' };
const vagabond = { id: 11999, name: 'Vagabond' };

const fleet = {
  classes: [
    {
      name: 'Heavy Assault Cruiser',
      counts: [10, 4],
      total: 14,
      hulls: [
        [
          { hull: ishtar, pilots: 6 },
          { hull: vagabond, pilots: 4 },
        ],
        [{ hull: ishtar, pilots: 4 }],
      ],
    },
    {
      name: 'Logistics',
      counts: [3, 0],
      total: 3,
      hulls: [[{ hull: { id: 11985, name: 'Basilisk' }, pilots: 3 }], []],
    },
  ],
  max: 10,
  teamPilots: [13, 4],
};

const cells = (name: RegExp) =>
  within(screen.getByRole('row', { name })).getAllByRole('cell');

describe('FleetComposition', () => {
  it('puts each class in a row and each team in a column', () => {
    render(<FleetComposition {...fleet} />);
    expect(
      screen.getAllByRole('columnheader').map((cell) => cell.textContent),
    ).toEqual(['Ship class', 'Team A', 'Team B']);
    expect(cells(/logistics/i).map((cell) => cell.textContent)).toEqual([
      '33',
      '-',
    ]);
  });

  it("lists each team's hulls of a class with their count", () => {
    render(<FleetComposition {...fleet} />);
    const [teamA] = cells(/heavy assault cruiser/i);
    const hulls = within(teamA).getAllByRole('listitem');
    expect(hulls.map((hull) => hull.textContent)).toEqual(['6', '4']);
    expect(hulls[0].querySelector('img')).not.toBeNull();
  });

  it('scales every bar against the largest cell', () => {
    const { container } = render(<FleetComposition {...fleet} />);
    const widths = [
      ...container.querySelectorAll<HTMLElement>('td [style*="%"]'),
    ].map((bar) => bar.style.width);
    expect(widths).toEqual(['100%', '40%', '30%', '0%']);
  });

  it('shows nothing before any ship is placed', () => {
    const { container } = render(
      <FleetComposition classes={[]} max={0} teamPilots={[0, 0]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
