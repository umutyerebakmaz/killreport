import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { IntelReportTtl } from '@/generated/graphql';
import IntelTtlPicker from './IntelTtlPicker';

describe('IntelTtlPicker', () => {
  it('marks the current duration as pressed', () => {
    render(<IntelTtlPicker value={IntelReportTtl.OneDay} onChange={vi.fn()} />);

    expect(
      screen
        .getByRole('button', { name: '24 hours' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen
        .getByRole('button', { name: '1 hour' })
        .getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('reports the chosen duration', () => {
    const onChange = vi.fn();
    render(
      <IntelTtlPicker value={IntelReportTtl.OneDay} onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(onChange).toHaveBeenCalledWith(IntelReportTtl.OneWeek);
  });
});
