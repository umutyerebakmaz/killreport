import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { IntelReportTtl } from '@/generated/graphql';
import IntelShareBar from './IntelShareBar';

describe('IntelShareBar', () => {
  it('defaults to one day', () => {
    const onShare = vi.fn();
    render(<IntelShareBar onShare={onShare} sharing={false} link={null} />);

    expect(
      screen
        .getByRole('button', { name: '24 hours' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(onShare).toHaveBeenCalledWith(IntelReportTtl.OneDay);
  });

  it('shares for the chosen time', () => {
    const onShare = vi.fn();
    render(<IntelShareBar onShare={onShare} sharing={false} link={null} />);

    fireEvent.click(screen.getByRole('button', { name: '1 hour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(onShare).toHaveBeenCalledWith(IntelReportTtl.OneHour);
  });

  it('shows the link after sharing', () => {
    render(
      <IntelShareBar
        onShare={vi.fn()}
        sharing={false}
        link="https://killreport.com/intel/Xk3p9Qa1b2"
      />,
    );

    expect(
      (screen.getByRole('textbox', { name: 'Report link' }) as HTMLInputElement)
        .value,
    ).toBe('https://killreport.com/intel/Xk3p9Qa1b2');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });
});
