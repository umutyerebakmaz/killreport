import { render, screen } from '@testing-library/react';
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

describe('TeamBalanceBar', () => {
  it('splits the bar by each team share of ISK destroyed', () => {
    const { container } = render(
      <TeamBalanceBar totals={[team(3e9, 1e9), team(1e9, 3e9)]} />,
    );
    const segments = container.querySelectorAll('[style]');
    expect([...segments].map((s) => (s as HTMLElement).style.width)).toEqual([
      '75%',
      '25%',
    ]);
    expect(screen.getByText('Team A')).toBeInTheDocument();
    expect(screen.getByText(/3\.00B destroyed/)).toBeInTheDocument();
  });

  it('shows nothing when nobody destroyed anything', () => {
    const { container } = render(
      <TeamBalanceBar totals={[team(0, 0), team(0, 0)]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
