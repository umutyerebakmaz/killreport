import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ShipImage from './ShipImage';

const sabre = { id: 22456, name: 'Sabre', metaGroupId: 2 };
const rifter = { id: 587, name: 'Rifter', metaGroupId: 1 };
const unseen = { id: 99999, name: 'New Hull' };

const badge = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-tier-badge]');

describe('ShipImage', () => {
  it('draws the badge at 3/8 of the image', () => {
    for (const [size, px] of [
      [64, '24px'],
      [40, '15px'],
      [32, '12px'],
      [24, '9px'],
      [48, '18px'],
    ] as const) {
      const { container, unmount } = render(
        <ShipImage shipType={sabre} size={size} />,
      );
      expect(badge(container)?.style.width).toBe(px);
      expect(badge(container)?.style.height).toBe(px);
      unmount();
    }
  });

  it('has no badge for Tech I but still a corner', () => {
    const { container } = render(<ShipImage shipType={rifter} size={32} />);
    expect(badge(container)).toBeNull();
    expect(container.querySelector('.from-amber-800')).not.toBeNull();
  });

  it('draws a hull nothing tells the tier of with a grey corner', () => {
    const { container } = render(<ShipImage shipType={unseen} size={32} />);
    expect(container.querySelector('.from-tier-unknown')).not.toBeNull();
    expect(container.querySelector('.from-amber-800')).toBeNull();
    expect(badge(container)).toBeNull();
  });

  it('draws an empty tile with a question mark when the hull is missing', () => {
    const { container } = render(<ShipImage shipType={null} size={32} />);
    const tile = container.firstElementChild as HTMLElement;
    expect(tile.style.width).toBe('32px');
    expect(tile.style.height).toBe('32px');
    expect(container.querySelector('[data-ship-unknown]')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(badge(container)).toBeNull();
  });

  it('keeps children on top, even for a missing hull', () => {
    for (const shipType of [sabre, null]) {
      const { getByText, unmount } = render(
        <ShipImage shipType={shipType} size={32}>
          <span>3</span>
        </ShipImage>,
      );
      expect(getByText('3')).toBeTruthy();
      unmount();
    }
  });

  it('passes its class to the tile', () => {
    const { container } = render(
      <ShipImage shipType={sabre} size={64} className="hover:opacity-80" />,
    );
    expect(container.firstElementChild).toHaveClass('hover:opacity-80');
  });

  it('styles only the render with imageClassName, not the corner or badge', () => {
    const { container } = render(
      <ShipImage shipType={sabre} size={64} imageClassName="opacity-80" />,
    );
    expect(container.querySelector('img[alt="Sabre"]')).toHaveClass(
      'opacity-80',
    );
    expect(container.firstElementChild).not.toHaveClass('opacity-80');
    expect(badge(container)).not.toHaveClass('opacity-80');
  });
});
