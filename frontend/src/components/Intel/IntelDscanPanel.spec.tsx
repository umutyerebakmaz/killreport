import { render, screen } from '@testing-library/react';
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

describe('IntelDscanPanel', () => {
  it('shows capitals first with their possible pilot', () => {
    const { container } = render(<IntelDscanPanel dscan={DSCAN} />);

    expect(screen.getByText('possible pilot: Crystal Matilda')).toBeTruthy();
    const text = container.textContent ?? '';
    expect(text.indexOf('Erebus')).toBeLessThan(
      text.indexOf('Attack Battlecruiser'),
    );
  });

  it('shows on-grid and off-grid counts', () => {
    render(<IntelDscanPanel dscan={DSCAN} />);

    expect(screen.getByText('44 on grid')).toBeTruthy();
    expect(screen.getByText('9 off grid')).toBeTruthy();
  });
});
