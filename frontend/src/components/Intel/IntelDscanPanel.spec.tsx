import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import IntelDscanPanel from './IntelDscanPanel';
import type { IntelDscanData } from './types';

const type = (id: number, name: string) => ({ id, name, metaGroupId: null });

const DSCAN: IntelDscanData = {
  total: 53,
  onGrid: 44,
  offGrid: 9,
  shipCount: 53,
  capitalCount: 1,
  structureCount: 0,
  otherCount: 0,
  unknownTypeCount: 0,
  solarSystem: null,
  capitals: [
    {
      type: { ...type(671, 'Erebus'), group: { name: 'Titan' } },
      distanceMeters: 31_000,
      possiblePilot: 'Crystal Matilda',
    },
  ],
  shipGroups: [
    {
      groupId: 1201,
      groupName: 'Attack Battlecruiser',
      count: 11,
      types: [
        {
          type: type(95630, 'Naga Navy Issue'),
          count: 10,
          onGrid: 10,
          possiblePilots: [],
        },
      ],
    },
  ],
  structures: [],
};

const TWO_CLASSES: IntelDscanData = {
  ...DSCAN,
  shipCount: 14,
  capitalCount: 0,
  capitals: [],
  shipGroups: [
    ...DSCAN.shipGroups,
    {
      groupId: 26,
      groupName: 'Cruiser',
      count: 3,
      types: [
        {
          type: type(626, 'Vexor'),
          count: 3,
          onGrid: 3,
          possiblePilots: [],
        },
      ],
    },
  ],
};

describe('IntelDscanPanel', () => {
  it('shows capitals first with their possible pilot', () => {
    render(<IntelDscanPanel dscan={DSCAN} />);

    expect(screen.getByText('possible pilot: Crystal Matilda')).toBeTruthy();
    const text =
      screen.getByRole('region', { name: 'D-scan ships' }).textContent ?? '';
    expect(text.indexOf('Erebus')).toBeLessThan(
      text.indexOf('Attack Battlecruiser'),
    );
  });

  it('shows on-grid and off-grid counts', () => {
    render(<IntelDscanPanel dscan={DSCAN} />);

    expect(screen.getByText('44 on grid')).toBeTruthy();
    expect(screen.getByText('9 off grid')).toBeTruthy();
  });

  it('lists the ship classes with their counts', () => {
    render(<IntelDscanPanel dscan={TWO_CLASSES} />);
    const picker = screen.getByRole('group', { name: 'Ship class' });

    expect(within(picker).getByRole('button', { name: 'All 14' })).toBeTruthy();
    expect(
      within(picker).getByRole('button', { name: 'Attack Battlecruiser 11' }),
    ).toBeTruthy();
    expect(
      within(picker).getByRole('button', { name: 'Cruiser 3' }),
    ).toBeTruthy();
  });

  it('shows only the chosen class', () => {
    render(<IntelDscanPanel dscan={TWO_CLASSES} />);
    const ships = screen.getByRole('region', { name: 'D-scan ships' });

    fireEvent.click(screen.getByRole('button', { name: 'Cruiser 3' }));
    expect(within(ships).getByText('Vexor')).toBeTruthy();
    expect(within(ships).queryByText('Naga Navy Issue')).toBeNull();
    expect(within(ships).queryByText('Erebus')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'All 14' }));
    expect(within(ships).getByText('Naga Navy Issue')).toBeTruthy();
  });

  it("highlights a class's ships while its name is hovered", () => {
    render(<IntelDscanPanel dscan={TWO_CLASSES} />);
    const tile = (name: string) =>
      screen.getByText(name).closest('[data-ship-tile]');

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Cruiser 3' }));
    expect(tile('Vexor')?.hasAttribute('data-highlighted')).toBe(true);
    expect(tile('Naga Navy Issue')?.hasAttribute('data-highlighted')).toBe(
      false,
    );

    fireEvent.mouseLeave(screen.getByRole('button', { name: 'Cruiser 3' }));
    expect(tile('Vexor')?.hasAttribute('data-highlighted')).toBe(false);
  });
});
