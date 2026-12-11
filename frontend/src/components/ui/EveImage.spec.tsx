import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import EveImage from './EveImage';

describe('EveImage', () => {
  it('writes the drawn size as width and height', () => {
    render(<EveImage kind="character" id={95465499} name="Pilot" size={64} />);

    const img = screen.getByAltText('Pilot');
    expect(img).toHaveAttribute('width', '64');
    expect(img).toHaveAttribute('height', '64');
  });

  it('asks the image server for twice the drawn size', () => {
    render(<EveImage kind="character" id={95465499} name="Pilot" size={64} />);

    expect(screen.getByAltText('Pilot')).toHaveAttribute(
      'src',
      'https://images.evetech.net/characters/95465499/portrait?size=128',
    );
  });

  it('lets a standard display take the drawn size and a retina one twice it', () => {
    render(<EveImage kind="type" id={12003} name="Zealot" size={32} />);

    expect(screen.getByAltText('Zealot')).toHaveAttribute(
      'srcset',
      'https://images.evetech.net/types/12003/icon?size=32 1x, ' +
        'https://images.evetech.net/types/12003/icon?size=64 2x',
    );
  });

  it('keeps the caller class', () => {
    render(
      <EveImage
        kind="alliance"
        id={99000001}
        name="Alliance"
        size={32}
        className="shadow-md"
      />,
    );

    expect(screen.getByAltText('Alliance')).toHaveClass('shadow-md');
  });

  it('falls back from a ship render to its icon', () => {
    render(<EveImage kind="ship" id={587} name="Rifter" size={64} />);

    const img = screen.getByAltText('Rifter');
    expect(img).toHaveAttribute(
      'src',
      'https://images.evetech.net/types/587/render?size=128',
    );

    fireEvent.error(img);

    expect(screen.getByAltText('Rifter')).toHaveAttribute(
      'src',
      'https://images.evetech.net/types/587/icon?size=128',
    );
  });

  it('does not carry a ship fallback into the next ship', () => {
    const { rerender } = render(
      <EveImage kind="ship" id={587} name="Rifter" size={64} />,
    );
    fireEvent.error(screen.getByAltText('Rifter'));

    rerender(<EveImage kind="ship" id={588} name="Rupture" size={64} />);

    expect(screen.getByAltText('Rupture')).toHaveAttribute(
      'src',
      'https://images.evetech.net/types/588/render?size=128',
    );
  });

  it('swaps in fallbackClassName once the render has failed', () => {
    render(
      <EveImage
        kind="ship"
        id={587}
        name="Rifter"
        fill
        className="object-cover"
        fallbackClassName="object-contain p-10"
      />,
    );

    expect(screen.getByAltText('Rifter')).toHaveClass('object-cover');

    fireEvent.error(screen.getByAltText('Rifter'));

    const img = screen.getByAltText('Rifter');
    expect(img).toHaveClass('object-contain');
    expect(img).not.toHaveClass('object-cover');
  });

  it('reports when the image has loaded', async () => {
    let loaded = false;
    render(
      <EveImage
        kind="alliance"
        id={99000001}
        name="Alliance"
        size={128}
        onLoad={() => {
          loaded = true;
        }}
      />,
    );

    /* next/image reports the load from inside a promise — it decodes first —
       so the assertion has to wait a tick rather than read straight after. */
    fireEvent.load(screen.getByAltText('Alliance'));

    await waitFor(() => expect(loaded).toBe(true));
  });

  it('draws a fill image without width and height', () => {
    render(<EveImage kind="ship" id={587} name="Rifter" fill />);

    const img = screen.getByAltText('Rifter');
    expect(img).not.toHaveAttribute('width');
    expect(img).toHaveAttribute(
      'src',
      'https://images.evetech.net/types/587/render?size=512',
    );
  });
});
