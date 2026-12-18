import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import WarpToTop from './WarpToTop';

// jsdom has no matchMedia; each test supplies the answer it needs.
const motion = (reduced: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reduced }) as MediaQueryList),
  );

// jsdom does not scroll: set where the reader is against an 800px window.
const scrolledTo = (y: number) => {
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('scrollY', y);
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const button = () => screen.getByRole('button', { hidden: true });

describe('WarpToTop', () => {
  it('stays hidden near the top and appears a screen down', () => {
    scrolledTo(0);
    render(<WarpToTop />);
    expect(button()).toHaveAttribute('aria-hidden', 'true');
    expect(button()).toHaveClass('pointer-events-none');

    scrolledTo(1600);
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(button()).toHaveAttribute('aria-hidden', 'false');
    expect(button()).toHaveClass('fixed');
  });

  it('glides to the top', () => {
    scrolledTo(1600);
    motion(false);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<WarpToTop />);
    fireEvent.click(screen.getByRole('button', { name: 'Warp to top' }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('jumps there for a reader who asked for reduced motion', () => {
    scrolledTo(1600);
    motion(true);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<WarpToTop />);
    fireEvent.click(screen.getByRole('button', { name: 'Warp to top' }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });
});
