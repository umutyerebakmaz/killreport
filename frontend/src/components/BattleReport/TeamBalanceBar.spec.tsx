import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TeamBalanceBar from './TeamBalanceBar';

const team = (iskDestroyed: number, iskLost: number) => ({
  pilots: 1,
  iskLost,
  iskDestroyed,
  shipsLost: 1,
  damageDealt: 0,
  efficiency:
    iskDestroyed + iskLost > 0 ? iskDestroyed / (iskDestroyed + iskLost) : null,
});

const widths = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[data-team]')].map(
    (segment) => segment.style.width,
  );

describe('TeamBalanceBar', () => {
  it('splits the bar by each team share of ISK destroyed', () => {
    const { container } = render(
      <TeamBalanceBar totals={[team(3e9, 1e9), team(1e9, 3e9)]} />,
    );
    expect(widths(container)).toEqual(['75%', '25%']);
    const [a, b] = container.querySelectorAll<HTMLElement>('[data-team]');
    expect(a.textContent).toBe('75%');
    expect(b.textContent).toBe('25%');
  });

  it('lists destroyed, lost and efficiency per team', () => {
    render(<TeamBalanceBar totals={[team(3e9, 1e9), team(1e9, 3e9)]} />);
    const row = screen.getByRole('row', { name: /team a/i });
    const cells = within(row).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '3.00B',
      '1.00B',
      '75%',
    ]);
    expect(cells[0]).toHaveClass('text-isk');
    expect(cells[1]).toHaveClass('text-destroyed');
  });

  it('keeps a 0% segment so a move can slide it open', () => {
    const { container } = render(
      <TeamBalanceBar totals={[team(2e9, 0), team(0, 2e9)]} />,
    );
    expect(widths(container)).toEqual(['100%', '0%']);
  });

  it('shows nothing when nobody destroyed anything', () => {
    const { container } = render(
      <TeamBalanceBar totals={[team(0, 0), team(0, 0)]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
