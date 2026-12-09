import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import IskEfficiencyBar from './IskEfficiencyBar';

describe('IskEfficiencyBar', () => {
  it('leads with ISK destroyed as a share of all ISK', () => {
    render(
      <IskEfficiencyBar
        iskDestroyed={12_400_000_000}
        iskLost={1_800_000_000}
      />,
    );

    expect(screen.getByText('ISK Efficiency')).toBeTruthy();
    expect(screen.getByText('87.3%')).toBeTruthy();
    expect(
      screen.getByRole('img', { name: 'ISK efficiency 87.3%' }),
    ).toBeTruthy();
  });

  it('labels both sides with their ISK, in text colours', () => {
    render(
      <IskEfficiencyBar
        iskDestroyed={12_400_000_000}
        iskLost={1_800_000_000}
      />,
    );

    expect(screen.getByText('12.40B destroyed')).toBeTruthy();
    expect(screen.getByText('1.80B lost')).toBeTruthy();
  });

  it('sizes the two segments by their share', () => {
    render(<IskEfficiencyBar iskDestroyed={300} iskLost={100} />);

    const bar = screen.getByRole('img', { name: 'ISK efficiency 75%' });
    const [destroyed, lost] = Array.from(bar.children) as HTMLElement[];
    expect(destroyed.style.flexGrow).toBe('300');
    expect(lost.style.flexGrow).toBe('100');
  });

  it('draws a single segment when one side is zero', () => {
    render(<IskEfficiencyBar iskDestroyed={500} iskLost={0} />);

    const bar = screen.getByRole('img', { name: 'ISK efficiency 100%' });
    expect(bar.children).toHaveLength(1);
  });

  it('adds the solo share of kills when given', () => {
    render(
      <IskEfficiencyBar
        iskDestroyed={12_400_000_000}
        iskLost={1_800_000_000}
        solo={{ soloKills: 4, kills: 40 }}
      />,
    );

    expect(screen.getByText('Solo')).toBeTruthy();
    expect(screen.getByText('4 · 10%')).toBeTruthy();
  });

  it('leaves solo out when not given', () => {
    render(<IskEfficiencyBar iskDestroyed={1} iskLost={1} />);

    expect(screen.queryByText('Solo')).toBeNull();
  });
});
