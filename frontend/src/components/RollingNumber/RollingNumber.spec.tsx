import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RollingNumber from './RollingNumber';

/** The characters that move, with what each one replaces. */
const rolling = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-roll]')].map((el) => [
    el.dataset.previous,
    el.textContent,
    el.dataset.roll,
  ]);
const spoken = (root: HTMLElement) =>
  root.querySelector('.sr-only')?.textContent;

describe('RollingNumber', () => {
  it('does not move on the first render', () => {
    const { container } = render(<RollingNumber value={12900} />);
    expect(spoken(container)).toBe('12,900');
    expect(rolling(container)).toEqual([]);
  });

  it('rolls only the digits that changed, down when it falls', () => {
    const { container, rerender } = render(<RollingNumber value={12900} />);
    rerender(<RollingNumber value={12897} />);
    expect(spoken(container)).toBe('12,897');
    expect(rolling(container)).toEqual([
      ['9', '8', 'down'],
      ['0', '9', 'down'],
      ['0', '7', 'down'],
    ]);
  });

  it('rolls up when it grows, also into a new digit', () => {
    const { container, rerender } = render(<RollingNumber value={99} />);
    rerender(<RollingNumber value={100} />);
    expect(rolling(container)).toEqual([
      ['', '1', 'up'],
      ['9', '0', 'up'],
      ['9', '0', 'up'],
    ]);
  });

  it('does not replay when the value stays the same', () => {
    const { container, rerender } = render(<RollingNumber value={1} />);
    rerender(<RollingNumber value={2} />);
    const moved = container.querySelector('[data-roll]');
    rerender(<RollingNumber value={2} />);
    expect(container.querySelector('[data-roll]')).toBe(moved);
  });

  it('restarts when the same digit changes again', () => {
    const { container, rerender } = render(<RollingNumber value={1} />);
    rerender(<RollingNumber value={2} />);
    const moved = container.querySelector('[data-roll]');
    rerender(<RollingNumber value={3} />);
    expect(container.querySelector('[data-roll]')).not.toBe(moved);
    expect(rolling(container)).toEqual([['2', '3', 'up']]);
  });

  it('takes text that is already formatted', () => {
    const { container, rerender } = render(<RollingNumber value="4.94 GB" />);
    rerender(<RollingNumber value="4.95 GB" />);
    expect(spoken(container)).toBe('4.95 GB');
    expect(rolling(container)).toEqual([['4', '5', 'up']]);
  });
});
