import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import FittingSection from './FittingSection';

const item = (id: number, name: string) => ({
  itemType: { id, name },
  unitPrice: 1_000_000,
  singleton: 0,
  quantityDestroyed: 1,
  quantityDropped: 0,
});

describe('FittingSection', () => {
  it('renders its items as inventory tiles in grid view', () => {
    const { container } = render(
      <FittingSection
        title="High Slots"
        items={[item(1, 'Gatling'), item(2, 'Salvager')]}
        keyPrefix="high"
        view="grid"
        scope="all"
      />,
    );

    expect(container.querySelector('.card')).not.toBeNull();
    expect(container.querySelector('.flex-wrap')).not.toBeNull();

    // A tile carries the name in its alt and title, not as text: 64px is
    // narrower than any module name.
    expect(screen.getByAltText('Gatling')).toBeInTheDocument();
    expect(screen.queryByText('Gatling')).toBeNull();
  });

  it('keeps the named rows in table view', () => {
    const { container } = render(
      <FittingSection
        title="High Slots"
        items={[item(1, 'Gatling')]}
        keyPrefix="high"
        view="table"
        scope="all"
      />,
    );

    expect(container.querySelector('.flex-wrap')).toBeNull();
    expect(container.querySelector('.divide-y')).not.toBeNull();
    expect(screen.getByText('Gatling')).toBeInTheDocument();
    expect(container.querySelector('.w-40')).not.toBeNull();
  });

  it('renders nothing when it has no items', () => {
    const { container } = render(
      <FittingSection
        title="Rigs"
        items={[]}
        keyPrefix="rig"
        view="grid"
        scope="all"
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe('FittingSection with container contents', () => {
  const container = (id: number, contents: object[], overrides = {}) => ({
    ...item(3293, 'Medium Standard Container'),
    contents,
    ...overrides,
    _id: id,
  });
  const content = (id: number, name: string, overrides = {}) => ({
    ...item(id, name),
    contents: [],
    ...overrides,
  });

  it('renders contents right under their container, indented', () => {
    render(
      <FittingSection
        title="Cargo"
        items={[
          container(1, [content(32014, 'Navy Cap Booster 800')]),
          content(34, 'Tritanium'),
        ]}
        keyPrefix="cargo"
        view="table"
        scope="all"
      />,
    );

    const names = screen
      .getAllByText(/Container|Booster|Tritanium/)
      .map((el) => el.textContent);
    expect(names).toEqual([
      'Medium Standard Container',
      'Navy Cap Booster 800',
      'Tritanium',
    ]);
    expect(
      screen
        .getByText('Navy Cap Booster 800')
        .closest('[data-container-contents]'),
    ).not.toBeNull();
    expect(
      screen.getByText('Tritanium').closest('[data-container-contents]'),
    ).toBeNull();
  });

  it('does not merge two containers that have contents', () => {
    render(
      <FittingSection
        title="Cargo"
        items={[
          container(1, [content(34, 'Tritanium')]),
          container(2, [content(35, 'Pyerite')]),
        ]}
        keyPrefix="cargo"
        view="table"
        scope="all"
      />,
    );

    expect(screen.getAllByText('Medium Standard Container')).toHaveLength(2);
    expect(screen.getByText('Tritanium')).toBeInTheDocument();
    expect(screen.getByText('Pyerite')).toBeInTheDocument();
  });

  it('scope dropped keeps a container whose child dropped', () => {
    render(
      <FittingSection
        title="Cargo"
        items={[
          container(1, [
            content(32014, 'Navy Cap Booster 800', {
              quantityDestroyed: 0,
              quantityDropped: 4,
            }),
          ]),
        ]}
        keyPrefix="cargo"
        view="table"
        scope="dropped"
      />,
    );

    expect(screen.getByText('Medium Standard Container')).toBeInTheDocument();
    expect(screen.getByText('Navy Cap Booster 800')).toBeInTheDocument();
  });
});
