import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import PilotsTab, { type PilotRow } from './PilotsTab';

const pilot = (
  characterId: number,
  name: string,
  ships: PilotRow['ships'],
): PilotRow => ({
  characterId,
  unitKey: 'alliance:1',
  corporationId: 98000001,
  character: { id: characterId, name },
  corporation: { id: 98000001, name: 'Corp', ticker: 'CRP' },
  alliance: { id: 1, name: 'Fraternity.', ticker: 'FRT' },
  ships,
});

const ship = (
  id: number,
  name: string,
  damageDealt: number,
  loss?: { killmailId: number; value: number; taken: number },
) => ({
  shipType: { id, name },
  damageDealt,
  kills: damageDealt > 0 ? 2 : 0,
  lossValue: loss?.value ?? null,
  lossKillmailId: loss?.killmailId ?? null,
  damageTaken: loss?.taken ?? null,
});

const row = (name: string) =>
  screen.getByRole('link', { name }).closest('li') as HTMLElement;

describe('PilotsTab', () => {
  it('leads with the hull, its damage share, and marks the top hitter', () => {
    render(
      <PilotsTab
        pilots={[
          pilot(1, 'Felix', [ship(17738, 'Typhoon Fleet', 30_000)]),
          pilot(2, 'Mikhail', [ship(11987, 'Guardian', 10_000)]),
        ]}
      />,
    );
    const felix = row('Felix');
    expect(felix).toHaveTextContent('Typhoon Fleet');
    expect(within(felix).getByText('30.0k (75%)')).toHaveClass(
      'text-green-400',
    );
    expect(within(row('Mikhail')).getByText('10.0k (25%)')).not.toHaveClass(
      'text-green-400',
    );
    expect(felix).toHaveTextContent('[2]');
  });

  it('marks the pilot on the most kills, apart from the top hitter', () => {
    const killer = {
      ...ship(11987, 'Guardian', 5_000),
      kills: 9,
    };
    render(
      <PilotsTab
        pilots={[
          pilot(1, 'Felix', [ship(17738, 'Typhoon Fleet', 30_000)]),
          pilot(2, 'Mikhail', [killer]),
        ]}
      />,
    );
    expect(within(row('Mikhail')).getByText('[9]')).toHaveClass(
      'text-green-400',
    );
    expect(within(row('Felix')).getByText('[2]')).not.toHaveClass(
      'text-green-400',
    );
  });

  it('leads with the costliest loss, or with the top hitter when sorted by damage', () => {
    const pilots = [
      pilot(1, 'Felix', [ship(17738, 'Typhoon Fleet', 30_000)]),
      pilot(2, 'Mikhail', [
        ship(11987, 'Guardian', 1_000, {
          killmailId: 7,
          value: 250_000_000,
          taken: 20_000,
        }),
      ]),
    ];
    const names = () =>
      screen
        .getAllByRole('link', { name: /Felix|Mikhail/ })
        .map((link) => link.textContent);
    const { rerender } = render(<PilotsTab pilots={pilots} />);
    expect(names()).toEqual(['Mikhail', 'Felix']);
    rerender(<PilotsTab pilots={pilots} sortBy="damage" />);
    expect(names()).toEqual(['Felix', 'Mikhail']);
  });

  it('shows a loss with what the ship tanked, linked, and a lost pod', () => {
    render(
      <PilotsTab
        pilots={[
          pilot(1, 'Boss', [
            ship(17738, 'Typhoon', 16_500, {
              killmailId: 7,
              value: 212_000_000,
              taken: 62_800,
            }),
            ship(670, 'Capsule', 0, {
              killmailId: 8,
              value: 10_000,
              taken: 900,
            }),
          ]),
        ]}
      />,
    );
    const boss = row('Boss');
    expect(boss).toHaveClass('bg-ground');
    expect(boss.firstElementChild).toHaveClass('bg-red-500/15');
    expect(boss).toHaveTextContent('62.8k tanked, 212.01M');
    expect(within(boss).getByText('[pod]')).toBeInTheDocument();

    // Two losses: the ships open below, each linked to its own killmail.
    fireEvent.click(within(boss).getByRole('button', { name: /Show 2 ships/ }));
    expect(within(boss).getByRole('link', { name: '212.00M' })).toHaveAttribute(
      'href',
      '/killmails/7',
    );
    expect(within(boss).getByRole('link', { name: '10.00K' })).toHaveAttribute(
      'href',
      '/killmails/8',
    );
  });
});
